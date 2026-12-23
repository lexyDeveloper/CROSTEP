<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, ui } from '../../services/app.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import Counters from './workshop/Counters.svelte';
  import Extras from './workshop/Extras.svelte';
  import Tapestry from './workshop/Tapestry.svelte';
  import Intro from '../components/Intro.svelte';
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
    ['weave', 'yarn'], ['counters', 'counter'], ['calc', 'calc'], ['tapestry', 'grid'], ['extras', 'palette'], ['inventory', 'spool'], ['swatches', 'ruler'], ['catalog', 'book'], ['templates', 'folder'],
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
    <svelte:boundary onerror={(e) => console.warn('workshop', e)}>
      {#if open === 'counters'}<Intro id="counters" /><Counters />
      {:else if open === 'calc'}<Intro id="calc" /><Calculators />
      {:else if open === 'tapestry'}<Tapestry />
      {:else if open === 'extras'}<Extras />
      {:else if open === 'inventory'}<Intro id="inventory" /><Inventory />
      {:else if open === 'swatches'}<Intro id="swatches" /><Swatches />
      {:else if open === 'catalog'}<Intro id="catalog" /><Catalog />
      {:else if open === 'templates'}<Intro id="templates" /><Templates />
      {:else if open === 'verify'}<Intro id="verify" /><Verifier />
      {:else if open === 'account'}<Intro id="account" /><Account />
      {:else if open === 'security'}<Intro id="security" /><Security />
      {:else if open === 'settings'}<SettingsPanel />
      {:else if open === 'help'}<Help />
      {:else}<About />{/if}
      {#snippet failed(error, reset)}
        <div class="card" role="alert">
          <p><strong>{t('wi.failed')}</strong></p>
          <p class="muted">{String((error as Error)?.message ?? error).slice(0, 160)}</p>
          <button onclick={reset}>{t('wi.retry')}</button>
        </div>
      {/snippet}
    </svelte:boundary>
  </Sheet>
{/if}
