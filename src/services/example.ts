/** Proyecto de ejemplo «Serpiente simple»: se instala en el primer uso por la misma ruta de importación real (firma incluida). */
import { db } from '../adapters/db.ts';
import { format } from './format.ts';
import { commitImport } from './projects.ts';

export const EXAMPLE_TAG = 'ejemplo';
const URL_EXAMPLE = './ejemplos/serpiente-simple.crostep';

export async function findExample(): Promise<string | null> {
  const all = await db.projects.toArray();
  return all.find((p) => p.tags.includes(EXAMPLE_TAG))?.id ?? null;
}

/** Devuelve el id del proyecto de ejemplo, instalándolo si aún no existe (o si se borró y se vuelve a pedir). */
export async function installExample(): Promise<string | null> {
  const existing = await findExample();
  if (existing) return existing;
  const res = await fetch(URL_EXAMPLE);
  if (!res.ok) return null;
  const bytes = new Uint8Array(await res.arrayBuffer());
  const data = await format('importProject', bytes, undefined);
  // Las etiquetas del registro salen del patrón: se marca allí para reconocerlo como ejemplo.
  if (!data.pattern.tags.includes(EXAMPLE_TAG)) data.pattern.tags.push(EXAMPLE_TAG);
  const p = await commitImport(data.pattern, data.media, { signed: !!data.signature?.valid, sealed: data.sealed });
  return p.id;
}
