declare const __APP_VERSION__: string;
/** Versión de la app inyectada por Vite desde package.json. */
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev';
