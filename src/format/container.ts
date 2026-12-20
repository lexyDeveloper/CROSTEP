/** 8.4–8.11: contenedor binario .crostep (escritura y lectura por etapas). */
import { Deflate, Inflate } from 'fflate';
import { LIMITS } from '../core/limits.ts';
import * as C from '../crypto/suite.ts';
import { decodeCbor, encodeCbor } from './cbor.ts';
import { fail, FormatError } from './errors.ts';

export const MAGIC = new Uint8Array([0x89, 0x43, 0x52, 0x53, 0x0d, 0x0a, 0x1a, 0x0a]);
export const VERSION = [1, 0] as const;
const FLAG = { encrypted: 1, signed: 2, compressed: 4 } as const;
const KNOWN_FLAGS = 7;
const FINAL_BIT = 0x80000000;
const MAX_HEADER = 4096;
const MIN_CHUNK = 64 * 1024;
const MAX_CHUNK = 1024 * 1024;
const KNOWN_CRITICAL: readonly string[] = [];

export const FILE_TYPES = ['project', 'template', 'library', 'identity'] as const;
export type FileType = (typeof FILE_TYPES)[number];
export const EXTENSIONS: Record<FileType, string> = { project: '.crostep', template: '.crostpl', library: '.crostlib', identity: '.crostid' };
export const MIME: Record<FileType, string> = {
  project: 'application/vnd.crostep',
  template: 'application/vnd.crostep.template',
  library: 'application/vnd.crostep.library',
  identity: 'application/vnd.crostep.identity',
};
export const ENTRY_TYPES = ['pattern', 'media', 'thumbnail', 'pdfAssets', 'signatureInfo', 'library', 'identity', 'design'] as const;
export type EntryType = (typeof ENTRY_TYPES)[number];

export interface Entry {
  type: EntryType;
  format: string;
  data: Uint8Array;
}
export interface PublicMeta {
  title?: string;
  author?: string;
  fingerprint?: string;
  pieces?: number;
  size?: number;
}
export interface Header {
  type: FileType;
  suite: number;
  chunkSize: number;
  compression: 'none' | 'deflate';
  created: string;
  kdf?: { memoryKiB: number; iterations: number; parallelism: number; salt: Uint8Array };
  noncePrefix?: Uint8Array;
  meta?: PublicMeta;
  buyer?: string;
  critical: string[];
}

export interface WriteOptions {
  type: FileType;
  entries: Entry[];
  password?: string;
  secretKey?: Uint8Array;
  meta?: PublicMeta;
  buyer?: string;
  chunkSize?: number;
  kdf?: { memoryKiB: number; iterations: number; parallelism: number };
  compress?: boolean;
  onProgress?: (fraction: number) => void;
}

const u32 = (n: number): Uint8Array => {
  const b = new Uint8Array(4);
  new DataView(b.buffer).setUint32(0, n >>> 0);
  return b;
};
const u16 = (n: number): Uint8Array => new Uint8Array([(n >> 8) & 255, n & 255]);
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');

function deflate(data: Uint8Array): Uint8Array {
  const parts: Uint8Array[] = [];
  const d = new Deflate({ level: 6 }, (chunk) => parts.push(chunk));
  d.push(data, true);
  return C.concat(parts);
}

/** Descompresión en flujo con tope absoluto y de relación (bombas). */
export function inflateCapped(data: Uint8Array, maxBytes = LIMITS.inflatedBytes, maxRatio = LIMITS.inflateRatio): Uint8Array {
  const cap = Math.min(maxBytes, Math.max(64 * 1024, data.length * maxRatio));
  const parts: Uint8Array[] = [];
  let total = 0;
  let done = false;
  const inf = new Inflate((chunk, final) => {
    total += chunk.length;
    if (total > cap) fail('bomb');
    parts.push(chunk);
    done ||= final;
  });
  try {
    const STEP = 8 * 1024;
    for (let at = 0; at < data.length; at += STEP) inf.push(data.subarray(at, at + STEP), at + STEP >= data.length);
  } catch (e) {
    if (e instanceof FormatError) throw e;
    fail('tampered', 'deflate');
  }
  if (!done) fail('truncated');
  return C.concat(parts);
}

/**
 * ADR01: además del encabezado y el manifiesto (8.5), en modo abierto se firman los bytes de los
 * bloques: DEFLATE tiene bits sin efecto y sin esto un bit alterado podía pasar inadvertido (16.2.3).
 * En modo sellado esa integridad la da la etiqueta GCM de cada bloque.
 */
const signDigest = async (prefix: Uint8Array, manifest: Uint8Array, blocks = new Uint8Array()) =>
  C.sha256(new TextEncoder().encode('crostep/v1/file'), prefix, await C.sha256(manifest), await C.sha256(blocks));

