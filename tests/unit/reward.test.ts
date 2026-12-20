import { describe, expect, it } from 'vitest';
import { daysBetween, levelFloor, levelOf, nextStreak } from '../../src/services/reward.svelte.ts';

describe('racha y niveles', () => {
  it('la primera actividad inicia la racha en 1', () => expect(nextStreak({ streak: 0, lastDay: '' }, '2026-12-18')).toBe(1));
  it('el mismo día no cambia la racha', () => expect(nextStreak({ streak: 4, lastDay: '2026-12-18' }, '2026-12-18')).toBe(4));
  it('al día siguiente suma uno', () => expect(nextStreak({ streak: 4, lastDay: '2026-12-17' }, '2026-12-18')).toBe(5));
  it('cruzando fin de mes y de año sigue contando', () => {
    expect(daysBetween('2026-12-31', '2027-01-01')).toBe(1);
    expect(nextStreak({ streak: 9, lastDay: '2026-12-31' }, '2027-01-01')).toBe(10);
  });
  it('si pasa un día sin tejer, se reinicia', () => expect(nextStreak({ streak: 9, lastDay: '2026-12-15' }, '2026-12-18')).toBe(1));
  it('los niveles crecen y cada nivel empieza en su piso de XP', () => {
    expect(levelOf(0)).toBe(1);
    for (let l = 1; l < 12; l++) {
      expect(levelOf(levelFloor(l))).toBe(l);
      expect(levelOf(levelFloor(l + 1) - 1)).toBe(l);
    }
  });
});
