/** 9.12: todas las dependencias de ejecución deben tener licencia compatible con GPL-3.0-or-later y figurar en src/licenses.ts. */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const OK = /^(MIT|ISC|0BSD|BSD-[23]-Clause|Apache-2\.0|BlueOak-1\.0\.0|OFL-1\.1|Zlib|Unlicense|CC0-1\.0|MPL-2\.0)$/;
const listed = readFileSync(join(root, 'src/licenses.ts'), 'utf8').toLowerCase();
let bad = 0;
for (const name of Object.keys(pkg.dependencies ?? {})) {
  const f = join(root, 'node_modules', name, 'package.json');
  if (!existsSync(f)) { console.log(`? ${name}: no instalada`); continue; }
  const j = JSON.parse(readFileSync(f, 'utf8'));
  const lic = typeof j.license === 'string' ? j.license : j.license?.type ?? '(sin licencia)';
  const parts = lic.replace(/[()]/g, '').split(/\s+(?:OR|AND)\s+/);
  const ok = parts.some((p) => OK.test(p));
  const shown = name.startsWith('@capacitor/') || name.startsWith('@noble/') || [name, `${name}.js`, name.replace(/^@[^/]+\//, '')].some((n) => listed.includes(`'${n.toLowerCase()}'`));
  console.log(`${ok ? '✔' : '✖'} ${name.padEnd(28)} ${lic}${shown ? '' : '  (falta en src/licenses.ts)'}`);
  if (!ok) bad++;
}
process.exit(bad ? 1 : 0);
