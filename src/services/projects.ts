/** Casos de uso de proyectos: guardar por partes, papelera, versiones e importación atómica. */
import { db, type ProjectRecord } from '../adapters/db.ts';
import { stitchMap } from '../core/catalog.ts';
import { pieceTotals } from '../core/count.ts';
import { newId } from '../core/ids.ts';
import { duplicatePattern, nowIso } from '../core/project.ts';
import type { Pattern } from '../core/types.ts';
import { sha256 } from '../crypto/suite.ts';
import type { MediaBytes } from '../format/crostep.ts';
import { deepClone } from '../core/clone.ts';

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
/** JSON con claves ordenadas: la suma no depende del orden de inserción. */
const canonical = (x: unknown): string =>
  JSON.stringify(x, (_k, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1)))
      : v,
  );
const checksum = async (p: Pattern) => hex(await sha256(new TextEncoder().encode(canonical(p))));
export const TRASH_DAYS = 30;
export const AUTO_SNAPSHOTS = 10;

function toRecord(p: Pattern, extra: Partial<ProjectRecord>, sum: string): ProjectRecord {
  const { pieces, ...rest } = p;
  const defs = stitchMap(p.customStitches);
  return {
    favorite: false, signed: false, sealed: false, ...extra,
    id: p.id, title: p.title, author: p.author.displayName, status: p.status, category: p.category,
    updatedAt: p.updatedAt, tags: [...p.tags], pieces: pieces.length,
    rounds: pieces.reduce((n, x) => n + pieceTotals(x, defs).rounds, 0),
    pieceNames: pieces.map((x) => x.name),
    yarns: p.palette.flatMap((e) => [e.alias, e.yarnName, e.colorName].filter(Boolean)),
    paid: p.commerce?.mode === 'paid',
    checksum: sum,
    data: { ...rest, pieceOrder: pieces.map((x) => x.id) },
  };
}

/** Escribe solo lo que cambió (14.3). */
const written = new Map<string, string>();
export async function saveProject(p: Pattern, extra: Partial<ProjectRecord> = {}): Promise<void> {
  const sum = await checksum(p);
  await db.transaction('rw', db.projects, db.pieces, db.journal, async () => {
    const old = await db.projects.get(p.id);
    await db.projects.put(toRecord(p, { favorite: old?.favorite, signed: old?.signed, sealed: old?.sealed, ...extra }, sum));
    for (const piece of p.pieces) {
      const json = JSON.stringify(piece);
      const key = `${p.id}/${piece.id}`;
      if (written.get(key) === json && old?.data.pieceOrder.includes(piece.id)) continue;
      await db.pieces.put({ projectId: p.id, id: piece.id, piece });
      written.set(key, json);
    }
    const keep = new Set(p.pieces.map((x) => x.id));
    for (const id of old?.data.pieceOrder ?? []) if (!keep.has(id)) await db.pieces.delete([p.id, id]);
    await db.journal.delete(p.id);
  });
}

export async function loadProject(id: string): Promise<{ pattern: Pattern; intact: boolean; recovered: boolean } | null> {
  const rec = await db.projects.get(id);
  if (!rec) return null;
  const rows = new Map((await db.pieces.where('projectId').equals(id).toArray()).map((r) => [r.id, r.piece]));
  const { pieceOrder, ...rest } = rec.data;
  const p: Pattern = { ...rest, pieces: pieceOrder.map((x) => rows.get(x)!).filter(Boolean) };
  const journal = await db.journal.get(id);
  if (journal && journal.at > rec.updatedAt) return { pattern: journal.pattern, intact: true, recovered: true };
  return { pattern: p, intact: (await checksum(p)) === rec.checksum, recovered: false };
}

export const journal = (p: Pattern) => db.journal.put({ projectId: p.id, at: p.updatedAt, pattern: p });

export async function trashProject(id: string): Promise<void> {
  await db.transaction('rw', db.projects, db.pieces, db.trash, db.journal, async () => {
    const record = await db.projects.get(id);
    if (!record) return;
    const pieces = await db.pieces.where('projectId').equals(id).toArray();
    await db.trash.put({ id, expires: new Date(Date.now() + TRASH_DAYS * 864e5).toISOString(), record, pieces });
    await db.projects.delete(id);
    await db.pieces.where('projectId').equals(id).delete();
    await db.journal.delete(id);
  });
  for (const k of written.keys()) if (k.startsWith(id)) written.delete(k);
}
export async function restoreProject(id: string): Promise<void> {
  await db.transaction('rw', db.projects, db.pieces, db.trash, async () => {
    const t = await db.trash.get(id);
    if (!t) return;
    await db.projects.put(t.record);
    await db.pieces.bulkPut(t.pieces);
    await db.trash.delete(id);
  });
}
export async function purge(id: string): Promise<void> {
  await db.transaction('rw', db.trash, db.media, db.snapshots, db.progress, async () => {
    await db.trash.delete(id);
    await db.media.where('projectId').equals(id).delete();
    await db.snapshots.where('projectId').equals(id).delete();
    await db.progress.where('projectId').equals(id).delete();
  });
}
export async function purgeExpired(): Promise<void> {
  const old = await db.trash.where('expires').below(nowIso()).primaryKeys();
  for (const id of old) await purge(id);
}

