/** 17.x: presupuestos de tamaño (gzip). Falla si algo se pasa. */
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const dist = new URL('../dist', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const assets = join(dist, 'assets');
const gz = (f) => gzipSync(readFileSync(f)).length;
const list = readdirSync(assets);
const find = (re) => list.filter((f) => re.test(f)).map((f) => join(assets, f));
const sum = (fs) => fs.reduce((n, f) => n + gz(f), 0);
const KB = 1024;
const html = readFileSync(join(dist, 'index.html'), 'utf8');
const initial = [...html.matchAll(/(?:src|href)="\.?\/?assets\/([^"]+\.js)"/g)].map((m) => join(assets, m[1]));
const rows = [
  ['JS inicial', sum(initial), 200 * KB],
  ['Visor 3D (Three.js)', sum(find(/^viewer-.*\.js$/)), 250 * KB],
  ['Motor PDF (worker)', sum(find(/^pdf\.worker-.*\.js$/)), 350 * KB],
  ['Criptografía', sum(find(/^password-.*\.js$/)), 100 * KB],
  ['Fuentes (woff2)', sum(find(/\.woff2$/)), 150 * KB],
];
const apk = process.argv[2];
let bad = 0;
for (const [name, size, max] of rows) {
  const ok = size <= max; if (!ok) bad++;
  console.log(`${ok ? '✔' : '✖'} ${name.padEnd(22)} ${(size / KB).toFixed(1).padStart(7)} KB / ${max / KB} KB`);
}
if (apk && existsSync(apk)) {
  const mb = statSync(apk).size / KB / KB; const ok = mb <= 25; if (!ok) bad++;
  console.log(`${ok ? '✔' : '✖'} APK ${mb.toFixed(1)} MB / 25 MB`);
} else console.log('· APK: no se compiló aquí, presupuesto de 25 MB sin verificar');
process.exit(bad ? 1 : 0);
