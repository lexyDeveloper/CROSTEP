/** Todos los textos visibles salen de aquí (5.x). Cada clave trae [es, en, pt, fr]. */
import { settings } from '../../services/app.svelte.ts';
import { core } from './core.ts';
import { design } from './design.ts';
import { more } from './more.ts';
import { publish } from './publish.ts';
import { workshop } from './workshop.ts';
import { tour } from './tour.ts';
import { lessons } from './lessons.ts';
import { rewards } from './rewards.ts';
import { extras } from './extras.ts';
import { intros } from './intros.ts';
import { progressText } from './progress.ts';

export type Entry = readonly [es: string, en: string, pt: string, fr: string];
export const TABLE = { ...core, ...design, ...more, ...publish, ...workshop, ...tour, ...lessons, ...rewards, ...extras, ...intros, ...progressText } satisfies Record<string, Entry>;
export type Key = keyof typeof TABLE;
const COLUMN = { es: 0, en: 1, pt: 2, fr: 3 } as const;

export function t(key: Key, params: Record<string, string | number> = {}): string {
  const entry = TABLE[key] as Entry | undefined;
  const text = entry ? entry[COLUMN[settings.lang]] : key;
  return text.replace(/\{(\w+)\}/g, (m, name: string) => (Object.hasOwn(params, name) ? String(params[name]) : m));
}
/** Para claves construidas a partir de enumeraciones del modelo. */
export const tx = (prefix: string, value: string | number): string => t(`${prefix}.${value}` as Key);
/** Plurales: la entrada separa "uno|otros". */
export function tn(key: Key, n: number): string {
  const [one = '', other = one] = t(key, { n }).split('|');
  return new Intl.PluralRules(settings.lang).select(n) === 'one' ? one : other;
}
