<script lang="ts">
  import { db } from '../../adapters/db.ts';
  import { project, setProject, saveNow } from '../../services/app.svelte.ts';
  import { compareVersions, snapshot } from '../../services/projects.ts';
  import { live } from '../live.svelte.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import type { Pattern } from '../../core/types.ts';
  let { onclose }: { onclose: () => void } = $props();
  const id = project.current!.id;
  const rows = live(() => db.snapshots.where('projectId').equals(id).reverse().sortBy('date'), []);
  $effect(() => () => rows.stop());
  let open = $state('');
  const diff = $derived.by(() => {
    const s = rows.value.find((r) => r.id === open);
    return s && project.current ? compareVersions(s.pattern, $state.snapshot(project.current) as Pattern) : null;
  });
  async function restore(p: Pattern) {
    await saveNow();
    await snapshot($state.snapshot(project.current!) as Pattern); // 6.x: restaurar nunca pierde el estado actual
    setProject(structuredClone(p));
    onclose();
  }
</script>

<Sheet title={t('menu.versions')} {onclose}>
  {#if rows.value.length === 0}<p class="empty">{t('ver.empty')}</p>{/if}
  {#each rows.value as r (r.id)}
    <div class="card">
      <strong>{r.name || new Date(r.date).toLocaleString()}</strong>
      <span class="muted">{new Date(r.date).toLocaleString()}</span>
      <div class="row">
        <button onclick={() => (open = open === r.id ? '' : r.id)}>{t('ver.compare')}</button>
        <button class="primary" onclick={() => restore(r.pattern)}>{t('ver.restore')}</button>
      </div>
      {#if open === r.id && diff}
        {#each diff.pieces.filter((x) => x.changed) as x (x.name)}
          <p>{t('ver.diff', { name: x.name, a: x.before, b: x.after })}</p>
        {:else}<p class="muted">{t('ver.same')}</p>{/each}
      {/if}
    </div>
  {/each}
</Sheet>
