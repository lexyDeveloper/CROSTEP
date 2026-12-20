/** CBOR determinista (RFC 8949) y estricto: sin etiquetas, duplicados, indefinidos ni claves peligrosas. */
import { decode, encode, rfc8949EncodeOptions } from 'cborg';
import { LIMITS } from '../core/limits.ts';
import { fail } from './errors.ts';

export const encodeCbor = (value: unknown): Uint8Array =>
  encode(value, { ...rfc8949EncodeOptions, ignoreUndefinedProperties: true });

const MAX_ITEMS = 2_000_000;

/** Recorrido iterativo previo: acota profundidad, longitudes declaradas y número de elementos. */
export function scanCbor(b: Uint8Array): void {
  let at = 0;
  let items = 0;
  const pending: number[] = [1];
  while (pending.length) {
    if (at >= b.length) fail('header');
    if (++items > MAX_ITEMS) fail('limit', 'items');
    const first = b[at++]!;
    const major = first >> 5;
    const info = first & 31;
    let n = info;
    if (info >= 24) {
      if (info > 27) fail('header'); // indefinidos y reservados
      const size = 1 << (info - 24);
      if (at + size > b.length) fail('header');
      n = 0;
      for (let i = 0; i < size; i++) n = n * 256 + b[at++]!;
    }
    pending[pending.length - 1]!--;
    if (major === 2 || major === 3) {
      if (n > b.length - at) fail('header');
      at += n;
    } else if (major === 4 || major === 5) {
      const children = major === 5 ? n * 2 : n;
      if (children > b.length - at) fail('header');
      if (children) {
        if (pending.length > LIMITS.cborDepth) fail('limit', 'depth');
        pending.push(children);
      }
    } else if (major === 6) fail('header', 'tag');
    while (pending.length && pending[pending.length - 1] === 0) pending.pop();
  }
  if (at !== b.length) fail('header', 'trailing');
}

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/** Convierte los mapas en objetos sin prototipo y rechaza claves de contaminación. */
function plain(v: unknown): unknown {
  if (v instanceof Map) {
    const o = Object.create(null) as Record<string, unknown>;
    for (const [k, val] of v) {
      if (typeof k !== 'string') fail('header', 'key');
      if (FORBIDDEN_KEYS.has(k as string)) fail('forbiddenKey');
      o[k as string] = plain(val);
    }
    return o;
  }
  return Array.isArray(v) ? v.map(plain) : v;
}

export function decodeCbor(b: Uint8Array): unknown {
  scanCbor(b);
  let raw: unknown;
  try {
    raw = decode(b, {
      useMaps: true,
      strict: true,
      rejectDuplicateMapKeys: true,
      allowIndefinite: false,
      allowUndefined: false,
      allowNaN: false,
      allowInfinity: false,
      allowBigInt: false,
    });
  } catch {
    return fail('header', 'cbor');
  }
  return plain(raw);
}
