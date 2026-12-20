/** Ejecuta Gradle del proyecto Android sin depender del shell (Windows, macOS, Linux). */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const android = new URL('../android', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
if (!existsSync(android)) { console.error('Falta la carpeta android/. Ejecuta: pnpm exec cap add android'); process.exit(1); }
if (!process.env.JAVA_HOME && spawnSync('java', ['-version']).status !== 0) { console.error('No se encontró Java. Instala JDK 21 y define JAVA_HOME.'); process.exit(1); }
const win = process.platform === 'win32';
const r = spawnSync(join(android, win ? 'gradlew.bat' : 'gradlew'), process.argv.slice(2), { cwd: android, stdio: 'inherit', shell: win });
process.exit(r.status ?? 1);
