<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, ui } from '../../services/app.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import Counters from './workshop/Counters.svelte';
  import Extras from './workshop/Extras.svelte';
  import Calculators from './workshop/Calculators.svelte';
  import Inventory from './workshop/Inventory.svelte';
  import Catalog from './workshop/Catalog.svelte';
  import Templates from './workshop/Templates.svelte';
  import Account from './workshop/Account.svelte';
  import Security from './workshop/Security.svelte';
  import SettingsPanel from './workshop/SettingsPanel.svelte';
  import About from './workshop/About.svelte';
  import Help from './workshop/Help.svelte';
  import Verifier from './workshop/Verifier.svelte';
  import Swatches from './workshop/Swatches.svelte';
  let { onclose }: { onclose?: () => void } = $props();
  $effect(() => void onclose);
  const ITEMS = [
    ['weave', 'yarn'], ['counters', 'counter'], ['calc', 'calc'], ['extras', 'palette'], ['inventory', 'spool'], ['swatches', 'ruler'], ['catalog', 'book'], ['templates', 'folder'],
    ['verify', 'verify'], ['account', 'user'], ['security', 'lock'], ['settings', 'settings'], ['help', 'help'], ['about', 'info'],
  ] as const;
  let open = $state<(typeof ITEMS)[number][0] | ''>('');
  $effect(() => { if (ui.workshopOpen) { open = ui.workshopOpen; ui.workshopOpen = ''; } });
</script>

<div class="page" style="display:grid;gap:8px" data-tour="workshop-list">
  {#each ITEMS as [id, icon] (id)}
    <button class="card row" style="text-align:left;min-height:56px" onclick={() => (open = id)} disabled={id === 'weave' && !project.current}>
      <span class="wicon"><Icon name={icon} size={28} /></span>
      <span class="grow"><strong>{t(`w.${id}` as Key)}</strong>{#if id === 'weave'}<br /><small class="muted">{project.current ? t('w.weaveHint') : t('w.noProject')}</small>{/if}</span>
    </button>
  {/each}
</div>

{#if open === 'weave'}{#await import('./Weaving.svelte') then m}<m.default onclose={() => (open = '')} />{/await}
{:else if open}
  <Sheet title={t(`w.${open}` as Key)} onclose={() => (open = '')}>
    {#if open === 'counters'}<Counters />
    {:else if open === 'calc'}<Calculators />
    {:else if open === 'extras'}<Extras />
    {:else if open === 'inventory'}<Inventory />
    {:else if open === 'swatches'}<Swatches />
    {:else if open === 'catalog'}<Catalog />
    {:else if open === 'templates'}<Templates />
    {:else if open === 'verify'}<Verifier />
    {:else if open === 'account'}<Account />
    {:else if open === 'security'}<Security />
    {:else if open === 'settings'}<SettingsPanel />
    {:else if open === 'help'}<Help />
    {:else}<About />{/if}
  </Sheet>
{/if}
