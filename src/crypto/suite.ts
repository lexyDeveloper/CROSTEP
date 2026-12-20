/** 8.6: suite criptográfica 1. Solo bibliotecas auditadas; aquí no hay algoritmos propios. */
import { ed25519 } from '@noble/curves/ed25519.js';
import { argon2id } from 'hash-wasm';

export const SUITE_ID = 1;
export interface KdfParams {
  memoryKiB: number;
  iterations: number;
  parallelism: number;
  salt: Uint8Array;
}
export const KDF_DEFAULT = { memoryKiB: 64 * 1024, iterations: 3, parallelism: 1 } as const;
export const KDF_RANGE = { memoryKiB: [19 * 1024, 256 * 1024], iterations: [1, 10], parallelism: [1, 4] } as const;

type Buf = Uint8Array<ArrayBuffer>;
const buf = (b: Uint8Array): Buf => (b.buffer instanceof ArrayBuffer ? (b as Buf) : new Uint8Array(b));

export const randomBytes = (n: number): Buf => crypto.getRandomValues(new Uint8Array(n));

export async function sha256(...parts: Uint8Array[]): Promise<Buf> {
  const all = concat(parts);
  return new Uint8Array(await crypto.subtle.digest('SHA-256', all));
}

export function concat(parts: readonly Uint8Array[]): Buf {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}

export function kdfInRange(p: { memoryKiB: number; iterations: number; parallelism: number }): boolean {
  return (['memoryKiB', 'iterations', 'parallelism'] as const).every(
    (k) => Number.isInteger(p[k]) && p[k] >= KDF_RANGE[k][0] && p[k] <= KDF_RANGE[k][1],
  );
}

/** Argon2id (RFC 9106) → HKDF-SHA-256 (RFC 5869) → clave AES-256-GCM no extraíble. */
export async function deriveCipherKey(password: string, p: KdfParams): Promise<CryptoKey> {
  if (!kdfInRange(p) || p.salt.length !== 16) throw new RangeError('kdf');
  const master = await argon2id({
    password: password.normalize('NFC'),
    salt: p.salt,
    memorySize: p.memoryKiB,
    iterations: p.iterations,
    parallelism: p.parallelism,
    hashLength: 32,
    outputType: 'binary',
  });
  const hk = await crypto.subtle.importKey('raw', buf(master), 'HKDF', false, ['deriveKey']);
  master.fill(0);
  return crypto.subtle.deriveKey(
    { name: 'HKDF', hash: 'SHA-256', salt: buf(p.salt), info: new TextEncoder().encode('crostep/v1/cipher') },
    hk,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt'],
  );
}

function params(prefix: Uint8Array, headerHash: Uint8Array, index: number, final: boolean): AesGcmParams {
  const iv = new Uint8Array(12);
  iv.set(prefix, 0);
  new DataView(iv.buffer).setBigUint64(4, BigInt(index));
  const aad = new Uint8Array(headerHash.length + 5);
  aad.set(headerHash, 0);
  new DataView(aad.buffer).setUint32(headerHash.length, index);
  aad[headerHash.length + 4] = final ? 1 : 0;
  return { name: 'AES-GCM', iv, additionalData: aad, tagLength: 128 };
}

export async function seal(key: CryptoKey, prefix: Uint8Array, headerHash: Uint8Array, index: number, final: boolean, plain: Uint8Array): Promise<Buf> {
  return new Uint8Array(await crypto.subtle.encrypt(params(prefix, headerHash, index, final), key, buf(plain)));
}
export async function open(key: CryptoKey, prefix: Uint8Array, headerHash: Uint8Array, index: number, final: boolean, data: Uint8Array): Promise<Buf> {
  return new Uint8Array(await crypto.subtle.decrypt(params(prefix, headerHash, index, final), key, buf(data)));
}

/* Ed25519 (RFC 8032) */
export const newSecretKey = (): Uint8Array => ed25519.utils.randomSecretKey();
export const publicKeyOf = (secret: Uint8Array): Uint8Array => ed25519.getPublicKey(secret);
export const sign = (message: Uint8Array, secret: Uint8Array): Uint8Array => ed25519.sign(message, secret);
export function verify(signature: Uint8Array, message: Uint8Array, publicKey: Uint8Array): boolean {
  try {
    return ed25519.verify(signature, message, publicKey, { zip215: false });
  } catch {
    return false;
  }
}

/** Huella: SHA-256 de la clave pública en 8 grupos de 4 caracteres. */
export async function fingerprint(publicKey: Uint8Array): Promise<string> {
  const h = await sha256(publicKey);
  const hex = Array.from(h.slice(0, 16), (x) => x.toString(16).padStart(2, '0')).join('');
  return hex.match(/.{4}/g)!.join(' ').toUpperCase();
}

export const toBase64Url = (b: Uint8Array): string =>
  btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export function fromBase64Url(s: string): Uint8Array {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(bin, (c) => c.charCodeAt(0));
}

/** Rotación de clave (8.7.6): la clave anterior avala a la nueva. */
export interface Rotation {
  oldKey: Uint8Array;
  newKey: Uint8Array;
  date: string;
  signature: Uint8Array;
}
const rotationMessage = (o: Uint8Array, n: Uint8Array, date: string) =>
  concat([new TextEncoder().encode('crostep/v1/rotation'), o, n, new TextEncoder().encode(date)]);
export function rotate(oldSecret: Uint8Array, newKey: Uint8Array, date: string): Rotation {
  const oldKey = publicKeyOf(oldSecret);
  return { oldKey, newKey, date, signature: sign(rotationMessage(oldKey, newKey, date), oldSecret) };
}
export const verifyRotation = (r: Rotation): boolean =>
  verify(r.signature, rotationMessage(r.oldKey, r.newKey, r.date), r.oldKey);
