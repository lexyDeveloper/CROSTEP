/** Motivación al estilo «racha y celebración»: todo es local (sin cuentas, sin telemetría). */
import { db } from '../adapters/db.ts';
import { WEEK_BONUS_XP, advanceStreak, daysBetween, levelFloor, levelOf, newBadges, weekStart, type Stats } from '../core/gamification.ts';
import { play } from '../ui/sound.ts';

export type RewardKind = 'round' | 'piece' | 'project' | 'save' | 'publish' | 'file' | 'goal' | 'badge' | 'level';
export const XP: Record<RewardKind, number> = { round: 5, piece: 50, project: 200, save: 10, publish: 40, file: 25, goal: 0, badge: 0, level: 0 };

export const progress = $state({
  xp: 0, streak: 0, best: 0, lastDay: '', shields: 0,
  pieces: 0, projects: 0, rounds: 0, saves: 0, publishes: 0, files: 0, weeks: 0,
  weekId: '', weekRounds: 0, weekGoal: 60, weekDone: false,
  badges: [] as string[],
});
export interface CelebrationExtras { badges: string[]; goal: boolean; shieldUsed: boolean; shieldEarned: boolean }
const noExtras = (): CelebrationExtras => ({ badges: [], goal: false, shieldUsed: false, shieldEarned: false });
export const celebration = $state<{ open: boolean; kind: RewardKind; xp: number; seq: number; leveledUp: boolean; at: number; extras: CelebrationExtras }>({
  open: false, kind: 'piece', xp: 0, seq: 0, leveledUp: false, at: 0, extras: noExtras(),
});

export { levelOf, levelFloor, daysBetween };
/** Compatibilidad: racha sin escudo (las pruebas y ajustes antiguos la usan). */
export function nextStreak(prev: { streak: number; lastDay: string }, today: string): number {
  return advanceStreak({ ...prev, shields: 0 }, today).streak;
}

const dayKey = (d: Date): string => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export async function loadProgress(): Promise<void> {
  try {
    const rec = await db.settings.get('progress');
    if (rec && typeof rec.value === 'object') Object.assign(progress, rec.value);
  } catch { /* sin progreso previo */ }
}
const persist = (): void => { void db.settings.put({ key: 'progress', value: $state.snapshot(progress) }).catch(() => undefined); };
export function setWeekGoal(n: number): void { progress.weekGoal = n; persist(); }

/** Suma XP, actualiza racha, meta semanal e insignias, suena y, en los hitos, abre la celebración. */
export function reward(kind: RewardKind): void {
  const before = levelOf(progress.xp);
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- fecha puntual, no estado reactivo
  const today = dayKey(new Date());
  const extras = noExtras();

  const st = advanceStreak(progress, today);
  progress.streak = st.streak;
  progress.shields = st.shields;
  extras.shieldUsed = st.usedShield;
  extras.shieldEarned = st.earnedShield;
  progress.best = Math.max(progress.best, progress.streak);
  progress.lastDay = today;

  const ws = weekStart(today);
  if (progress.weekId !== ws) { progress.weekId = ws; progress.weekRounds = 0; progress.weekDone = false; }

  progress.xp += XP[kind];
  if (kind === 'round') { progress.rounds += 1; progress.weekRounds += 1; }
  if (kind === 'piece') progress.pieces += 1;
  if (kind === 'project') progress.projects += 1;
  if (kind === 'save') progress.saves += 1;
  if (kind === 'publish') progress.publishes += 1;
  if (kind === 'file') progress.files += 1;

  if (!progress.weekDone && progress.weekRounds >= progress.weekGoal) {
    progress.weekDone = true; progress.weeks += 1; progress.xp += WEEK_BONUS_XP; extras.goal = true;
  }
  const fresh = newBadges($state.snapshot(progress) as Stats);
  if (fresh.length) { progress.badges = [...progress.badges, ...fresh]; extras.badges = fresh; }
  persist();

  const leveledUp = levelOf(progress.xp) > before;
  const milestone = kind === 'piece' || kind === 'project' || kind === 'publish' || kind === 'file';
  const special = extras.goal || extras.badges.length > 0;
  play(milestone || extras.goal ? (kind === 'project' ? 'project' : 'piece') : kind === 'round' ? 'round' : kind === 'save' ? 'confirm' : 'piece');
  if (milestone || leveledUp || special) {
    celebration.kind = milestone ? kind : extras.goal ? 'goal' : extras.badges.length ? 'badge' : 'level';
    celebration.xp = XP[kind] + (extras.goal ? WEEK_BONUS_XP : 0);
    celebration.leveledUp = leveledUp;
    celebration.extras = extras;
    celebration.at = Date.now();
    celebration.seq += 1;
    celebration.open = true;
  }
}
