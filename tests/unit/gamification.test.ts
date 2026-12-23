import { describe, expect, it } from 'vitest';
import { BADGES, MAX_SHIELDS, advanceStreak, newBadges, rankKey, weekStart, type Stats } from '../../src/core/gamification.ts';

const base: Stats = { xp: 0, streak: 0, best: 0, lastDay: '', shields: 0, rounds: 0, pieces: 0, projects: 0, saves: 0, publishes: 0, files: 0, weeks: 0, badges: [] };

describe('racha con escudo', () => {
  it('el día siguiente suma y el mismo día no cambia', () => {
    expect(advanceStreak({ streak: 3, lastDay: '2026-12-17', shields: 0 }, '2026-12-18').streak).toBe(4);
    expect(advanceStreak({ streak: 3, lastDay: '2026-12-18', shields: 0 }, '2026-12-18').streak).toBe(3);
  });
  it('un día perdido sin escudo reinicia', () => {
    expect(advanceStreak({ streak: 9, lastDay: '2026-12-15', shields: 0 }, '2026-12-17')).toMatchObject({ streak: 1, usedShield: false });
  });
  it('un día perdido con escudo lo gasta y conserva la racha', () => {
    expect(advanceStreak({ streak: 9, lastDay: '2026-12-15', shields: 1 }, '2026-12-17')).toMatchObject({ streak: 10, shields: 0, usedShield: true });
  });
  it('dos días perdidos reinician aunque haya escudo', () => {
    expect(advanceStreak({ streak: 9, lastDay: '2026-12-14', shields: 2 }, '2026-12-17').streak).toBe(1);
  });
  it('cada 7 días se gana un escudo, con tope', () => {
    expect(advanceStreak({ streak: 6, lastDay: '2026-12-17', shields: 0 }, '2026-12-18')).toMatchObject({ streak: 7, shields: 1, earnedShield: true });
    expect(advanceStreak({ streak: 6, lastDay: '2026-12-17', shields: MAX_SHIELDS }, '2026-12-18').shields).toBe(MAX_SHIELDS);
  });
  it('cruza fin de año', () => {
    expect(advanceStreak({ streak: 2, lastDay: '2026-12-31', shields: 0 }, '2027-01-01').streak).toBe(3);
  });
});

describe('semana, rangos e insignias', () => {
  it('la semana empieza en lunes', () => {
    expect(weekStart('2026-12-21')).toBe('2026-12-21'); // lunes
    expect(weekStart('2026-12-27')).toBe('2026-12-21'); // domingo
    expect(weekStart('2026-12-20')).toBe('2026-12-14'); // domingo anterior
    expect(weekStart('2027-01-01')).toBe('2026-12-28');
  });
  it('el rango sube con el nivel', () => {
    expect(rankKey(1)).toBe('rank.1');
    expect(rankKey(3)).toBe('rank.2');
    expect(rankKey(4)).toBe('rank.2');
    expect(rankKey(12)).toBe('rank.5');
    expect(rankKey(99)).toBe('rank.5');
  });
  it('desbloquea solo las insignias nuevas', () => {
    expect(newBadges(base)).toEqual([]);
    expect(newBadges({ ...base, rounds: 1 })).toEqual(['first_round']);
    expect(newBadges({ ...base, rounds: 1, badges: ['first_round'] })).toEqual([]);
    const todo = newBadges({ ...base, xp: 99999, rounds: 600, pieces: 20, projects: 9, best: 40, publishes: 1, files: 1, weeks: 1 });
    expect(todo.sort()).toEqual(BADGES.map((b) => b.id).sort());
  });
});
