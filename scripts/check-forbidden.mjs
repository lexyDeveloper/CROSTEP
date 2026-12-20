/** Reglas de 9.12 que ESLint no cubre: patrones prohibidos en el código de la app. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
const RULES = [
  [/\beval\s*\(/, 'eval prohibido'],
  [/new\s+Function\s*\(/, 'new Function prohibido'],
  [/\.innerHTML\s*=|\.outerHTML\s*=|insertAdjacentHTML|document\.write/, 'HTML dinámico prohibido'],
  [/\{@html\b/, '{@html} prohibido'],
  // Solo preferencias no sensibles con prefijo 'crostep.' (vista, proyecto activo); nunca claves ni datos de proyecto.
  [/\bsessionStorage\b|\blocalStorage\b(?!\.clear\(\))(?!.*['"]crostep\.)/, 'secretos y datos fuera de IndexedDB/almacén seguro'],
  [/https?:\/\/(?!www\.etsy\.com|api\.etsy\.com|www\.ravelry\.com|payhip\.com|ko-fi\.com|www\.gnu\.org|www\.w3\.org|localhost|github\.com|www\.crostep|crostep\.)[\w.-]+/, 'URL externa no declarada'],
  [/console\.(log|debug|info)\s*\(/, 'console.* en producción'],
  [/\bMath\.random\s*\(/, 'Math.random prohibido: usa crypto.getRandomValues o una semilla'],
];
const bad = [];
for (const f of walk(root).filter((f) => /\.(ts|svelte)$/.test(f))) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return;
    for (const [re, msg] of RULES) if (re.test(line)) bad.push(`${f.slice(root.length - 3)}:${i + 1}  ${msg}\n    ${line.trim().slice(0, 120)}`);
  });
}
if (bad.length) { console.error(bad.join('\n')); console.error(`\n${bad.length} infracciones`); process.exit(1); }
console.log('check-forbidden: sin infracciones');
