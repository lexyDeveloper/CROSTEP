/** 8.10 y 8.11: exportar e importar proyectos, plantillas, bibliotecas e identidades. */
import * as v from 'valibot';
import { LIMITS } from '../core/limits.ts';
import { newId } from '../core/ids.ts';
import type { StitchDef } from '../core/catalog.ts';
import type { AuthorProfile, Pattern, PdfDesign, Yarn } from '../core/types.ts';
import * as C from '../crypto/suite.ts';
import { decodeCbor, encodeCbor } from './cbor.ts';
import { readContainer, writeContainer, type Entry, type FileType, type WriteOptions } from './container.ts';
import { fail } from './errors.ts';
import { sanitizeImage } from './media.ts';
import { AuthorSchema, checkSemantics, parsePatternData, parseWith, PdfDesignSchema, StitchDefSchema, YarnSchema } from './schema.ts';
import { fromWire, toWire } from './wire.ts';
import { deepClone } from '../core/clone.ts';

export type MediaBytes = Record<string, Uint8Array>;
export interface SecretIdentity {
  profile: AuthorProfile;
  secretKey: Uint8Array;
}

export interface ExportOptions {
  password?: string;
  secretKey?: Uint8Array;
  buyer?: string;
  showMeta?: boolean;
  thumbnail?: Uint8Array;
  rotation?: C.Rotation;
  kdf?: WriteOptions['kdf'];
  onProgress?: (f: number) => void;
}

/** Sanea imágenes y recalcula sus metadatos (8.11.2). */
export async function prepareMedia(p: Pattern, media: MediaBytes): Promise<{ pattern: Pattern; media: MediaBytes }> {
  const pattern = deepClone(p);
  const out: MediaBytes = {};
  for (const m of pattern.media) {
    const bytes = media[m.id];
    if (!bytes) return fail('media', 'missing');
    const { info, clean } = sanitizeImage(bytes);
    out[m.id] = clean;
    Object.assign(m, { format: info.format, width: info.width, height: info.height, bytes: clean.length });
    m.sha256 = Array.from(await C.sha256(clean), (x) => x.toString(16).padStart(2, '0')).join('');
  }
  return { pattern, media: out };
}

export async function exportProject(project: Pattern, media: MediaBytes, o: ExportOptions = {}): Promise<Uint8Array> {
  const prepared = await prepareMedia(project, media);
  const pattern = prepared.pattern;
  if (o.secretKey) pattern.author.publicKey = C.toBase64Url(C.publicKeyOf(o.secretKey));
  checkSemantics(pattern);
  // Mismo validador que al leer: nunca se escribe un archivo que no se pueda reabrir.
  parsePatternData(deepClone(pattern));
  const entries: Entry[] = [{ type: 'pattern', format: 'cbor', data: encodeCbor(toWire(pattern)) }];
  for (const m of pattern.media) entries.push({ type: 'media', format: `${m.format}:${m.id}`, data: prepared.media[m.id]! });
  if (o.thumbnail) entries.push({ type: 'thumbnail', format: 'webp', data: sanitizeImage(o.thumbnail).clean });
  if (o.rotation) entries.push({ type: 'signatureInfo', format: 'cbor', data: encodeCbor(o.rotation) });
  const meta = o.password === undefined || o.showMeta
    ? {
        title: pattern.title,
        author: pattern.author.displayName,
        fingerprint: o.secretKey ? await C.fingerprint(C.publicKeyOf(o.secretKey)) : '',
        pieces: pattern.pieces.length,
      }
    : undefined;
  const file = await writeContainer({
    type: 'project', entries, password: o.password, secretKey: o.secretKey, meta, buyer: o.buyer,
    kdf: o.kdf, onProgress: o.onProgress,
  });
  // 8.11.6: releer y verificar por completo antes de entregar.
  const back = await importProject(file, o.password);
  if (back.pattern.id !== pattern.id || (o.secretKey && !back.signature?.valid)) fail('tampered', 'verify');
  return file;
}

export interface ImportedProject {
  pattern: Pattern;
  media: MediaBytes;
  thumbnail?: Uint8Array;
  signature: { valid: boolean; publicKey: string; fingerprint: string } | null;
  rotation?: C.Rotation;
  sealed: boolean;
  buyer: string;
  dropped: string[];
}

