<script lang="ts">
  import { reward } from '../../services/reward.svelte.ts';
  import { project, removeProject, saveNow, setProject, adopt, toast, ui } from '../../services/app.svelte.ts';
  import { db } from '../../adapters/db.ts';
  import { snapshot } from '../../services/projects.ts';
  import { duplicatePattern } from '../../core/project.ts';
  import { newId } from '../../core/ids.ts';
  import { mediaOf } from '../../services/projects.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import Versions from './Versions.svelte';
  let { onclose, onweave }: { onclose: () => void; onweave: () => void } = $props();
  let versions = $state(false);
  const p = () => project.current!;
  async function snap() {
    await saveNow();
    await snapshot($state.snapshot(p()) as typeof project.current & object, t('menu.snapshot'));
    reward('save');
    toast(t('snapshotSaved'));
    onclose();
  }
  async function dup() {
    await saveNow();
    const copy = duplicatePattern($state.snapshot(p()) as never, `${p().title} (2)`);
    await adopt(copy, await mediaOf(p()));
    onclose();
  }
  async function tpl() {
    const copy = structuredClone($state.snapshot(p())) as typeof project.current & object;
    await db.templates.put({ id: newId(), type: 'project', name: copy.title, pattern: copy });
    toast(t('templateSaved'));
    onclose();
  }
  async function trash() {
    const id = p().id;
    onclose();
    await removeProject(id, t('undo'), t('trashed'));
    ui.tab = 'library';
  }
  void setProject;
</script>

{#if versions}
  <Versions onclose={() => { versions = false; onclose(); }} />
{:else}
  <Sheet title={p().title} {onclose}>
    <button onclick={onweave}>{t('menu.weave')}</button>
    <button onclick={snap}>{t('menu.snapshot')}</button>
    <button onclick={() => (versions = true)}>{t('menu.versions')}</button>
    <button onclick={dup}>{t('menu.duplicate')}</button>
    <button onclick={tpl}>{t('menu.template')}</button>
    <button class="danger" onclick={trash}>{t('menu.trash')}</button>
  </Sheet>
{/if}
