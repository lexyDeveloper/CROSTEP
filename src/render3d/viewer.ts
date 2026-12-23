/** Visor 3D (sección 10): render bajo demanda, sin sombras, con liberación de memoria al salir. */
import {
  AmbientLight, BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Euler, FrontSide,
  Quaternion,
  Float32BufferAttribute, Group, HemisphereLight, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera,
  Raycaster, Scene, SphereGeometry, TorusGeometry, Vector2, Vector3, WebGLRenderer, Box3,
} from 'three';
import type { Fiber, Pattern } from '../core/types.ts';
import type { Lod, MeshData } from './geometry.ts';
import { layout } from './layout.ts';
import { anchorPoint } from './geometry.ts';
import { YARN_LOOKS, disposeYarnTextures, yarnTexture } from './yarn.ts';

export interface ViewerState {
  lod: Lod;
  fiber: Fiber;
  texture: boolean;
  explode: number;
  turntable: boolean;
  grid: boolean;
  coin: boolean;
  highlight: { pieceId: string; round: number } | null;
  errorRounds: Set<string>; // `${pieceId}:${round}`
}
export type ViewerEvents = { onselect?: (pieceId: string, round: number) => void; onfps?: (ms: number) => void; onlost?: () => void };

const HEX = (n: number) => new Color(n);
export const webgl2Available = (): boolean => {
  try { return !!document.createElement('canvas').getContext('webgl2'); } catch { return false; }
};

export class Viewer {
  readonly renderer: WebGLRenderer;
  private scene = new Scene();
  private camera = new PerspectiveCamera(35, 1, 1, 20000);
  private root = new Group();
  private extras = new Group();
  private meshes: Record<string, MeshData> = {};
  private meshObjects: { object: Mesh; pieceId: string; data: MeshData }[] = [];
  private pattern: Pattern | null = null;
  state: ViewerState = { lod: 'medium', fiber: 'algodon', texture: true, explode: 0, turntable: false, grid: false, coin: false, highlight: null, errorRounds: new Set() };
  /** Orientación de la cámara: giro libre (trackball), sin bloqueo en los polos ni límite de inclinación. */
  private view = new Quaternion().setFromEuler(new Euler(-0.25, 0.6, 0, 'YXZ'));
  /** Orientación del modelo (por ejemplo, serpiente «acostada»); se aplica a todo el conjunto alrededor de su centro. */
  private modelQ = new Quaternion();
  private dist = 400;
  private target = new Vector3();
  private center = new Vector3();
  private raf = 0;
  private dirty = true;
  private lastFrame = 0;
  private slow = 0;
  private disposed = false;
  private pointers = new Map<number, { x: number; y: number }>();
  private pinch = 0;
  private downAt = 0;
  private moved = false;
  private lastTap = 0;
  private lastTime = 0;

