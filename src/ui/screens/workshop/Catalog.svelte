<script lang="ts">
  import { Icon } from '../../icons/index.ts';
  import { STITCHES, STITCH_CATEGORIES, type StitchDef, type StitchCategory } from '../../../core/catalog.ts';
  import { SYMBOLS } from '../../../core/symbols.ts';
  import { db } from '../../../adapters/db.ts';
  import { live } from '../../live.svelte.ts';
  import { project, update, settings, toast } from '../../../services/app.svelte.ts';
  import { cleanText } from '../../../core/text.ts';
  import { newId } from '../../../core/ids.ts';
  import { t, tx } from '../../i18n/index.svelte.ts';
  import Stitch from '../../components/Stitch.svelte';
  import Sheet from '../../components/Sheet.svelte';
  import { onDestroy } from 'svelte';
  const custom = live(() => db.stitchdefs.toArray(), [] as StitchDef[]);
  onDestroy(() => custom.stop());
  let q = $state('');
  let cat = $state<StitchCategory | 'all'>('all');
  let creating = $state(false);
  let draft = $state({ name: '', abbr: '', consumes: 1, produces: 1, symbol: 'sc' });
  const term = $derived(project.current?.terminology ?? settings.terminology);
  const all = $derived([...STITCHES, ...custom.value]);
  const shown = $derived(all.filter((s) => (cat === 'all' || s.category === cat) && (s.terms[term].name + s.terms[term].abbr).toLowerCase().includes(q.toLowerCase())));
  async function create() {
    const name = cleanText(draft.name).slice(0, 40), abbr = cleanText(draft.abbr).slice(0, 8);
    if (!name || !abbr) return;
    const one = { name, abbr };
    const s: StitchDef = { id: `x-${newId()}`, terms: { 'es-lat': one, 'es-es': one, us: one, uk: one }, symbol: draft.symbol, consumes: Math.max(0, Math.min(9, draft.consumes | 0)), produces: Math.max(0, Math.min(9, draft.produces | 0)), heightFactor: 1, widthFactor: 1, yarnFactor: 1, category: 'personalizado', builtin: false };
    await db.stitchdefs.put(s);
    creating = false; draft = { name: '', abbr: '', consumes: 1, produces: 1, symbol: 'sc' };
  }
  const toProject = (s: StitchDef) => { update((p) => { if (!p.customStitches.some((x) => x.id === s.id)) p.customStitches.push($state.snapshot(s) as StitchDef); }); toast(t('cat.toProject')); };
</script>
<input type="search" placeholder={t('cat.search')} aria-label={t('cat.search')} bind:value={q} />
<div class="chips"><button aria-pressed={cat === 'all'} onclick={() => (cat = 'all')} aria-label={t('cat.all')}><Icon name="star" size={18} /></button>{#each STITCH_CATEGORIES as c (c)}<button aria-pressed={cat === c} onclick={() => (cat = c)}>{tx('cat.cat', c)}</button>{/each}</div>
<ul style="list-style:none;padding:0;display:grid;gap:6px">
  {#each shown as s (s.id)}
    <li class="row card" style="padding:8px"><Stitch symbol={s.symbol} size={32} />
      <span class="grow"><strong>{s.terms[term].name}</strong> <code>{s.terms[term].abbr}</code><br /><small class="muted">{t('cat.consumes', { n: s.consumes })} · {t('cat.produces', { n: s.produces })}</small></span>
      {#if !s.builtin}<button onclick={() => toProject(s)}>{t('cat.toProject')}</button><button class="icon" aria-label={t('delete')} onclick={() => db.stitchdefs.delete(s.id)}><Icon name="close" size={18} /></button>{/if}
    </li>
  {/each}
</ul>
<button class="primary" onclick={() => (creating = true)}>{t('cat.addCustom')}</button>
{#if creating}
  <Sheet title={t('cat.addCustom')} onclose={() => (creating = false)}>
    <label class="field">{t('name')}<input maxlength="40" bind:value={draft.name} /></label>
    <label class="field">{t('cat.abbr')}<input maxlength="8" bind:value={draft.abbr} /></label>
    <div class="row"><label class="field grow">{t('cat.consumes', { n: '' })}<input type="number" min="0" max="9" bind:value={draft.consumes} /></label><label class="field grow">{t('cat.produces', { n: '' })}<input type="number" min="0" max="9" bind:value={draft.produces} /></label></div>
    <fieldset><legend>{t('cat.symbol')}</legend><div class="chips" style="flex-wrap:wrap">{#each Object.keys(SYMBOLS) as k (k)}<button aria-pressed={draft.symbol === k} aria-label={k} onclick={() => (draft.symbol = k)}><Stitch symbol={k} size={24} /></button>{/each}</div></fieldset>
    <button class="primary" onclick={create}>{t('save')}</button>
  </Sheet>
{/if}
