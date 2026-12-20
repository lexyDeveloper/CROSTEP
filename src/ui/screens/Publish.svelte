<script lang="ts">
  import { ui, project } from '../../services/app.svelte.ts';
  import { t, tx } from '../i18n/index.svelte.ts';
  import PdfPanel from './PdfPanel.svelte';
  import FilePanel from './FilePanel.svelte';
  import SalePanel from './SalePanel.svelte';
  let sub = $state<'pdf' | 'file' | 'sale'>('pdf');
  let scroller = $state<HTMLDivElement>();
  let { onclose }: { onclose?: () => void } = $props();
  $effect(() => void onclose);
</script>

{#if !project.current}
  <div class="empty"><p>{t('noProject')}</p><button class="primary" onclick={() => (ui.tab = 'library')}>{t('goLibrary')}</button></div>
{:else}
  <div style="display:grid;grid-template-rows:auto 1fr;height:100%;min-height:0">
    <div class="subtabs" role="tablist" data-tour="pub-sub">
      {#each ['pdf', 'file', 'sale'] as s (s)}
        <button role="tab" aria-selected={sub === s} onclick={() => { sub = s as typeof sub; scroller?.scrollTo(0, 0); }}>{tx('sub', s)}</button>
      {/each}
    </div>
    <div bind:this={scroller} style="overflow-y:auto;min-height:0">
      {#if sub === 'pdf'}<PdfPanel />
      {:else if sub === 'file'}<FilePanel />
      {:else}<SalePanel />{/if}
    </div>
  </div>
{/if}