export async function writeContainer(o: WriteOptions): Promise<Uint8Array> {
  const manifest: { id: number; type: string; size: number; sha256: Uint8Array; format: string }[] = [];
  for (const [i, e] of o.entries.entries())
    manifest.push({ id: i, type: e.type, size: e.data.length, sha256: await C.sha256(e.data), format: e.format });
  const manifestBytes = encodeCbor({ entries: manifest });

  const sealed = o.password !== undefined;
  const chunkSize = Math.min(MAX_CHUNK, Math.max(MIN_CHUNK, o.chunkSize ?? 256 * 1024));
  const signed = o.secretKey !== undefined;
  const publicKey = o.secretKey ? C.publicKeyOf(o.secretKey) : undefined;

  const body = { m: manifestBytes, e: o.entries.map((e) => e.data) };
  let plain = encodeCbor(body);
  let compressed = false;
  if (o.compress !== false) {
    const z = deflate(plain);
    // Solo se usa si ahorra y no superaría la relación que el lector acepta.
    if (z.length < plain.length && plain.length < z.length * (LIMITS.inflateRatio - 5)) {
      compressed = true;
      plain = z;
    }
  }

  const header: Header = {
    type: o.type,
    suite: C.SUITE_ID,
    chunkSize,
    compression: compressed ? 'deflate' : 'none',
    created: new Date().toISOString(),
    critical: [],
    meta: o.meta,
    buyer: o.buyer,
  };
  let key: CryptoKey | undefined;
  if (sealed) {
    const kdf = { ...(o.kdf ?? C.KDF_DEFAULT), salt: C.randomBytes(16) };
    header.kdf = kdf;
    header.noncePrefix = C.randomBytes(4);
    key = await C.deriveCipherKey(o.password!, kdf);
  }
  const headerBytes = encodeCbor(header);
  if (headerBytes.length > MAX_HEADER) fail('limit', 'header');
  const flags = (sealed ? FLAG.encrypted : 0) | (signed ? FLAG.signed : 0) | (compressed ? FLAG.compressed : 0);
  const prefix = C.concat([MAGIC, new Uint8Array(VERSION), u16(flags), u32(headerBytes.length), headerBytes]);
  const headerHash = await C.sha256(prefix);

  const signature = async (blocks?: Uint8Array) =>
    C.concat([C.sign(await signDigest(prefix, manifestBytes, blocks && new Uint8Array(blocks)), o.secretKey!), publicKey!]);
  // En modo sellado la firma viaja dentro del contenido cifrado.
  if (o.secretKey && sealed) plain = C.concat([await signature(), plain]);

  const parts: Uint8Array[] = [prefix];
  const count = Math.max(1, Math.ceil(plain.length / chunkSize));
  for (let i = 0; i < count; i++) {
    const final = i === count - 1;
    let chunk = plain.subarray(i * chunkSize, (i + 1) * chunkSize);
    if (key) chunk = await C.seal(key, header.noncePrefix!, headerHash, i, final, chunk);
    parts.push(u32(chunk.length | (final ? FINAL_BIT : 0)), chunk);
    o.onProgress?.((i + 1) / count);
  }
  if (o.secretKey && !sealed) parts.push(await signature(C.concat(parts.slice(1))));
  const length = parts.reduce((n, p) => n + p.length, 0) + 8;
  const footer = new Uint8Array(8);
  new DataView(footer.buffer).setBigUint64(0, BigInt(length));
  parts.push(footer);
  const out = C.concat(parts);
  if (out.length > LIMITS.fileBytes) fail('tooLarge');
  return out;
}

export interface Peek {
  header: Header;
  sealed: boolean;
  signed: boolean;
}

function readHeader(file: Uint8Array) {
  if (!file.length) fail('empty');
  if (file.length > LIMITS.fileBytes) fail('tooLarge');
  if (file.length < MAGIC.length + 8 + 8 || !MAGIC.every((b, i) => file[i] === b)) fail('notCrostep');
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  const major = file[8]!;
  const minor = file[9]!;
  if (major !== VERSION[0]) fail('version');
  const flags = view.getUint16(10);
  if (flags & ~KNOWN_FLAGS) fail('flags');
  const hlen = view.getUint32(12);
  if (hlen > MAX_HEADER || 16 + hlen + 8 > file.length) fail('header');
  if (view.getBigUint64(file.length - 8) !== BigInt(file.length)) fail('truncated');
  const h = decodeCbor(file.subarray(16, 16 + hlen)) as Record<string, unknown>;
  if (typeof h !== 'object' || !h) fail('header');
  if (!FILE_TYPES.includes(h['type'] as FileType)) fail('header', 'type');
  if (h['suite'] !== C.SUITE_ID) fail('suite');
  const critical = h['critical'];
  if (!Array.isArray(critical) || critical.some((x) => !KNOWN_CRITICAL.includes(x as string))) fail('extension');
  const chunkSize = h['chunkSize'] as number;
  if (!Number.isInteger(chunkSize) || chunkSize < MIN_CHUNK || chunkSize > MAX_CHUNK) fail('header', 'chunk');
  if (h['compression'] !== (flags & FLAG.compressed ? 'deflate' : 'none')) fail('header', 'compression');
  const sealed = !!(flags & FLAG.encrypted);
  if (sealed) {
    const k = h['kdf'] as Header['kdf'];
    if (!k || !(k.salt instanceof Uint8Array) || k.salt.length !== 16 || !C.kdfInRange(k)) fail('kdfRange');
    const n = h['noncePrefix'];
    if (!(n instanceof Uint8Array) || n.length !== 4) fail('header', 'nonce');
  }
  return { header: h as unknown as Header, hlen, sealed, signed: !!(flags & FLAG.signed), minor };
}

