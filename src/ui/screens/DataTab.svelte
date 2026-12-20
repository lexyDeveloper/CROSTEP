<script lang="ts">
  import { project, update, settings } from '../../services/app.svelte.ts';
  import { CATEGORIES, STATUSES, LICENSE_TYPES, type Lang, type Terminology } from '../../core/types.ts';
  import { cleanText, safeUrl } from '../../core/text.ts';
  import { cmToIn, inToCm } from '../../core/calculators.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  const p = $derived(project.current!);
  const terms: Terminology[] = ['es-lat', 'es-es', 'us', 'uk'];
  const langs: Lang[] = ['es', 'en', 'pt', 'fr'];
  const text = (get: () => string, set: (v: string) => void, max = 200) => (e: Event) => {
    const v = cleanText((e.currentTarget as HTMLInputElement).value).slice(0, max);
    if (v !== get()) update(() => set(v));
  };
  const num = (set: (v: number) => void, min = 0, max = 9999) => (e: Event) => {
    const v = (e.currentTarget as HTMLInputElement).valueAsNumber;
    update(() => set(Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : 0));
  };
  const badUrl = $derived(p.author.website !== '' && !safeUrl(p.author.website));
  const imperial = $derived(settings.units === 'imperial');
  const show = (mm: number) => (imperial ? cmToIn(mm / 10) : mm);
  const store = (v: number) => (imperial ? Math.round(inToCm(v) * 10) : v);
</script>

<div class="page">
  <h2>{t('sub.data')}</h2>
  <label class="field">{t('d.title')}<input value={p.title} maxlength="120" onchange={text(() => p.title, (v) => (p.title = v), 120)} /></label>
  <label class="field">{t('d.subtitle')}<input value={p.subtitle} maxlength="160" onchange={text(() => p.subtitle, (v) => (p.subtitle = v), 160)} /></label>
  <label class="field">{t('d.description')}<textarea value={p.description} maxlength="4000" onchange={(e) => update(() => (p.description = cleanText(e.currentTarget.value).slice(0, 4000)))}></textarea></label>
  <div class="cols2">
    <label class="field">{t('d.category')}
      <select value={p.category} onchange={(e) => update(() => (p.category = e.currentTarget.value as never))}>
        {#each CATEGORIES as c (c)}<option value={c}>{t(`cat.${c}` as Key)}</option>{/each}
      </select></label>
    <label class="field">{t('d.status')}
      <select value={p.status} onchange={(e) => update(() => (p.status = e.currentTarget.value as never))}>
        {#each STATUSES as c (c)}<option value={c}>{t(`status.${c}` as Key)}</option>{/each}
      </select></label>
    <label class="field">{t('d.difficulty')}<input type="number" min="1" max="5" value={p.difficulty} onchange={num((v) => (p.difficulty = Math.round(v) || 1), 1, 5)} /></label>
    <label class="field">{t('d.language')}
      <select value={p.language} onchange={(e) => update(() => (p.language = e.currentTarget.value as Lang))}>
        {#each langs as l (l)}<option value={l}>{l.toUpperCase()}</option>{/each}
      </select></label>
  </div>
  <label class="field">{t('set.terminology')}
    <select value={p.terminology} onchange={(e) => update(() => (p.terminology = e.currentTarget.value as Terminology))}>
      {#each terms as id (id)}<option value={id}>{t(`term.${id}` as Key)}</option>{/each}
    </select></label>
  <label class="field">{t('d.tags')}<input value={p.tags.join(', ')} onchange={(e) => update(() => (p.tags = e.currentTarget.value.split(',').map((x) => cleanText(x).slice(0, 30)).filter(Boolean).slice(0, 20)))} /></label>
  {#if p.adaptedFrom}<p class="notice">{t('d.adapted', { name: p.adaptedFrom })}</p>{/if}

  <h3>{t('d.author')}</h3>
  <label class="field">{t('d.authorName')}<input value={p.author.displayName} maxlength="80" onchange={text(() => p.author.displayName, (v) => (p.author.displayName = v), 80)} /></label>
  <label class="field">{t('d.contact')}<input value={p.author.contact} maxlength="120" onchange={text(() => p.author.contact, (v) => (p.author.contact = v), 120)} /></label>
  <label class="field">{t('d.website')}<input value={p.author.website} maxlength="200" inputmode="url" aria-invalid={badUrl} onchange={text(() => p.author.website, (v) => (p.author.website = v), 200)} /></label>
  {#if badUrl}<p class="errtext" role="alert">https://…</p>{/if}

  <h3>{t('d.license')}</h3>
  <label class="field">{t('d.license')}
    <select value={p.license.type} onchange={(e) => update(() => (p.license.type = e.currentTarget.value as never))}>
      {#each LICENSE_TYPES as l (l)}<option value={l}>{t(`lic.${l}` as Key)}</option>{/each}
    </select></label>
  <div class="cols2">
    <label class="field">{t('d.holder')}<input value={p.license.holder} maxlength="80" onchange={text(() => p.license.holder, (v) => (p.license.holder = v), 80)} /></label>
    <label class="field">{t('d.year')}<input type="number" value={p.license.year} onchange={num((v) => (p.license.year = Math.round(v)), 1900, 2200)} /></label>
  </div>
  <label class="field">{t('d.licenseText')}<textarea value={p.license.text} maxlength="2000" onchange={(e) => update(() => (p.license.text = cleanText(e.currentTarget.value).slice(0, 2000)))}></textarea></label>

  <h3>{t('d.gauge')}</h3>
  <div class="cols2">
    <label class="field">{t('d.gStitches')}<input type="number" min="0" max="200" value={p.gauge.stitches} onchange={num((v) => (p.gauge.stitches = v), 0, 200)} /></label>
    <label class="field">{t('d.gRounds')}<input type="number" min="0" max="200" value={p.gauge.rounds} onchange={num((v) => (p.gauge.rounds = v), 0, 200)} /></label>
    <label class="field">{t('d.hook')}<input type="number" step="0.25" min="0.5" max="25" value={p.gauge.hookMm} onchange={num((v) => (p.gauge.hookMm = v), 0.5, 25)} /></label>
    <label class="field">{t('d.meters')}<input type="number" step="0.1" min="0" max="500" value={p.gauge.metersPer20} onchange={num((v) => (p.gauge.metersPer20 = v), 0, 500)} /></label>
  </div>
  <label class="field">{t('d.sample')}<input value={p.gauge.sampleYarn} maxlength="120" onchange={text(() => p.gauge.sampleYarn, (v) => (p.gauge.sampleYarn = v), 120)} /></label>
  <div class="cols2">
    <label class="field">{t('d.height')} ({imperial ? 'in' : 'mm'})<input type="number" step="any" min="0" value={show(p.finishedSize.heightMm)} onchange={num((v) => (p.finishedSize.heightMm = store(v)))} /></label>
    <label class="field">{t('d.width')} ({imperial ? 'in' : 'mm'})<input type="number" step="any" min="0" value={show(p.finishedSize.widthMm)} onchange={num((v) => (p.finishedSize.widthMm = store(v)))} /></label>
    <label class="field">{t('d.depth')} ({imperial ? 'in' : 'mm'})<input type="number" step="any" min="0" value={show(p.finishedSize.depthMm)} onchange={num((v) => (p.finishedSize.depthMm = store(v)))} /></label>
  </div>
</div>
