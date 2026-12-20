<script lang="ts">
  import { reward } from '../../services/reward.svelte.ts';
  import { project, update, toast } from '../../services/app.svelte.ts';
  import { buildPdf, cancelPdf, defaultOptions } from '../../services/pdf.ts';
  import { saveFile } from '../../adapters/files.ts';
  import { newDesign, TEMPLATES_1_0, type TemplateName } from '../../pdf/defaults.ts';
  import { preflight } from '../../pdf/preflight.ts';
  import type { PdfOptions } from '../../pdf/options.ts';
  import { t, tx, type Key } from '../i18n/index.svelte.ts';
  import PageEditor from './PageEditor.svelte';

  const p = $derived(project.current!);
  const design = $derived(p.pdfDesign ?? newDesign('classic', p));
  let o = $state<PdfOptions>(defaultOptions());
  let busy = $state(false);
  let edit = $state(false);
  let result = $state('');
  let error = $state('');
  const issues = $derived(preflight(p, design, { dpi: o.quality === 'print' ? 300 : 150, images: p.media.map((m) => ({ id: m.id, width: m.width })) }));

  function setTemplate(name: TemplateName) {
    update((q) => { q.pdfDesign = { ...newDesign(name, q), pageSize: q.pdfDesign?.pageSize ?? 'A4', accent: q.pdfDesign?.accent ?? newDesign(name, q).accent }; });
  }
  const setSize = (s: string) => update((q) => { q.pdfDesign = { ...(q.pdfDesign ?? newDesign('classic', q)), pageSize: s as never }; });

  async function generate() {
    busy = true; error = ''; result = '';
    try {
      const r = await buildPdf($state.snapshot(p) as typeof p, $state.snapshot(design) as typeof design, $state.snapshot(o) as PdfOptions);
      await saveFile(r.fileName, r.bytes, 'application/pdf');
      reward('publish');
      result = t('pdf.done', { pages: r.pages, kb: Math.round(r.bytes.length / 1024) });
      toast(result);
    } catch (e) {
      const m = e instanceof Error ? e.message : String(e);
      error = /PDF_MAX/.test(m) ? t('pdf.tooBig') : m;
    } finally { busy = false; }
  }
  const msg = (i: (typeof issues)[number]) => t(`pf.${i.code}` as Key, i.params);
</script>

<div class="page" style="display:grid;gap:12px">
  <div class="card">
    <label class="field">{t('pdf.template')}
      <select value={design.template} onchange={(e) => setTemplate(e.currentTarget.value as TemplateName)}>
        {#each TEMPLATES_1_0 as n (n)}<option value={n}>{tx('tpl', n)}</option>{/each}
      </select></label>
    <label class="field">{t('pdf.pageSize')}
      <select value={design.pageSize} onchange={(e) => setSize(e.currentTarget.value)}>
        {#each ['A4', 'letter', 'A5', 'half-letter'] as s (s)}<option value={s}>{tx('size', s)}</option>{/each}
      </select></label>
    <button onclick={() => (edit = true)}>{t('pdf.editor')}</button>
  </div>

  <div class="card">
    <label class="field">{t('pdf.scope')}
      <select bind:value={o.scope}>{#each ['all', 'pieces', 'materials', 'counter', 'assembly'] as s (s)}<option value={s}>{tx('scope', s)}</option>{/each}</select></label>
    {#if o.scope === 'pieces'}
      <fieldset class="row">{#each p.pieces as pc (pc.id)}
        <label class="row"><input type="checkbox" checked={o.pieceIds.includes(pc.id)} onchange={(e) => (o.pieceIds = e.currentTarget.checked ? [...o.pieceIds, pc.id] : o.pieceIds.filter((x) => x !== pc.id))} />{pc.name}</label>
      {/each}</fieldset>
    {/if}
    <label class="field">{t('pdf.quality')}
      <select bind:value={o.quality}><option value="screen">{t('quality.screen')}</option><option value="print">{t('quality.print')}</option></select></label>
    <label class="field">{t('pdf.color')}
      <select bind:value={o.color}>{#each ['color', 'gray', 'ink'] as c (c)}<option value={c}>{tx('color', c)}</option>{/each}</select></label>
    <label class="field">{t('pdf.images')}
      <select bind:value={o.images}>{#each ['both', 'photos', 'renders', 'none'] as c (c)}<option value={c}>{tx('images', c)}</option>{/each}</select></label>
    <label class="field">{t('pdf.labels')}
      <select bind:value={o.labels}><option value="es">Español</option><option value="en">English</option></select></label>
    <label class="field">{t('pdf.watermark')}<input maxlength="40" bind:value={o.watermark} /></label>
  </div>

  <div class="card" aria-live="polite">
    <h3>{t('pdf.preflight')}</h3>
    {#if issues.length === 0}<p class="muted">{t('pdf.preflightOk')}</p>
    {:else}<ul>{#each issues as i, k (k)}<li class:errtext={i.severity === 'error'}>{msg(i)}</li>{/each}</ul>{/if}
  </div>

  <button class="primary" disabled={busy} onclick={generate}>{busy ? t('pdf.generating') : t('pdf.generate')}</button>
  {#if busy}<button onclick={cancelPdf}>{t('cancel')}</button>{/if}
  {#if error}<p class="errtext" role="alert">{error}</p>{/if}
  {#if result}<p role="status">{result}</p>{/if}
</div>

{#if edit}<PageEditor onclose={() => (edit = false)} />{/if}
