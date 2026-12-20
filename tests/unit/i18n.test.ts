/** Todos los textos existen en los 4 idiomas y conservan los mismos {marcadores}. */
import { describe, expect, it } from 'vitest';
import { TABLE } from '../../src/ui/i18n/index.svelte.ts';

const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');
describe('i18n', () => {
  const entries = Object.entries(TABLE) as [string, readonly string[]][];
  it('hay textos', () => expect(entries.length).toBeGreaterThan(300));
  it('cada clave tiene 4 idiomas no vacíos', () => {
    const bad = entries.filter(([, e]) => e.length !== 4 || e.some((s) => typeof s !== 'string' || !s.trim()));
    expect(bad.map(([k]) => k)).toEqual([]);
  });
  it('los marcadores coinciden entre idiomas', () => {
    const bad = entries.filter(([, e]) => new Set(e.map(ph)).size > 1);
    expect(bad.map(([k]) => k)).toEqual([]);
  });
  it('ningún idioma deja el texto en español por descuido en frases largas', () => {
    const same = entries.filter(([, e]) => e[0]!.length > 40 && (e[1] === e[0] || e[2] === e[0] || e[3] === e[0]));
    expect(same.map(([k]) => k)).toEqual([]);
  });
});
