<script lang="ts">
  import { ui, project, type DesignTab } from '../../services/app.svelte.ts';
  import { t } from '../i18n/index.svelte.ts';
  import DataTab from './DataTab.svelte';
  import PiecesTab from './PiecesTab.svelte';
  import MaterialsTab from './MaterialsTab.svelte';
  import AssemblyTab from './AssemblyTab.svelte';
  import StepsTab from './StepsTab.svelte';
  const subs: DesignTab[] = ['data', 'pieces', 'materials', 'assembly', 'steps'];
</script>

{#if !project.current}
  <div class="empty"><p>{t('noProject')}</p><button class="primary" onclick={() => (ui.tab = 'library')}>{t('goLibrary')}</button></div>
{:else}
  <div style="display:grid;grid-template-rows:auto 1fr;height:100%;min-height:0">
    <div class="subtabs" role="tablist">
      {#each subs as s (s)}
        <button role="tab" data-tour={`sub-${s}`} aria-selected={ui.designTab === s} onclick={() => (ui.designTab = s)}>{t(`sub.${s}`)}</button>
      {/each}
    </div>
    <div style="overflow-y:auto;min-height:0">
      {#if ui.designTab === 'data'}<DataTab />
      {:else if ui.designTab === 'pieces'}<PiecesTab />
      {:else if ui.designTab === 'materials'}<MaterialsTab />
      {:else if ui.designTab === 'assembly'}<AssemblyTab />
      {:else}<StepsTab />{/if}
    </div>
  </div>
{/if}