  constructor(private canvas: HTMLCanvasElement, private events: ViewerEvents = {}) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'default', preserveDrawingBuffer: false });
    this.renderer.shadowMap.enabled = false; // 10.7: sin sombras dinámicas
    this.setQuality('medium');
    this.scene.add(new HemisphereLight(0xffffff, 0x8a8aa0, 1.1), new AmbientLight(0xffffff, 0.15));
    const sun = new DirectionalLight(0xffffff, 1.6);
    sun.position.set(300, 600, 400);
    this.scene.add(sun, this.root, this.extras);
    canvas.addEventListener('webglcontextlost', this.lost);
    canvas.addEventListener('webglcontextrestored', this.restored);
    canvas.addEventListener('pointerdown', this.down);
    canvas.addEventListener('pointermove', this.move);
    canvas.addEventListener('pointerup', this.up);
    canvas.addEventListener('pointercancel', this.up);
    canvas.addEventListener('wheel', this.wheel, { passive: false });
    canvas.addEventListener('keydown', this.key);
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ---------- calidad y tamaño ---------- */
  setQuality(lod: Lod): void {
    this.state.lod = lod;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lod === 'low' ? 1.5 : 2));
    this.resize();
  }
  resize(): void {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.invalidate();
  }
  invalidate(): void { this.dirty = true; }

  /* ---------- contenido ---------- */
  setPattern(p: Pattern, meshes: Record<string, MeshData>): void {
    this.pattern = p;
    this.meshes = meshes;
    this.rebuild();
    this.applyModel();
    this.frame();
  }
  /** Alto y largo del conjunto sin rotar, para decidir si conviene «acostarlo» al abrirlo. */
  isTallAndSlim(): boolean {
    this.applyModel(true);
    const b = this.worldBox();
    const e = b.max.clone().sub(b.min);
    this.applyModel();
    return isFinite(e.y) && e.y > 1.8 * Math.max(e.x, e.z);
  }
  private clear(group: Group): void {
    for (const child of [...group.children]) {
      group.remove(child);
      child.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        (Array.isArray(m.material) ? m.material : m.material ? [m.material] : []).forEach((x) => x.dispose());
      });
    }
  }
  rebuild(): void {
    const p = this.pattern;
    if (!p) return;
    this.clear(this.root);
    this.clear(this.extras);
    this.meshObjects = [];
    const look = YARN_LOOKS[this.state.fiber];
    const bump = this.state.texture && this.state.lod !== 'high' ? yarnTexture(this.state.fiber) : null;
    for (const inst of layout(p, this.meshes, this.state.explode)) {
      const data = this.meshes[inst.pieceId];
      if (!data || data.triangles === 0) continue;
      const geo = this.solidGeometry(data, inst.pieceId);
      const mat = new MeshStandardMaterial({
        vertexColors: true, roughness: look.rough, metalness: look.sheen > 0.8 ? 0.6 : 0,
        bumpMap: bump, bumpScale: bump ? 2.2 * look.bump : 0, side: data.open ? DoubleSide : FrontSide,
      });
      const mesh = new Mesh(geo, mat);
      mesh.applyMatrix4(inst.matrix);
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      this.root.add(mesh);
      if (!inst.mirrored && inst.copy === 0) this.meshObjects.push({ object: mesh, pieceId: inst.pieceId, data });
    }
    this.accessories();
    this.helpers();
    this.invalidate();
  }
  /**
   * Geometría sin índice: cada triángulo lleva su propio color sólido (el de su punto) y la normal suave
   * del vértice, así los cortes de color son limpios y el relieve sigue viéndose redondo.
   */
  private solidGeometry(d: MeshData, pieceId: string): BufferGeometry {
    const T = d.indices.length / 3;
    const pos = new Float32Array(T * 9), nor = new Float32Array(T * 9), col = new Float32Array(T * 9), uv = new Float32Array(T * 6);
    const hl = this.state.highlight;
    for (let t = 0; t < T; t++) {
      const round = d.faceRounds[t]!;
      const bad = this.state.errorRounds.has(`${pieceId}:${round}`);
      const dim = !!hl && (hl.pieceId !== pieceId || hl.round !== round);
      const k = dim ? 0.35 : 1;
      for (let c = 0; c < 3; c++) {
        const i = d.indices[t * 3 + c]!, o = t * 9 + c * 3;
        for (let q = 0; q < 3; q++) {
          pos[o + q] = d.positions[i * 3 + q]!;
          nor[o + q] = d.normals[i * 3 + q]!;
          col[o + q] = bad ? [0.85, 0.1, 0.1][q]! : (d.faceColors[t * 3 + q] ?? 0) * k;
        }
        uv[t * 6 + c * 2] = Math.atan2(pos[o + 2]!, pos[o]!) / (Math.PI * 2);
        uv[t * 6 + c * 2 + 1] = pos[o + 1]! / 60;
      }
    }
    const geo = new BufferGeometry();
    geo.setAttribute('position', new BufferAttribute(pos, 3));
    geo.setAttribute('normal', new BufferAttribute(nor, 3));
    geo.setAttribute('color', new BufferAttribute(col, 3));
    geo.setAttribute('uv', new BufferAttribute(uv, 2));
    return geo;
  }
  private accessories(): void {
    const p = this.pattern;
    if (!p) return;
    const insts = layout(p, this.meshes, this.state.explode);
    for (const pl of p.placements) {
      const piece = p.pieces.find((x) => x.id === pl.pieceRef);
      const data = this.meshes[pl.pieceRef];
      const anchor = piece?.anchors.find((a) => a.id === pl.anchorRef);
      const inst = insts.find((i) => i.pieceId === pl.pieceRef && !i.mirrored);
      if (!piece || !data || !anchor || !inst) continue;
      const pt = anchorPoint(data, anchor.roundNumber, anchor.angle, anchor.offset);
      const n = new Vector3(...pt.n);
      const tangent = new Vector3(0, 1, 0).cross(n).normalize();
      const mat = new MeshStandardMaterial({ color: HEX(pl.color), roughness: pl.type === 'safetyEye' ? 0.25 : 0.8 });
      const geo = this.accessoryGeometry(pl.type, pl.sizeMm);
      for (let k = 0; k < pl.count; k++) {
        const off = (k - (pl.count - 1) / 2) * pl.separation * (data.rings[0] ? Math.max(1, data.rings[0].radius / 4) : 1);
        const m = new Mesh(geo, mat);
        const pos = new Vector3(...pt.p).addScaledVector(tangent, off).addScaledVector(n, pl.sizeMm * 0.2);
        m.position.copy(pos);
        m.lookAt(pos.clone().add(n));
        m.applyMatrix4(inst.matrix);
        this.root.add(m);
      }
    }
  }
  private accessoryGeometry(type: string, size: number): BufferGeometry {
    switch (type) {
      case 'ribbon': case 'felt': return new BoxGeometry(size * 2.2, size * 0.2, size * 0.8);
      case 'button': return new CylinderGeometry(size / 2, size / 2, size * 0.2, 24).rotateX(Math.PI / 2);
      case 'bell': return new TorusGeometry(size / 2.5, size / 8, 8, 24);
      case 'nose': return new SphereGeometry(size / 2, 16, 12).scale(1, 0.8, 0.8);
      case 'embroidery': return new BoxGeometry(size, size * 0.1, size * 0.1);
      default: return new SphereGeometry(size / 2, 20, 16);
    }
  }
  private helpers(): void {
    if (this.state.grid) {
      const pts: number[] = [];
      for (let i = 0; i <= 10; i++) pts.push(i * 10 - 50, 0, 0, i * 10 - 50, 0, 100);
      for (let i = 0; i <= 10; i++) pts.push(-50, 0, i * 10, 50, 0, i * 10);
      const g = new BufferGeometry().setAttribute('position', new Float32BufferAttribute(pts, 3));
      const l = new LineSegments(g, new LineBasicMaterial({ color: 0x7a7a99 }));
      l.position.set(this.center.x, -1, this.center.z - 50);
      this.extras.add(l);
    }
    if (this.state.coin) {
      const coin = new Mesh(new CylinderGeometry(14, 14, 2, 40), new MeshStandardMaterial({ color: 0xc9b037, metalness: 0.7, roughness: 0.35 }));
      coin.position.set(this.center.x + 90, 1, this.center.z + 30);
      this.extras.add(coin);
    }
  }

  /* ---------- cámara ---------- */
  frame(): void {
    const box = this.worldBox();
    if (!isFinite(box.min.x)) { box.min.set(-50, 0, -50); box.max.set(50, 100, 50); }
    this.center.copy(box.min).add(box.max).multiplyScalar(0.5);
    this.target.copy(this.center);
    const ext = box.max.clone().sub(box.min);
    const vt = Math.tan((this.camera.fov * Math.PI) / 360);
    const ht = vt * this.camera.aspect;
    // Encaja el conjunto por alto y por ancho (en vertical el ancho manda) con 15 % de margen.
    this.dist = Math.max(60, (Math.max(ext.y / 2 / vt, ext.x / 2 / ht) + ext.z / 2) * 1.15);
    this.invalidate();
  }
  /** 10.6.1: escala 1:1 con 96 px CSS por pulgada. */
  /** Medidas (mm) de lo que se ve, de mayor a menor: la escena está en milímetros reales según la tensión del proyecto. */
  sizeMm(): [number, number, number] | null {
    const box = new Box3().setFromObject(this.root);
    if (box.isEmpty()) return null;
    const s = box.getSize(new Vector3());
    return [s.x, s.y, s.z].sort((a, b) => b - a) as [number, number, number];
  }
  realSize(): void {
    const pxPerMm = 96 / 25.4;
    const h = this.canvas.clientHeight || 300;
    this.dist = h / 2 / pxPerMm / Math.tan((this.camera.fov * Math.PI) / 360);
    this.invalidate();
  }
  preset(name: 'front' | 'back' | 'left' | 'right' | 'top' | 'bottom'): void {
    const m = { front: [0, 0], back: [Math.PI, 0], left: [-Math.PI / 2, 0], right: [Math.PI / 2, 0], top: [0, Math.PI / 2], bottom: [0, -Math.PI / 2] }[name];
    this.view.setFromEuler(new Euler(-m[1]!, m[0]!, 0, 'YXZ'));
    this.invalidate();
  }
  /** Gira la cámara alrededor de un eje de pantalla: x = derecha, y = arriba, z = hacia el observador. */
  private spin(axis: 'x' | 'y' | 'z', angle: number): void {
    const a = new Vector3(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0).applyQuaternion(this.view);
    this.view.premultiply(new Quaternion().setFromAxisAngle(a, angle)).normalize();
  }
  /** Orientación actual del modelo como [x, y, z, w] para guardarla. */
  getOrientation(): [number, number, number, number] { return this.modelQ.toArray() as [number, number, number, number]; }
  setOrientation(q: readonly number[] | null): void {
    if (q && q.length === 4 && q.every(Number.isFinite)) this.modelQ.fromArray(q as number[]).normalize(); else this.modelQ.identity();
    this.applyModel(); this.frame();
  }
  /** Gira el figura 90° sobre un eje de la pantalla (hacia arriba/derecha) o la «acuesta» según su dimensión más larga. */
  orient(action: 'x' | 'y' | 'z' | 'lay' | 'reset'): void {
    if (action === 'reset') this.modelQ.identity();
    else if (action === 'lay') {
      // La dimensión más larga debe quedar horizontal (como una serpiente en el suelo).
      this.applyModel(true);
      const b = this.worldBox();
      const e = b.max.clone().sub(b.min);
      if (e.y > e.x && e.y >= e.z) this.modelQ.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), -Math.PI / 2));
      else if (e.z > e.x && e.z > e.y) this.modelQ.premultiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2));
    } else {
      const ax = new Vector3(action === 'x' ? 1 : 0, action === 'y' ? 1 : 0, action === 'z' ? 1 : 0);
      this.modelQ.premultiply(new Quaternion().setFromAxisAngle(ax, Math.PI / 2));
    }
    this.modelQ.normalize();
    this.applyModel(); this.frame();
  }
  private worldBox(): { min: Vector3; max: Vector3 } {
    const box = { min: new Vector3(Infinity, Infinity, Infinity), max: new Vector3(-Infinity, -Infinity, -Infinity) };
    const tmp = new Vector3();
    this.root.updateMatrixWorld(true);
    this.root.children.forEach((c) => {
      const g = (c as Mesh).geometry as BufferGeometry | undefined;
      if (!g) return;
      g.computeBoundingBox();
      const b = g.boundingBox!;
      for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) {
        tmp.set(x, y, z).applyMatrix4(c.matrixWorld);
        box.min.min(tmp); box.max.max(tmp);
      }
    });
    return box;
  }
  /** Aplica la orientación del modelo girando alrededor del centro del conjunto sin rotar. */
  private applyModel(ignore = false): void {
    this.root.quaternion.identity(); this.root.position.set(0, 0, 0);
    if (ignore) return;
    const b = this.worldBox();
    if (!isFinite(b.min.x)) return;
    const pivot = b.min.clone().add(b.max).multiplyScalar(0.5);
    this.root.quaternion.copy(this.modelQ);
    this.root.position.copy(pivot).sub(pivot.clone().applyQuaternion(this.modelQ));
    this.root.updateMatrixWorld(true);
    this.invalidate();
  }
  zoom(factor: number): void { this.dist = Math.min(20000, Math.max(15, this.dist * factor)); this.invalidate(); }
  private place(): void {
    this.camera.up.set(0, 1, 0).applyQuaternion(this.view);
    this.camera.position.copy(this.target).add(new Vector3(0, 0, this.dist).applyQuaternion(this.view));
    this.camera.lookAt(this.target);
  }

  /* ---------- bucle bajo demanda (10.7.6) ---------- */
  private loop(now: number): void {
    if (this.disposed) return;
    if (this.state.turntable) { this.view.premultiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), ((now - (this.lastTime || now)) / 1000) * 0.6)).normalize(); this.dirty = true; }
    this.lastTime = now;
    if (this.dirty && !this.renderer.getContext().isContextLost()) {
      const t0 = performance.now();
      this.place();
      this.renderer.render(this.scene, this.camera);
      this.dirty = false;
      const ms = performance.now() - t0;
      if (this.lastFrame) this.watch(now - this.lastFrame, ms);
      this.lastFrame = now;
    } else if (!this.dirty) this.lastFrame = 0;
    this.raf = requestAnimationFrame(this.loop);
  }
  /** 10.3: si 2 s seguidos superan 33 ms por cuadro se baja un nivel de calidad. */
  private watch(delta: number, cost: number): void {
    const bad = Math.max(delta, cost) > 33;
    this.slow = bad ? this.slow + delta : 0;
    this.events.onfps?.(Math.round(delta));
    if (this.slow > 2000 && this.state.lod !== 'low') {
      this.slow = 0;
      this.setQuality(this.state.lod === 'high' ? 'medium' : 'low');
      this.events.onlost?.();
    }
  }

  /* ---------- entrada ---------- */
  private down = (e: PointerEvent): void => {
    this.canvas.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.pointers.size === 1) { this.moved = false; this.downAt = performance.now(); setTimeout(() => this.longPress(e), 600); }
    if (this.pointers.size === 2) this.pinch = this.span();
  };
  private twistPrev: number | null = null;
  private twist(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.atan2(b.y - a.y, b.x - a.x) : 0;
  }
  private span(): number {
    const [a, b] = [...this.pointers.values()];
    return a && b ? Math.hypot(a.x - b.x, a.y - b.y) : 0;
  }
  private move = (e: PointerEvent): void => {
    const prev = this.pointers.get(e.pointerId);
    if (!prev) return;
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (Math.abs(dx) + Math.abs(dy) > 3) this.moved = true;
    if (this.pointers.size >= 2) {
      const s = this.span();
      if (this.pinch > 0 && s > 0) this.zoom(this.pinch / s);
      this.pinch = s;
      const ang = this.twist();
      if (this.twistPrev !== null) { let d = ang - this.twistPrev; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; this.spin('z', -d); this.invalidate(); }
      this.twistPrev = ang;
    } else {
      this.twistPrev = null;
      // Trackball: arrastrar horizontal gira sobre el eje vertical de la pantalla y vertical sobre el horizontal, sin topes.
      this.spin('y', -dx * 0.008);
      this.spin('x', -dy * 0.008);
      this.invalidate();
    }
  };
  private up = (e: PointerEvent): void => {
    const was = this.pointers.has(e.pointerId);
    this.pointers.delete(e.pointerId);
    if (!was) return;
    const now = performance.now();
    if (!this.moved && now - this.downAt < 300) {
      if (now - this.lastTap < 320) { this.frame(); this.lastTap = 0; } else this.lastTap = now; // doble toque centra
    }
  };
  private longPress(e: PointerEvent): void {
    if (this.moved || !this.pointers.has(e.pointerId) || this.pointers.size !== 1) return;
    const r = this.canvas.getBoundingClientRect();
    const ray = new Raycaster();
    ray.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1), this.camera);
    const hits = ray.intersectObjects(this.meshObjects.map((m) => m.object), false);
    const hit = hits[0];
    if (!hit || hit.faceIndex == null) return;
    const entry = this.meshObjects.find((m) => m.object === hit.object)!;
    const round = entry.data.faceRounds[hit.faceIndex]!;
    if (round > 0) { navigator.vibrate?.(20); this.events.onselect?.(entry.pieceId, round); }
  }
  private wheel = (e: WheelEvent): void => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.1 : 0.9); };
  private key = (e: KeyboardEvent): void => {
    const k: Record<string, () => void> = {
      ArrowLeft: () => this.spin('y', 0.15), ArrowRight: () => this.spin('y', -0.15),
      ArrowUp: () => this.spin('x', 0.15), ArrowDown: () => this.spin('x', -0.15),
      '+': () => this.zoom(0.9), '-': () => this.zoom(1.1), Home: () => this.frame(),
    };
    const f = k[e.key];
    if (f) { e.preventDefault(); f(); this.invalidate(); }
  };

  /* ---------- pérdida de contexto (10.7.7) ---------- */
  private lost = (e: Event): void => { e.preventDefault(); this.events.onlost?.(); };
  private restored = (): void => { this.rebuild(); };

  /** 10.8: captura a 2048 px del lado largo. */
  async capture(max = 2048): Promise<Blob> {
    const w = this.canvas.clientWidth || 300, h = this.canvas.clientHeight || 300;
    const k = max / Math.max(w, h);
    const ratio = this.renderer.getPixelRatio();
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(Math.round(w * k), Math.round(h * k), false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.place();
    this.renderer.render(this.scene, this.camera);
    const blob = await new Promise<Blob>((res, rej) => this.canvas.toBlob((b) => (b ? res(b) : rej(new Error('capture'))), 'image/png'));
    this.renderer.setPixelRatio(ratio);
    this.resize();
    return blob;
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    for (const [ev, fn] of [['pointerdown', this.down], ['pointermove', this.move], ['pointerup', this.up], ['pointercancel', this.up]] as const) this.canvas.removeEventListener(ev, fn as EventListener);
    this.canvas.removeEventListener('webglcontextlost', this.lost);
    this.canvas.removeEventListener('webglcontextrestored', this.restored);
    this.canvas.removeEventListener('wheel', this.wheel);
    this.canvas.removeEventListener('keydown', this.key);
    this.clear(this.root);
    this.clear(this.extras);
    disposeYarnTextures();
    this.renderer.dispose();
    this.renderer.forceContextLoss();
  }
}
void Euler; void Matrix4;
