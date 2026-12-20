<script lang="ts">
  import { db } from '../../adapters/db.ts';
  import { purge, restoreProject } from '../../services/projects.ts';
  import { live } from '../live.svelte.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { onclose }: { onclose: () => void } = $props();
  const rows = live(() => db.trash.toArray(), []);
  $effect(() => () => rows.stop());
  let confirm = $state('');
</script>

<Sheet title={t('lib.trash')} {onclose}>
  <p class="muted">{t('trash.note')}</p>
  {#if rows.value.length === 0}<p class="empty">{t('trash.empty')}</p>{/if}
  {#each rows.value as r (r.id)}
    <div class="card">
      <strong>{r.record.title}</strong>
      {#if confirm === r.id}
        <p class="errtext">{t('confirm.purge', { name: r.record.title })}</p>
        <div class="row">
          <button class="danger" onclick={() => purge(r.id)}>{t('trash.purge')}</button>
          <button onclick={() => (confirm = '')}>{t('cancel')}</button>
        </div>
      {:else}
        <div class="row">
          <button class="primary" onclick={() => restoreProject(r.id)}>{t('trash.restore')}</button>
          <button class="danger" onclick={() => (confirm = r.id)}>{t('trash.purge')}</button>
        </div>
      {/if}
    </div>
  {/each}
</Sheet>
