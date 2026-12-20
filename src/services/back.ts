/**
 * Botón «atrás» (Android): cierra lo último que se abrió. Cada hoja, pantalla completa o felicitación registra aquí cómo se cierra;
 * si no hay nada abierto, la app vuelve a la biblioteca y, ya en ella, pide pulsar otra vez para salir.
 */
type Handler = () => void;
const stack: Handler[] = [];

/** Registra un cierre; devuelve la función que lo retira (úsala al desmontar). */
export function pushBack(h: Handler): () => void {
  stack.push(h);
  return () => { const i = stack.lastIndexOf(h); if (i >= 0) stack.splice(i, 1); };
}
export const hasBack = (): boolean => stack.length > 0;
/** Ejecuta el cierre más reciente. Devuelve false si no había nada que cerrar. */
export function handleBack(): boolean {
  const h = stack.at(-1);
  if (!h) return false;
  h();
  return true;
}

export type BackOutcome = 'closed' | 'home' | 'arm' | 'exit';
/** Decide qué hace un toque de «atrás» según el estado (puro, para probarlo sin dispositivo). */
export function decideBack(o: { hasOverlay: boolean; onHome: boolean; armed: boolean }): BackOutcome {
  if (o.hasOverlay) return 'closed';
  if (!o.onHome) return 'home';
  return o.armed ? 'exit' : 'arm';
}
