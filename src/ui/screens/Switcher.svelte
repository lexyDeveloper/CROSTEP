<script lang="ts">
  import { db } from '../../adapters/db.ts';
  import { openProject, project, ui } from '../../services/app.svelte.ts';
  import { live } from '../live.svelte.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { onclose }: { onclose: () => void } = $props();
  const rows = live(() => db.projects.orderBy('updatedAt').reverse().limit(30).toArray(), []);
  $effect(() => () => rows.stop());
</script>

<Sheet title={t('tab.library')} {onclose}>
  {#each rows.value as r (r.id)}
    <button class:selected={r.id === project.current?.id} onclick={async () => { await openProject(r.id); ui.tab = 'design'; onclose(); }}>{r.title}</button>
  {/each}
  <button onclick={() => { ui.tab = 'library'; onclose(); }}>{t('goLibrary')}</button>
</Sheet>
