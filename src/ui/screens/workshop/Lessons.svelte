<script lang="ts">
  import { openProject, toast, ui, type DesignTab, type Tab } from '../../../services/app.svelte.ts';
  import { findExample, installExample } from '../../../services/example.ts';
  import { t, type Key } from '../../i18n/index.svelte.ts';
  import { LESSONS } from '../../i18n/lessons.ts';
  let { onclose }: { onclose?: () => void } = $props();
  let missing = $state(false);
  $effect(() => { void findExample().then((id) => (missing = !id)); });

  async function go(tab: string, sub: string) {
    const id = await findExample();
    if (!id) { missing = true; return; }
    await openProject(id);
    ui.tab = tab as Tab;
    if (tab === 'design' && sub) ui.designTab = sub as DesignTab;
    if (tab === 'workshop' && sub === 'weave') ui.workshopOpen = 'weave';
    onclose?.();
  }
  async function install() {
    try { await installExample(); missing = false; toast(t('les.installed')); } catch { toast(t('failed'), { error: true }); }
  }
</script>

<h3>{t('les.title')}</h3>
<p class="muted">{t('les.intro')}</p>
{#if missing}
  <p class="notice">{t('les.missing')}</p>
  <button class="primary" onclick={install}>{t('les.install')}</button>
{/if}
{#each LESSONS as [k, tab, sub], i (k)}
  <div class="card lesson">
    <div class="row spread">
      <h4><span class="num">{i + 1}</span> {t(`les.${k}.t` as Key)}</h4>
      <button onclick={() => go(tab, sub)} disabled={missing}>{t('les.try')}</button>
    </div>
    <p>{t(`les.${k}.x` as Key)}</p>
  </div>
{/each}
