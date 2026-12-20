/** SBOM CycloneDX 1.5 de las dependencias de producción. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = JSON.parse(execFileSync('pnpm', ['list', '--prod', '--depth', 'Infinity', '--json'], { encoding: 'utf8', maxBuffer: 1 << 28 }));
const seen = new Map();
const visit = (deps = {}) => { for (const [name, d] of Object.entries(deps)) { const key = `${name}@${d.version}`; if (!seen.has(key)) { seen.set(key, { name, version: d.version }); visit(d.dependencies); } } };
for (const w of out) visit(w.dependencies);
const bom = {
  bomFormat: 'CycloneDX', specVersion: '1.5', version: 1,
  metadata: { timestamp: new Date().toISOString(), component: { type: 'application', name: 'crostep' } },
  components: [...seen.values()].sort((a, b) => a.name.localeCompare(b.name)).map(({ name, version }) => ({ type: 'library', name, version, purl: `pkg:npm/${name.replace('@', '%40')}@${version}` })),
};
mkdirSync('dist', { recursive: true });
writeFileSync('dist/sbom.cdx.json', JSON.stringify(bom, null, 2));
console.log(`SBOM: ${bom.components.length} componentes → dist/sbom.cdx.json`);
