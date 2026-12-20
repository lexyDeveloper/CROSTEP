/** 7.1: identificadores aleatorios de 128 bits del generador criptográfico. */
export function newId(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
}
export const ID_RE = /^[0-9a-f]{32}$/;
