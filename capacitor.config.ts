import type { CapacitorConfig } from '@capacitor/cli';

/** 13.x: WebView con contenido local empaquetado; sin servidor remoto, sin tráfico en claro. */
const config: CapacitorConfig = {
  appId: 'mx.crostep.app',
  appName: 'CROSTEP',
  webDir: 'dist',
  android: { allowMixedContent: false, captureInput: false, webContentsDebuggingEnabled: false, backgroundColor: '#f3f4f8' },
  server: { androidScheme: 'https', cleartext: false },
  // Android 15+ dibuja la app bajo las barras del sistema: 'css' expone los márgenes seguros también en WebView antiguos.
  plugins: { SystemBars: { insetsHandling: 'css' } },
};
export default config;
