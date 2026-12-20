<script lang="ts">
  import { Icon } from '../../icons/index.ts';
  import { db, type TemplateRecord } from '../../../adapters/db.ts';
  import { live } from '../../live.svelte.ts';
  import { project, update, toast } from '../../../services/app.svelte.ts';
  import { t } from '../../i18n/index.svelte.ts';
  import { onDestroy } from 'svelte';
  import type { PdfDesign } from '../../../core/types.ts';
  import PageEditor from '../PageEditor.svelte';
  import TemplatePreview from '../../components/TemplatePreview.svelte';
  import { newDesign } from '../../../pdf/defaults.ts';
  import { SAMPLE_PATTERN } from '../../../pdf/sample.ts';
  import { newId } from '../../../core/ids.ts';
  let editing = $state<TemplateRecord | null>(null);
  /** Crea una plantilla en blanco (diseño base «clásica») y la abre en el editor. */
  async function create() {
    const rec: TemplateRecord = { id: newId(), type: 'pdf', name: t('tpl.new'), design: newDesign('classic', SAMPLE_PATTERN) };
    await db.templates.put(rec);
    editing = rec;
  }
  const list = live(() => db.templates.toArray(), [] as TemplateRecord[]);
  onDestroy(() => list.stop());
  const apply = (x: TemplateRecord) => { if (x.design) update((p) => (p.pdfDesign = structuredClone($state.snapshot(x.design)) as PdfDesign)); toast(t('tp.apply')); };
</script>
<button class="primary" onclick={create}>{t('tpl.new')}</button>
{#if list.value.length === 0}<p class="muted">{t('tp.empty')}</p>{/if}
{#each list.value as x (x.id)}
  <div class="card">
    <div class="row"><strong class="grow">{x.name}</strong>
      {#if x.design}<button onclick={() => (editing = x)}>{t('tpl.edit')}</button>{/if}
      {#if project.current && x.design}<button onclick={() => apply(x)}>{t('tp.apply')}</button>{/if}
      <button class="icon" aria-label={t('delete')} onclick={() => db.templates.delete(x.id)}><Icon name="close" size={18} /></button></div>
    {#if x.design}<TemplatePreview design={x.design} scale={1} />{/if}
  </div>
{/each}
{#if editing?.design}<PageEditor onclose={() => (editing = null)} standalone={{ id: editing.id, name: editing.name, design: editing.design }} />{/if}
