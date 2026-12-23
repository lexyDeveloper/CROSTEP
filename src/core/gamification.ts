/**
 * Reglas puras de progreso (nivel, rango, racha con escudo, meta semanal e insignias).
 * No toca el DOM, el reloj ni el almacenamiento: quien llama pasa las fechas y guarda el estado.
 */
export interface Stats {
  xp: number;
  streak: number;
  best: number;
  lastDay: string;
  shields: number;
  rounds: number;
  pieces: number;
  projects: number;
  saves: number;
  publishes: number;
  files: number;
  weeks: number;
  badges: string[];
}

export const levelOf = (xp: number): number => Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
export const levelFloor = (lvl: number): number => 50 * (lvl - 1) ** 2;

/** Rangos por nivel mínimo; la clave de texto es `rank.<n>`. */
export const RANKS: readonly [minLevel: number, key: string][] = [[1, 'rank.1'], [3, 'rank.2'], [5, 'rank.3'], [8, 'rank.4'], [12, 'rank.5']];
export function rankKey(level: number): string {
  let key = RANKS[0]![1];
  for (const [min, k] of RANKS) if (level >= min) key = k;
  return key;
}

const dayNum = (key: string): number => {
  const [y, m, d] = key.split('-').map(Number);
  return Math.round(Date.UTC(y!, m! - 1, d!) / 86400000);
};
export const daysBetween = (a: string, b: string): number => dayNum(b) - dayNum(a);

/** Lunes de la semana a la que pertenece el día (AAAA-MM-DD). */
export function weekStart(day: string): string {
  const n = dayNum(day);
  const dow = (((n + 4) % 7) + 7) % 7; // 0 = domingo (1970-01-01 fue jueves)
  const monday = n - ((dow + 6) % 7);
  const d = new Date(monday * 86400000);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const SHIELD_EVERY = 7; // un escudo por cada 7 días de racha
export const MAX_SHIELDS = 2;

export interface StreakResult { streak: number; shields: number; usedShield: boolean; earnedShield: boolean }
/**
 * Racha: mismo día no cambia; el día siguiente suma; si falló exactamente un día y hay escudo, se gasta
 * y la racha continúa; cualquier otro salto la reinicia en 1. Cada 7 días seguidos se gana un escudo (máx. 2).
 */
export function advanceStreak(prev: { streak: number; lastDay: string; shields: number }, today: string): StreakResult {
  if (!prev.lastDay) return { streak: 1, shields: prev.shields, usedShield: false, earnedShield: false };
  const gap = daysBetween(prev.lastDay, today);
  if (gap <= 0) return { streak: Math.max(1, prev.streak), shields: prev.shields, usedShield: false, earnedShield: false };
  let streak: number;
  let shields = prev.shields;
  let usedShield = false;
  if (gap === 1) streak = prev.streak + 1;
  else if (gap === 2 && shields > 0) { streak = prev.streak + 1; shields -= 1; usedShield = true; }
  else streak = 1;
  const earnedShield = streak > prev.streak && streak % SHIELD_EVERY === 0 && shields < MAX_SHIELDS;
  if (earnedShield) shields += 1;
  return { streak, shields, usedShield, earnedShield };
}

export const WEEK_GOALS = [30, 60, 120] as const;
export const WEEK_BONUS_XP = 100;

export interface Badge { id: string; icon: string; test: (s: Stats, level: number) => boolean }
export const BADGES: readonly Badge[] = [
  { id: 'first_round', icon: 'check', test: (s) => s.rounds >= 1 },
  { id: 'rounds_100', icon: 'counter', test: (s) => s.rounds >= 100 },
  { id: 'rounds_500', icon: 'yarn', test: (s) => s.rounds >= 500 },
  { id: 'first_piece', icon: 'bear', test: (s) => s.pieces >= 1 },
  { id: 'pieces_10', icon: 'shapes', test: (s) => s.pieces >= 10 },
  { id: 'first_project', icon: 'trophy', test: (s) => s.projects >= 1 },
  { id: 'projects_5', icon: 'star', test: (s) => s.projects >= 5 },
  { id: 'streak_3', icon: 'flame', test: (s) => s.best >= 3 },
  { id: 'streak_7', icon: 'flame', test: (s) => s.best >= 7 },
  { id: 'streak_30', icon: 'flame', test: (s) => s.best >= 30 },
  { id: 'level_5', icon: 'sparkle', test: (_s, l) => l >= 5 },
  { id: 'level_10', icon: 'sparkle', test: (_s, l) => l >= 10 },
  { id: 'published', icon: 'book', test: (s) => s.publishes >= 1 },
  { id: 'sharer', icon: 'folder', test: (s) => s.files >= 1 },
  { id: 'week_goal', icon: 'timer', test: (s) => s.weeks >= 1 },
];
/** Insignias que se cumplen ahora y aún no estaban guardadas. */
export function newBadges(s: Stats): string[] {
  const level = levelOf(s.xp);
  return BADGES.filter((b) => !s.badges.includes(b.id) && b.test(s, level)).map((b) => b.id);
}
