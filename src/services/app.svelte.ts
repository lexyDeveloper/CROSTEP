/** Estado de la aplicación: proyecto activo, deshacer/rehacer, autoguardado y avisos. */
import { db, type ProjectRecord } from '../adapters/db.ts';
import { secrets } from '../adapters/secrets.ts';
import { emptyAuthor, nowIso } from '../core/project.ts';
import type { AuthorProfile, Lang, Pattern, Terminology } from '../core/types.ts';
import { validatePattern, type Issue } from '../core/validate.ts';
import { fromBase64Url, newSecretKey, publicKeyOf, toBase64Url } from '../crypto/suite.ts';
import { commitImport, journal, loadProject, purgeExpired, saveProject, trashProject, restoreProject } from './projects.ts';

export type Tab = 'library' | 'design' | 'view3d' | 'publish' | 'workshop';
export type DesignTab = 'data' | 'pieces' | 'materials' | 'assembly' | 'steps';

export const settings = $state({
  onboarded: false,
  tourDone: false,
  exampleInstalled: false,
  immersive: true,
  sound: true,
  soundVolume: 70,
  haptics: true,
  celebrations: true,
  lang: 'es' as Lang,
  terminology: 'es-lat' as Terminology,
  units: 'metric' as 'metric' | 'imperial',
  theme: 'auto' as 'auto' | 'light' | 'dark' | 'contrast',
  textScale: 100,
  leftHanded: false,
  reducedMotion: false,
  quality: 'auto' as 'auto' | 'low' | 'medium' | 'high',
  disable3d: false,
  volumeButtons: false,
  voice: false,
  speak: false,
  breakMinutes: 0,
  authorName: '',
  lastBackup: '',
  backupFolder: '',
  clientIds: {} as Record<string, string>,
});

export const ui = $state({
  tab: 'library' as Tab,
  designTab: 'pieces' as DesignTab,
  pieceId: '',
  roundId: '',
  toast: null as null | { text: string; action?: { label: string; run: () => void }; error?: boolean },
  online: true,
  tour: false,
  /** Sección del Taller que se debe abrir al entrar (p. ej. desde una lección). */
  workshopOpen: '' as '' | 'weave',
  /** Archivo recibido desde fuera (intención de Android «abrir con CROSTEP»). */
  incoming: null as { name: string; bytes: Uint8Array } | null,
});

export const project = $state({
  current: null as Pattern | null,
  save: 'saved' as 'saved' | 'saving' | 'error',
  canUndo: false,
  canRedo: false,
});

let undoStack: string[] = [];
let redoStack: string[] = [];
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let toastTimer: ReturnType<typeof setTimeout> | undefined;
export const HISTORY = 100;

export function toast(text: string, opts: { action?: { label: string; run: () => void }; error?: boolean; ms?: number } = {}): void {
  clearTimeout(toastTimer);
  ui.toast = { text, action: opts.action, error: opts.error };
  // 5.1.4: deshacer visible durante 8 segundos.
  toastTimer = setTimeout(() => (ui.toast = null), opts.ms ?? (opts.action ? 8000 : 3500));
}

export function issues(): Issue[] {
  return project.current ? validatePattern(project.current) : [];
}

async function flush(): Promise<void> {
  clearTimeout(saveTimer);
  saveTimer = undefined;
  if (!project.current) return;
  const snap = $state.snapshot(project.current) as Pattern;
  try {
    await saveProject(snap);
    if (!saveTimer) project.save = 'saved';
  } catch {
    project.save = 'error';
  }
}
export const retrySave = flush;
export const saveNow = async (): Promise<void> => {
  if (saveTimer) await flush();
};

function scheduleSave(): void {
  project.save = 'saving';
  clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 500);
}

