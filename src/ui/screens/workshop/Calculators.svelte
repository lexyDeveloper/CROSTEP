<script lang="ts">
  import { distributionPlan, skeins, chainLength, cmToIn, inToCm, gToOz, ozToG, HOOKS, YARN_WEIGHTS, stuffingGrams } from '../../../core/calculators.ts';
  import { describeInstructions } from '../../../core/describe.ts';
  import { STITCHES } from '../../../core/catalog.ts';
  import { settings } from '../../../services/app.svelte.ts';
  import { t, tx } from '../../i18n/index.svelte.ts';
  const num = (v: string) => (Number.isFinite(+v) ? +v : 0);
  let from = $state(24), to = $state(30);
  const plan = $derived(distributionPlan(from, to));
  let meters = $state(120), perSkein = $state(100), margin = $state(10);
  let width = $state(20), gauge = $state(14);
  let cm = $state(10), g = $state(50);
  let wMm = $state(80), hMm = $state(90);
  const lang = $derived(settings.lang === 'en' ? 'en' : 'es');
  const TERMS = ['es-lat', 'es-es', 'us', 'uk'] as const;
</script>

<details class="card" open><summary>{t('c.dist')}</summary>
  <div class="row"><label class="field grow">{t('c.from')}<input type="number" min="1" max="999" bind:value={from} /></label><label class="field grow">{t('c.to')}<input type="number" min="1" max="999" bind:value={to} /></label></div>
  {#if plan}<p><strong>{describeInstructions(plan, { terminology: settings.terminology, lang: settings.lang, palette: [] })}</strong></p>
  {:else}<p class="errtext" role="alert">{t('c.distBad')}</p>{/if}
</details>

<details class="card"><summary>{t('c.skeins')}</summary>
  <label class="field">{t('c.meters')}<input type="number" min="0" bind:value={meters} /></label>
  <label class="field">{t('c.perSkein')}<input type="number" min="1" bind:value={perSkein} /></label>
  <label class="field">{t('c.margin')}<input type="number" min="0" max="100" bind:value={margin} /></label>
  <p><strong>{t('c.skeinsOut', { n: skeins(meters, perSkein, margin / 100) })}</strong></p>
</details>

<details class="card"><summary>{t('c.chain')}</summary>
  <label class="field">{t('c.width')}<input type="number" min="0" bind:value={width} /></label>
  <label class="field">{t('c.gauge')}<input type="number" min="1" bind:value={gauge} /></label>
  <p><strong>{t('c.chainOut', { n: chainLength(width, gauge) })}</strong></p>
</details>

<details class="card"><summary>{t('c.terms')}</summary>
  <div style="overflow-x:auto"><table><thead><tr><th></th>{#each TERMS as k (k)}<th>{tx('term', k)}</th>{/each}</tr></thead>
    <tbody>{#each STITCHES.filter((s) => s.category !== 'inicio').slice(0, 40) as s (s.id)}
      <tr><td>{s.terms['es-lat'].name}</td>{#each TERMS as k (k)}<td>{s.terms[k].abbr}</td>{/each}</tr>{/each}</tbody></table></div>
</details>

<details class="card"><summary>{t('c.conv')}</summary>
  <div class="row"><label class="field grow">{t('c.cm')}<input type="number" bind:value={cm} /></label><output>= {cmToIn(cm)} {t('c.in')}</output></div>
  <div class="row"><label class="field grow">{t('c.in')}<input type="number" value={cmToIn(cm)} oninput={(e) => (cm = inToCm(num(e.currentTarget.value)))} /></label></div>
  <div class="row"><label class="field grow">{t('c.g')}<input type="number" bind:value={g} /></label><output>= {gToOz(g)} {t('c.oz')}</output></div>
  <div class="row"><label class="field grow">{t('c.oz')}<input type="number" value={gToOz(g)} oninput={(e) => (g = ozToG(num(e.currentTarget.value)))} /></label></div>
  <h4>{t('c.hooks')}</h4>
  <div style="overflow-x:auto"><table><thead><tr><th>mm</th><th>US</th><th>UK</th></tr></thead><tbody>{#each HOOKS as [mm, us, uk] (mm)}<tr><td>{mm}</td><td>{us}</td><td>{uk}</td></tr>{/each}</tbody></table></div>
</details>

<details class="card"><summary>{t('c.weights')}</summary>
  <div style="overflow-x:auto"><table><thead><tr><th>#</th><th></th><th>{t('c.hook')}</th><th>{t('c.per10')}</th></tr></thead>
    <tbody>{#each YARN_WEIGHTS as w (w.id)}<tr><td>{w.id}</td><td>{w[lang]}</td><td>{w.hook}</td><td>{w.per10}</td></tr>{/each}</tbody></table></div>
</details>

<details class="card"><summary>{t('c.stuff')}</summary>
  <div class="row"><label class="field grow">{t('c.widthMm')}<input type="number" min="0" bind:value={wMm} /></label><label class="field grow">{t('c.heightMm')}<input type="number" min="0" bind:value={hMm} /></label></div>
  <p><strong>{t('c.gramsOut', { n: stuffingGrams(wMm, hMm) })}</strong></p>
</details>