export async function snapshot(p: Pattern, name = ''): Promise<void> {
  await db.snapshots.put({ id: newId(), projectId: p.id, date: nowIso(), name, pattern: deepClone(p) });
  const auto = (await db.snapshots.where('projectId').equals(p.id).sortBy('date')).filter((s) => !s.name);
  for (const s of auto.slice(0, Math.max(0, auto.length - AUTO_SNAPSHOTS))) await db.snapshots.delete(s.id);
}

export async function mediaOf(p: Pattern): Promise<MediaBytes> {
  const out: MediaBytes = {};
  for (const m of p.media) {
    const rec = await db.media.get(m.id);
    if (rec) out[m.id] = rec.bytes;
  }
  return out;
}

/** 8.10.14: una sola transacción; identificadores nuevos si hay conflicto. */
export async function commitImport(pattern: Pattern, media: MediaBytes, extra: Partial<ProjectRecord> = {}): Promise<Pattern> {
  let p = pattern;
  if ((await db.projects.get(p.id)) || (await db.trash.get(p.id))) {
    p = duplicatePattern(pattern, pattern.title);
    p.updatedAt = pattern.updatedAt;
  }
  const map: Record<string, string> = {};
  for (const m of p.media) if (await db.media.get(m.id)) map[m.id] = newId();
  const bytes = new Map(p.media.map((m) => [map[m.id] ?? m.id, media[m.id]!]));
  for (const [from, to] of Object.entries(map)) {
    for (const m of p.media) if (m.id === from) m.id = to;
    for (const s of p.steps) if (s.mediaRef === from) s.mediaRef = to;
    for (const b of p.pdfDesign?.blocks ?? []) if (b.mediaRef === from) b.mediaRef = to;
  }
  const sum = await checksum(p);
  await db.transaction('rw', db.projects, db.pieces, db.media, async () => {
    await db.projects.put(toRecord(p, extra, sum));
    await db.pieces.bulkPut(p.pieces.map((piece) => ({ projectId: p.id, id: piece.id, piece })));
    await db.media.bulkPut(p.media.map((m) => ({ id: m.id, projectId: p.id, hash: m.sha256, bytes: bytes.get(m.id)! })));
  });
  return p;
}

/** 9.6: borrar todos mis datos. */
export async function eraseAll(): Promise<void> {
  db.close();
  await db.delete();
  localStorage.clear();
  if ('caches' in globalThis) for (const k of await caches.keys()) await caches.delete(k);
}

export interface VersionDiff {
  pieces: { name: string; before: number; after: number; changed: boolean }[];
}
export function compareVersions(a: Pattern, b: Pattern): VersionDiff {
  const defs = stitchMap([...a.customStitches, ...b.customStitches]);
  const ids = [...new Set([...a.pieces, ...b.pieces].map((x) => x.id))];
  return {
    pieces: ids.map((id) => {
      const x = a.pieces.find((q) => q.id === id);
      const y = b.pieces.find((q) => q.id === id);
      return {
        name: (y ?? x)!.name,
        before: x ? pieceTotals(x, defs).stitches : 0,
        after: y ? pieceTotals(y, defs).stitches : 0,
        changed: JSON.stringify(x?.rounds) !== JSON.stringify(y?.rounds),
      };
    }),
  };
}

/** Guarda una foto ya saneada en el proyecto y devuelve su ficha (6.9). */
export async function storeMedia(projectId: string, bytes: Uint8Array, info: { format: 'webp' | 'jpeg' | 'png'; width: number; height: number }, alt: string): Promise<import('../core/types.ts').MediaMeta> {
  const digest = hex(await sha256(bytes));
  const id = newId();
  await db.media.put({ id, projectId, hash: digest, bytes });
  return { id, type: 'image', format: info.format, width: info.width, height: info.height, bytes: bytes.length, alt, sha256: digest };
}
export async function mediaBytes(id: string): Promise<Uint8Array | undefined> {
  return (await db.media.get(id))?.bytes;
}