async function open(file: Uint8Array, type: FileType, password?: string) {
  const o = await readContainer(file, password);
  if (o.header.type !== type) fail('header', 'type');
  const signature = o.signature
    ? {
        valid: o.signature.valid,
        publicKey: C.toBase64Url(o.signature.publicKey),
        fingerprint: await C.fingerprint(o.signature.publicKey),
      }
    : null;
  return { ...o, signature };
}

export async function importProject(file: Uint8Array, password?: string): Promise<ImportedProject> {
  const o = await open(file, 'project', password);
  const patterns = o.entries.filter((e) => e.type === 'pattern');
  if (patterns.length !== 1) fail('manifest');
  const dropped: string[] = [];
  const pattern = parsePatternData(fromWire(decodeCbor(patterns[0]!.data)), dropped);
  const media: MediaBytes = {};
  const items = o.entries.filter((e) => e.type === 'media');
  if (items.length > LIMITS.media || items.length !== pattern.media.length) fail('manifest', 'media');
  let total = 0;
  for (const e of items) {
    const id = e.format.split(':')[1] ?? '';
    const meta = pattern.media.find((m) => m.id === id);
    if (!meta || media[id]) return fail('manifest', 'media');
    const { info, clean } = sanitizeImage(e.data);
    total += clean.length;
    if (info.format !== meta.format || info.width !== meta.width || info.height !== meta.height) fail('media', 'mismatch');
    media[id] = clean;
  }
  if (total > LIMITS.mediaTotalBytes) fail('limit', 'mediaTotalBytes');
  const thumb = o.entries.find((e) => e.type === 'thumbnail');
  const thumbnail = thumb ? sanitizeImage(thumb.data) : undefined;
  if (thumbnail && Math.max(thumbnail.info.width, thumbnail.info.height) > 256) fail('media', 'thumbnail');
  let rotation: C.Rotation | undefined;
  const info = o.entries.find((e) => e.type === 'signatureInfo');
  if (info) {
    const bytes = v.instance(Uint8Array);
    const r = parseWith(v.object({ oldKey: bytes, newKey: bytes, date: v.string(), signature: bytes }), decodeCbor(info.data));
    if (C.verifyRotation(r)) rotation = r;
  }
  // La clave anunciada en el perfil debe ser la que firmó.
  if (o.signature && pattern.author.publicKey !== o.signature.publicKey) o.signature.valid = false;
  return {
    pattern, media, thumbnail: thumbnail?.clean, signature: o.signature, rotation,
    sealed: o.sealed, buyer: String(o.header.buyer ?? '').slice(0, 40), dropped,
  };
}

/* ---------- Plantillas, bibliotecas e identidad (8.2) ---------- */

export const exportTemplate = (t: { name: string; design?: PdfDesign; pattern?: Pattern }): Promise<Uint8Array> =>
  writeContainer({
    type: 'template',
    meta: { title: t.name },
    entries: [
      ...(t.design ? [{ type: 'design' as const, format: 'cbor', data: encodeCbor({ name: t.name, design: t.design }) }] : []),
      ...(t.pattern ? [{ type: 'pattern' as const, format: 'cbor', data: encodeCbor(toWire({ ...t.pattern, media: [], steps: [] })) }] : []),
    ],
  });

export async function importTemplate(file: Uint8Array) {
  const o = await open(file, 'template');
  const design = o.entries.find((e) => e.type === 'design');
  const pattern = o.entries.find((e) => e.type === 'pattern');
  if (!design && !pattern) return fail('manifest');
  const d = design ? parseWith(v.object({ name: v.pipe(v.string(), v.maxLength(120)), design: PdfDesignSchema }), decodeCbor(design.data)) : undefined;
  if (d) d.design.blocks = d.design.blocks.map((b) => ({ ...b, mediaRef: undefined }));
  return {
    name: d?.name ?? o.header.meta?.title?.slice(0, 120) ?? '',
    design: d?.design as PdfDesign | undefined,
    pattern: pattern ? parsePatternData(fromWire(decodeCbor(pattern.data))) : undefined,
  };
}

