/**
 * Sonidos de la interfaz. Se sintetizan con WebAudio (cero archivos, cero red, sin dependencias).
 * Si existe un archivo propio en `public/sonidos/<nombre>.ogg|.mp3|.wav` se usa en su lugar (ver GUIA, sección de sonidos).
 */
export type SoundName = 'tap' | 'confirm' | 'round' | 'piece' | 'project' | 'error';
export const SOUND_NAMES: readonly SoundName[] = ['tap', 'confirm', 'round', 'piece', 'project', 'error'];

let ctx: AudioContext | null = null;
const overrides = new Map<SoundName, AudioBuffer | null>();
let enabled = true;
let volume = 0.7;

export function configureSound(on: boolean, vol: number): void { enabled = on; volume = Math.max(0, Math.min(1, vol / 100)); }

function context(): AudioContext | null {
  if (ctx) return ctx;
  const C = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext });
  const Ctor = C.AudioContext ?? C.webkitAudioContext;
  if (!Ctor) return null;
  try { ctx = new Ctor(); } catch { ctx = null; }
  return ctx;
}

async function tryOverride(name: SoundName, c: AudioContext): Promise<AudioBuffer | null> {
  if (overrides.has(name)) return overrides.get(name) ?? null;
  overrides.set(name, null);
  for (const ext of ['ogg', 'mp3', 'wav']) {
    try {
      const r = await fetch(`./sonidos/${name}.${ext}`, { cache: 'force-cache' });
      const type = r.headers.get('content-type') ?? '';
      if (!r.ok || type.includes('text/html')) continue; // el servidor devuelve index.html cuando el archivo no existe
      const buf = await c.decodeAudioData(await r.arrayBuffer());
      overrides.set(name, buf);
      return buf;
    } catch { /* se prueba el siguiente formato */ }
  }
  return null;
}

/** [frecuencia Hz, inicio s, duración s, onda, volumen relativo] */
type Note = readonly [number, number, number, OscillatorType, number];
const SCORE: Record<SoundName, readonly Note[]> = {
  tap: [[740, 0, 0.05, 'triangle', 0.5]],
  confirm: [[523, 0, 0.09, 'triangle', 0.7], [784, 0.08, 0.14, 'triangle', 0.7]],
  round: [[523, 0, 0.1, 'sine', 0.8], [659, 0.09, 0.1, 'sine', 0.8], [784, 0.18, 0.2, 'sine', 0.8]],
  piece: [[523, 0, 0.12, 'triangle', 0.8], [659, 0.11, 0.12, 'triangle', 0.8], [784, 0.22, 0.12, 'triangle', 0.8], [1047, 0.33, 0.35, 'triangle', 0.9], [1319, 0.45, 0.5, 'sine', 0.5]],
  project: [[523, 0, 0.12, 'triangle', 0.8], [659, 0.1, 0.12, 'triangle', 0.8], [784, 0.2, 0.12, 'triangle', 0.8], [1047, 0.3, 0.16, 'triangle', 0.9], [784, 0.46, 0.1, 'triangle', 0.8], [1047, 0.56, 0.1, 'triangle', 0.8], [1319, 0.66, 0.2, 'triangle', 0.9], [1568, 0.86, 0.7, 'sine', 0.9], [1047, 0.86, 0.7, 'sine', 0.5], [784, 0.86, 0.7, 'sine', 0.4]],
  error: [[330, 0, 0.12, 'square', 0.35], [247, 0.13, 0.2, 'square', 0.35]],
};

export function play(name: SoundName): void {
  if (!enabled || volume <= 0) return;
  const c = context();
  if (!c) return;
  if (c.state === 'suspended') void c.resume().catch(() => undefined);
  void tryOverride(name, c).then((buf) => {
    const master = c.createGain();
    master.gain.value = volume * 0.35;
    master.connect(c.destination);
    if (buf) { const s = c.createBufferSource(); s.buffer = buf; s.connect(master); s.start(); return; }
    const t0 = c.currentTime + 0.01;
    for (const [f, at, dur, type, g] of SCORE[name]) {
      const o = c.createOscillator(), env = c.createGain();
      o.type = type; o.frequency.value = f;
      env.gain.setValueAtTime(0.0001, t0 + at);
      env.gain.exponentialRampToValueAtTime(g, t0 + at + 0.012);
      env.gain.exponentialRampToValueAtTime(0.0001, t0 + at + dur);
      o.connect(env); env.connect(master);
      o.start(t0 + at); o.stop(t0 + at + dur + 0.05);
    }
  });
}
