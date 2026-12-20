<script lang="ts">
  import { play } from '../../sound.ts';
  import { levelOf, progress, reward } from '../../../services/reward.svelte.ts';
  import { zipSync, unzipSync } from 'fflate';
  import { settings, saveSettings, toast } from '../../../services/app.svelte.ts';
  import { db } from '../../../adapters/db.ts';
  import { isNative, Native, toB64 } from '../../../adapters/platform.ts';
  import { pickFile, saveFile } from '../../../adapters/files.ts';
  import { format } from '../../../services/format.ts';
  import { loadProject, mediaOf, commitImport } from '../../../services/projects.ts';
  import { checkPassword, passphrase } from '../../../crypto/password.ts';
  import { safeFileName } from '../../../core/text.ts';
  import { t, tx } from '../../i18n/index.svelte.ts';
  import { secureScreen } from '../../../adapters/platform.ts';
  const save = () => void saveSettings();
  let pw = $state('');
  let busy = $state(false);
  const overdue = $derived(!settings.lastBackup || Date.now() - Date.parse(settings.lastBackup) > 14 * 864e5);
  async function backup() {
    const bad = checkPassword(pw); if (bad) return toast(tx('pw', bad), { error: true });
    busy = true;
    try {
      const files: Record<string, Uint8Array> = {};
      for (const r of await db.projects.toArray()) {
        const l = await loadProject(r.id); if (!l) continue;
        files[`${safeFileName(l.pattern.title)}-${r.id.slice(0, 6)}.crostep`] = await format('exportProject', l.pattern, await mediaOf(l.pattern), { password: pw });
      }
      const zip = zipSync(files, { level: 0 });
      const name = `crostep-respaldo-${new Date().toISOString().slice(0, 10)}.zip`;
      if (isNative() && settings.backupFolder) await Native.writeBackup({ folder: settings.backupFolder, name, data: toB64(zip), keep: 5 });
      else await saveFile(name, zip, 'application/zip');
      settings.lastBackup = new Date().toISOString(); save(); toast(t('set.backupDone'));
    } catch { toast(t('err.corrupt'), { error: true }); } finally { busy = false; }
  }
  async function restore() {
    const f = await pickFile('.zip,.crostep'); if (!f) return;
    try {
      const entries = f.name.endsWith('.zip') ? Object.entries(unzipSync(f.bytes, { filter: (x) => x.name.endsWith('.crostep') && x.originalSize < 80 * 1024 * 1024 })) : [[f.name, f.bytes] as const];
      for (const [, bytes] of entries) { const r = await format('importProject', bytes, pw || undefined); await commitImport(r.pattern, r.media); }
      toast(t('file.done'));
    } catch { toast(t('err.password'), { error: true }); }
  }
  async function folder() { const r = await Native.pickFolder().catch(() => ({ uri: null })); if (r.uri) { settings.backupFolder = r.uri; save(); } }
  $effect(() => { void secureScreen(true); return () => void secureScreen(false); });
</script>
<div class="card">
  <label class="field">{t('set.theme')}<select bind:value={settings.theme} onchange={save}>{#each ['auto', 'light', 'dark', 'contrast'] as x (x)}<option value={x}>{tx('th', x)}</option>{/each}</select></label>
  <label class="field">{t('set.textScale', { n: settings.textScale })}<input type="range" min="100" max="200" step="10" bind:value={settings.textScale} onchange={save} /></label>
  <label class="row"><input type="checkbox" bind:checked={settings.immersive} onchange={save} />{t('set.immersive')}</label>
  <label class="row"><input type="checkbox" bind:checked={settings.leftHanded} onchange={save} />{t('set.leftHanded')}</label>
  <label class="row"><input type="checkbox" bind:checked={settings.reducedMotion} onchange={save} />{t('set.reducedMotion')}</label>
  <label class="field">{t('set.lang')}<select bind:value={settings.lang} onchange={save}><option value="es">Español</option><option value="en">English</option><option value="pt">Português</option><option value="fr">Français</option></select></label>
  <label class="field">{t('set.terminology')}<select bind:value={settings.terminology} onchange={save}>{#each ['es-lat', 'es-es', 'us', 'uk'] as x (x)}<option value={x}>{tx('term', x)}</option>{/each}</select></label>
  <label class="field">{t('set.units')}<select bind:value={settings.units} onchange={save}><option value="metric">{t('units.metric')}</option><option value="imperial">{t('units.imperial')}</option></select></label>
</div>
<div class="card">
  <label class="field">{t('set.quality')}<select bind:value={settings.quality} onchange={save}>{#each ['auto', 'low', 'medium', 'high'] as x (x)}<option value={x}>{tx('q', x)}</option>{/each}</select></label>
  <label class="row"><input type="checkbox" bind:checked={settings.disable3d} onchange={save} />{t('set.disable3d')}</label>
</div>
<div class="card"><h3>{t('set.sound')}</h3>
  <label class="row"><input type="checkbox" bind:checked={settings.sound} onchange={save} />{t('set.sound')}</label>
  <label class="field">{t('set.soundVolume')}: {settings.soundVolume} %<input type="range" min="0" max="100" step="5" bind:value={settings.soundVolume} onchange={save} /></label>
  <label class="row"><input type="checkbox" bind:checked={settings.haptics} onchange={save} />{t('set.haptics')}</label>
  <label class="row"><input type="checkbox" bind:checked={settings.celebrations} onchange={save} />{t('set.celebrations')}</label>
  <div class="row"><button onclick={() => play('confirm')}>{t('set.soundTest')}</button><button onclick={() => reward('piece')}>{t('cel.piece.title')}</button></div>
  <p class="muted">{t('prog.line', { lvl: levelOf(progress.xp), xp: progress.xp, streak: progress.streak, best: progress.best })}<br />{t('prog.counts', { r: progress.rounds, p: progress.pieces, n: progress.projects })}</p>
</div>
<div class="card"><h3>{t('set.weaving')}</h3>
  <label class="row"><input type="checkbox" bind:checked={settings.volumeButtons} onchange={save} />{t('set.volume')}</label>
  <label class="row"><input type="checkbox" bind:checked={settings.voice} onchange={save} />{t('set.voice')}</label>
  <label class="row"><input type="checkbox" bind:checked={settings.speak} onchange={save} />{t('set.speak')}</label>
  <label class="field">{t('set.break')}<input type="number" min="0" max="180" bind:value={settings.breakMinutes} onchange={save} /></label>
</div>
<div class="card"><h3>{t('set.backup')}</h3>
  <p class:errtext={overdue}>{settings.lastBackup ? t('set.backupLast', { date: settings.lastBackup.slice(0, 10) }) : t('set.backupNever')} {#if overdue && settings.lastBackup}{t('set.backupOverdue')}{/if}</p>
  <label class="field">{t('set.backupPw')}<input type="password" autocomplete="new-password" bind:value={pw} /></label>
  <button onclick={() => (pw = passphrase())}>{t('file.generate')}</button>
  {#if isNative()}<button onclick={folder}>{t('set.pickFolder')}</button>{#if settings.backupFolder}<p class="muted">{t('set.backupFolder')}</p>{/if}{/if}
  <button class="primary" disabled={busy} onclick={backup}>{t('set.backupNow')}</button>
  <button onclick={restore}>{t('set.import')}</button></div>
