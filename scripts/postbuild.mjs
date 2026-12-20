/** Tras `vite build`: genera dist/sw.js con la lista de precarga y una versión derivada del contenido. */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const dist = new URL('../dist', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const files = walk(dist).map((f) => relative(dist, f).split(sep).join('/')).filter((f) => f !== 'sw.js' && !f.endsWith('.map')).sort();
const hash = createHash('sha256');
for (const f of files) hash.update(f).update(readFileSync(join(dist, f)));
const version = hash.digest('hex').slice(0, 12);
const precache = ['./', ...files.map((f) => `./${f}`)];
const sw = readFileSync(join(dist, 'sw.js'), 'utf8').replace('__VERSION__', version).replace('/*__PRECACHE__*/ []', JSON.stringify(precache));
writeFileSync(join(dist, 'sw.js'), sw);
console.log(`sw.js: ${precache.length} recursos, versión ${version}`);