/** Único camino para modificar el proyecto activo: registra historial, diario y guardado. */
export function update(change: (p: Pattern) => void): void {
  const p = project.current;
  if (!p) return;
  const before = JSON.stringify(p);
  change(p);
  if (JSON.stringify(p) === before) return;
  p.updatedAt = nowIso();
  undoStack.push(before);
  if (undoStack.length > HISTORY) undoStack.shift();
  redoStack = [];
  project.canUndo = true;
  project.canRedo = false;
  void journal($state.snapshot(p) as Pattern).catch(() => undefined);
  scheduleSave();
}

function step(from: string[], to: string[]): void {
  const p = project.current;
  const prev = from.pop();
  if (!p || !prev) return;
  to.push(JSON.stringify(p));
  project.current = JSON.parse(prev) as Pattern;
  project.current.updatedAt = nowIso();
  project.canUndo = undoStack.length > 0;
  project.canRedo = redoStack.length > 0;
  scheduleSave();
}
export const undo = (): void => step(undoStack, redoStack);
export const redo = (): void => step(redoStack, undoStack);

export function setProject(p: Pattern | null): void {
  project.current = p;
  undoStack = [];
  redoStack = [];
  project.canUndo = project.canRedo = false;
  project.save = 'saved';
  ui.pieceId = p?.pieces[0]?.id ?? '';
  ui.roundId = '';
  localStorage.setItem('crostep.active', p?.id ?? '');
}

export async function openProject(id: string): Promise<boolean | 'damaged'> {
  await saveNow();
  const r = await loadProject(id);
  if (!r) return false;
  setProject(r.pattern);
  if (r.recovered) scheduleSave();
  return r.intact ? true : 'damaged';
}

export async function createProject(p: Pattern): Promise<void> {
  await saveNow();
  setProject(p);
  await saveProject($state.snapshot(project.current!) as Pattern);
  ui.tab = 'design';
}
export async function adopt(pattern: Pattern, media: Record<string, Uint8Array>, extra: Partial<ProjectRecord> = {}): Promise<void> {
  const p = await commitImport(pattern, media, extra);
  await openProject(p.id);
  ui.tab = 'design';
}

export async function removeProject(id: string, undoLabel: string, message: string): Promise<void> {
  if (project.current?.id === id) {
    await saveNow();
    setProject(null);
  }
  await trashProject(id);
  toast(message, { action: { label: undoLabel, run: () => void restoreProject(id) } });
}

/* ---------- Ajustes, autor e identidad ---------- */
export async function saveSettings(): Promise<void> {
  await db.settings.put({ key: 'settings', value: $state.snapshot(settings) });
}

export async function boot(): Promise<boolean> {
  try {
    await db.open();
    const saved = await db.settings.get('settings');
    if (saved && typeof saved.value === 'object') Object.assign(settings, saved.value);
    else {
      const l = navigator.language.slice(0, 2);
      settings.lang = l === 'en' || l === 'pt' || l === 'fr' ? l : 'es';
    }
    await navigator.storage?.persist?.().catch(() => false);
    await purgeExpired();
    const active = localStorage.getItem('crostep.active');
    if (active) await openProject(active);
    return true;
  } catch {
    return false;
  }
}

export async function profile(): Promise<AuthorProfile> {
  const all = await db.authors.toArray();
  if (all[0]) return all[0];
  const a = emptyAuthor(settings.authorName);
  await db.authors.put(a);
  return a;
}

/** 8.7: la clave se genera al firmar por primera vez y nunca sale sin sellar. */
export async function identity(): Promise<{ profile: AuthorProfile; secretKey: Uint8Array }> {
  const me = await profile();
  let secretKey = await secrets.get('identity');
  if (!secretKey) {
    secretKey = newSecretKey();
    await secrets.set('identity', secretKey);
  }
  const publicKey = toBase64Url(publicKeyOf(secretKey));
  if (me.publicKey !== publicKey) {
    me.publicKey = publicKey;
    await db.authors.put(me);
  }
  return { profile: me, secretKey };
}
export const publicKeyBytes = (p: AuthorProfile): Uint8Array | null => (p.publicKey ? fromBase64Url(p.publicKey) : null);