const Library = v.object({
  yarns: v.pipe(v.array(YarnSchema), v.maxLength(1000)),
  stitches: v.pipe(v.array(StitchDefSchema), v.maxLength(LIMITS.customStitches)),
});
export const exportLibrary = (yarns: Yarn[], stitches: StitchDef[], secretKey?: Uint8Array): Promise<Uint8Array> =>
  writeContainer({ type: 'library', secretKey, entries: [{ type: 'library', format: 'cbor', data: encodeCbor({ yarns, stitches }) }] });
export async function importLibrary(file: Uint8Array): Promise<{ yarns: Yarn[]; stitches: StitchDef[] }> {
  const o = await open(file, 'library');
  if (o.signature && !o.signature.valid) fail('signature');
  const e = o.entries.find((x) => x.type === 'library') ?? fail('manifest');
  return parseWith(Library, decodeCbor(e.data)) as { yarns: Yarn[]; stitches: StitchDef[] };
}

/** 8.7.4: respaldo de identidad. Con clave privada siempre va sellado. */
export const exportIdentity = (id: { profile: AuthorProfile; secretKey?: Uint8Array }, password?: string, kdf?: WriteOptions['kdf']): Promise<Uint8Array> => {
  if (id.secretKey && !password) return Promise.reject(new Error('passwordRequired'));
  return writeContainer({
    type: 'identity', password, kdf, secretKey: id.secretKey,
    entries: [{ type: 'identity', format: 'cbor', data: encodeCbor({ profile: id.profile, secretKey: id.secretKey }) }],
  });
};
export async function importIdentity(file: Uint8Array, password?: string): Promise<{ profile: AuthorProfile; secretKey?: Uint8Array; fingerprint: string }> {
  const o = await open(file, 'identity', password);
  if (o.signature && !o.signature.valid) fail('signature');
  const e = o.entries.find((x) => x.type === 'identity') ?? fail('manifest');
  const data = parseWith(v.object({ profile: AuthorSchema, secretKey: v.optional(v.instance(Uint8Array)) }), decodeCbor(e.data));
  if (data.secretKey && (!o.sealed || data.secretKey.length !== 32)) fail('schema', 'key');
  if (data.secretKey && C.toBase64Url(C.publicKeyOf(data.secretKey)) !== data.profile.publicKey) fail('signature');
  const pk = data.profile.publicKey ? C.fromBase64Url(data.profile.publicKey) : null;
  return { profile: data.profile, secretKey: data.secretKey, fingerprint: pk ? await C.fingerprint(pk) : '' };
}

/* ---------- Confianza en autores (8.7.5) ---------- */
export interface KnownAuthor {
  id: string;
  name: string;
  publicKey: string;
  fingerprint: string;
  trust: 'trusted' | 'seen' | 'blocked';
}
export type TrustStatus = 'unsigned' | 'invalid' | 'trusted' | 'known' | 'unknown' | 'changed' | 'rotated' | 'blocked';

export function classifyAuthor(
  sig: ImportedProject['signature'], name: string, known: readonly KnownAuthor[], rotation?: C.Rotation,
): TrustStatus {
  if (!sig) return 'unsigned';
  if (!sig.valid) return 'invalid';
  const same = known.find((k) => k.publicKey === sig.publicKey);
  if (same) return same.trust === 'blocked' ? 'blocked' : same.trust === 'trusted' ? 'trusted' : 'known';
  if (rotation && C.toBase64Url(rotation.newKey) === sig.publicKey && known.some((k) => k.publicKey === C.toBase64Url(rotation.oldKey) && k.trust !== 'blocked'))
    return 'rotated';
  const fold = (s: string) => s.trim().toLowerCase().normalize('NFKC');
  return known.some((k) => fold(k.name) === fold(name)) ? 'changed' : 'unknown';
}

export const knownFrom = (name: string, sig: { publicKey: string; fingerprint: string }, trust: KnownAuthor['trust']): KnownAuthor => ({
  id: newId(), name, publicKey: sig.publicKey, fingerprint: sig.fingerprint, trust,
});
