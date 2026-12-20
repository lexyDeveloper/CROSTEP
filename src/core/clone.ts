/** Copia profunda que también acepta proxies reactivos de Svelte (structuredClone los rechaza con DataCloneError). Solo para datos JSON del patrón. */
export function deepClone<T>(x: T): T {
  try {
    return structuredClone(x);
  } catch {
    return JSON.parse(JSON.stringify(x)) as T;
  }
}
