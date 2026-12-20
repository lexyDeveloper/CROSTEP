/** Motivación al estilo «racha y celebración»: todo es local (sin cuentas, sin telemetría). */
import { db } from '../adapters/db.ts';
import { play } from '../ui/sound.ts';

export type RewardKind = 'round' | 'piece' | 'project' | 'save' | 'publish' | 'file';
export const XP: Record<RewardKind, number> = { round: 5, piece: 50, project: 200, save: 10, publish: 40, file: 25 };

export const progress = $state({ xp: 0, streak: 0, best: 0, lastDay: '', pieces: 0, projects: 0, rounds: 0 });
export const celebration = $state<{ open: boolean; kind: RewardKind; xp: number; seq: number; leveledUp: boolean }>({ open: false, kind: 'piece', xp: 0, seq: 0, leveledUp: false });

export const levelOf = (xp: number): number => Math.floor(Math.sqrt(xp / 50)) + 1;
export const levelFloor = (lvl: number): number => 50 * (lvl - 1) ** 2;

const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Días de calendario completos entre dos claves AAAA-MM-DD. */
export function daysBetween(a: string, b: string): number {
  const [ya, ma, da] = a.split('-').map(Number), [yb, mb, dbb] = b.split('-').map(Number);
  return Math.round((Date.UTC(yb!, mb! - 1, dbb!) - Date.UTC(ya!, ma! - 1, da!)) / 86400000);
}
/** Racha: mismo día no cambia, el día siguiente suma, cualquier otro salto reinicia en 1. */
export function nextStreak(prev: { streak: number; lastDay: string }, today: string): number {
  if (!prev.lastDay) return 1;
  const d = daysBetween(prev.lastDay, today);
  return d === 0 ? Math.max(1, prev.streak) : d === 1 ? prev.streak + 1 : 1;
}

export async function loadProgress(): Promise<void> {
  try {
    const rec = await db.settings.get('progress');
    if (rec && typeof rec.value === 'object') Object.assign(progress, rec.value);
  } catch { /* sin progreso previo */ }
}
const persist = (): void => { void db.settings.put({ key: 'progress', value: $state.snapshot(progress) }).catch(() => undefined); };

/** Suma XP, actualiza la racha, suena y, en los hitos, abre la celebración a pantalla completa. */
export function reward(kind: RewardKind): void {
  const before = levelOf(progress.xp);
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- fecha puntual, no estado reactivo
  const today = dayKey(new Date());
  progress.streak = nextStreak(progress, today);
  progress.best = Math.max(progress.best, progress.streak);
  progress.lastDay = today;
  progress.xp += XP[kind];
  if (kind === 'round') progress.rounds += 1;
  if (kind === 'piece') progress.pieces += 1;
  if (kind === 'project') progress.projects += 1;
  persist();
  const leveledUp = levelOf(progress.xp) > before;
  play(kind === 'project' ? 'project' : kind === 'round' ? 'round' : kind === 'save' ? 'confirm' : 'piece');
  if (kind === 'piece' || kind === 'project' || kind === 'publish' || kind === 'file' || leveledUp) {
    celebration.kind = kind; celebration.xp = XP[kind]; celebration.leveledUp = leveledUp; celebration.seq += 1; celebration.open = true;
  }
}