export function peek(file: Uint8Array): Peek {
  const { header, sealed, signed } = readHeader(file);
  return { header, sealed, signed };
}

export interface Signature {
  valid: boolean;
  publicKey: Uint8Array;
}
export interface Opened {
  header: Header;
  sealed: boolean;
  entries: Entry[];
  signature: Signature | null;
}

export async function readContainer(file: Uint8Array, password?: string, onProgress?: (f: number) => void): Promise<Opened> {
  const { header, hlen, sealed, signed } = readHeader(file);
  const prefix = file.subarray(0, 16 + hlen);
  const headerHash = await C.sha256(prefix);
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  let key: CryptoKey | undefined;
  if (sealed) {
    if (password === undefined || password === '') fail('passwordRequired');
    if (password!.length > 512) fail('password');
    key = await C.deriveCipherKey(password!, header.kdf!);
  }

  const end = file.length - 8 - (signed && !sealed ? 96 : 0);
  const parts: Uint8Array[] = [];
  let at = prefix.length;
  let total = 0;
  let final = false;
  for (let i = 0; !final; i++) {
    if (at + 4 > end) fail('truncated');
    const raw = view.getUint32(at);
    final = raw >= FINAL_BIT;
    const len = raw % FINAL_BIT;
    at += 4;
    if (len > header.chunkSize + (sealed ? 16 : 0) || at + len > end) fail('truncated');
    let chunk: Uint8Array = file.subarray(at, at + len);
    at += len;
    if (key) {
      try {
        chunk = await C.open(key, header.noncePrefix!, headerHash, i, final, chunk);
      } catch {
        // La primera etiqueta inválida es indistinguible de una contraseña errónea.
        fail(i === 0 ? 'password' : 'tampered');
      }
    }
    total += chunk.length;
    if (total > LIMITS.inflatedBytes) fail('bomb');
    parts.push(chunk);
    onProgress?.(at / end);
  }
  if (at !== end) fail('tampered', 'trailing');
  let plain: Uint8Array = C.concat(parts);

  let block: Uint8Array | undefined;
  if (signed) {
    if (sealed) {
      if (plain.length < 96) fail('truncated');
      block = plain.subarray(0, 96);
      plain = plain.subarray(96);
    } else block = file.subarray(end, end + 96);
  }
  if (header.compression === 'deflate') plain = inflateCapped(plain);

  const body = decodeCbor(plain) as { m?: unknown; e?: unknown };
  if (!(body?.m instanceof Uint8Array) || !Array.isArray(body.e)) fail('manifest');
  const manifestBytes = body.m as Uint8Array;
  const datas = body.e as unknown[];
  const manifest = decodeCbor(manifestBytes) as { entries?: unknown };
  if (!Array.isArray(manifest?.entries) || manifest.entries.length !== datas.length || datas.length > 80) fail('manifest');
  const entries: Entry[] = [];
  for (const [i, m] of (manifest.entries as Record<string, unknown>[]).entries()) {
    const data = datas[i];
    if (!(data instanceof Uint8Array) || m?.['id'] !== i || m['size'] !== data.length) fail('manifest');
    const hash = m['sha256'];
    if (!(hash instanceof Uint8Array) || hex(hash) !== hex(await C.sha256(data as Uint8Array))) fail('manifest', 'hash');
    // Las entradas de tipos que no están en la lista cerrada se descartan por completo.
    if (ENTRY_TYPES.includes(m['type'] as EntryType))
      entries.push({ type: m['type'] as EntryType, format: String(m['format']).slice(0, 48), data: data as Uint8Array });
  }
  let signature: Signature | null = null;
  if (block) {
    const publicKey = block.slice(64, 96);
    const blocks = sealed ? undefined : new Uint8Array(file.subarray(prefix.length, end));
    signature = { valid: C.verify(block.slice(0, 64), await signDigest(prefix, manifestBytes, blocks), publicKey), publicKey };
  }
  return { header, sealed, entries, signature };
}
