import { liveQuery } from 'dexie';
/** Resultado reactivo de una consulta a IndexedDB; se actualiza solo al cambiar los datos. */
export function live<T>(query: () => Promise<T>, initial: T): { readonly value: T; stop: () => void } {
  let value = $state(initial);
  const sub = liveQuery(query).subscribe({ next: (v) => (value = v), error: () => undefined });
  return { get value() { return value; }, stop: () => sub.unsubscribe() };
}
