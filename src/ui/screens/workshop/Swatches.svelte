<script lang="ts">
  import { Icon } from '../../icons/index.ts';
  import { db } from '../../../adapters/db.ts';
  import { newId } from '../../../core/ids.ts';
  import { cleanText } from '../../../core/text.ts';
  import { project, update } from '../../../services/app.svelte.ts';
  import { t } from '../../i18n/index.svelte.ts';
  interface Sw { id: string; hook: number; yarn: string; st: number; rows: number; note: string; date: string }
  let list = $state<Sw[]>([]);
  let d = $state({ hook: 3.5, yarn: '', st: 14, rows: 16, note: '' });
  $effect(() => { void db.settings.get('swatches').then((r) => (list = (r?.value as Sw[]) ?? [])); });
  const persist = () => db.settings.put({ key: 'swatches', value: $state.snapshot(list) });
  const add = () => { list.unshift({ id: newId(), hook: Math.max(0, d.hook), yarn: cleanText(d.yarn).slice(0, 40), st: Math.max(0, d.st), rows: Math.max(0, d.rows), note: cleanText(d.note).slice(0, 200), date: new Date().toISOString().slice(0, 10) }); void persist(); };
  const use = (s: Sw) => update((p) => { p.gauge.stitches = s.st; p.gauge.rounds = s.rows; p.gauge.hookMm = s.hook; p.gauge.sampleYarn = s.yarn; });
</script>
<div class="card">
  <label class="field">{t('sw.hook')}<input type="number" step="0.25" min="0" bind:value={d.hook} /></label>
  <label class="field">{t('sw.yarn')}<input maxlength="40" bind:value={d.yarn} /></label>
  <div class="row"><label class="field grow">{t('sw.st')}<input type="number" min="0" bind:value={d.st} /></label><label class="field grow">{t('sw.rows')}<input type="number" min="0" bind:value={d.rows} /></label></div>
  <label class="field">{t('sw.note')}<input maxlength="200" bind:value={d.note} /></label>
  <button class="primary" onclick={add}>{t('sw.add')}</button></div>
{#if list.length === 0}<p class="muted">{t('sw.empty')}</p>{/if}
{#each list as s (s.id)}
  <div class="card"><strong>{s.date} · {s.hook} mm · {s.yarn}</strong><span>{s.st} × {s.rows}</span><span class="muted">{s.note}</span>
    <div class="row">{#if project.current}<button onclick={() => use(s)}>{t('sw.useGauge')}</button>{/if}<button class="icon" aria-label={t('delete')} onclick={() => { list = list.filter((x) => x.id !== s.id); void persist(); }}><Icon name="close" size={18} /></button></div></div>
{/each}
