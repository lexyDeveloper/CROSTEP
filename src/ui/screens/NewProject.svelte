<script lang="ts">
  import { adopt, createProject, profile, settings } from '../../services/app.svelte.ts';
  import { db } from '../../adapters/db.ts';
  import { newPattern, fromTemplate, TEMPLATES, duplicatePattern, type TemplateId } from '../../core/project.ts';
  import { hexToColor, colorToHex } from '../../core/text.ts';
  import { live } from '../live.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { onclose }: { onclose: () => void } = $props();
  let title = $state(t('new.defaultTitle'));
  let color = $state('#d9668c');
  let busy = $state(false);
  const own = live(() => db.templates.where('type').equals('project').toArray(), []);
  $effect(() => () => own.stop());

  async function create(tpl?: TemplateId) {
    if (busy) return;
    busy = true;
    const me = await profile();
    let p = newPattern({ title, author: me, language: settings.lang, terminology: settings.terminology, color: hexToColor(color) ?? 0xd9668c });
    if (tpl) p = fromTemplate(tpl, p, (k) => t(`tpl.${k}` as Key));
    await createProject(p);
    onclose();
  }
  async function fromOwn(id: string) {
    const rec = own.value.find((x) => x.id === id);
    if (!rec?.pattern) return;
    await adopt(duplicatePattern(rec.pattern, title), {});
    onclose();
  }
  void colorToHex;
</script>

<Sheet title={t('lib.new')} {onclose}>
  <label class="field">{t('new.title')}<input bind:value={title} maxlength="120" /></label>
  <label class="field">{t('new.color')}<input type="color" bind:value={color} /></label>
  <button class="primary" disabled={busy} onclick={() => create()}>{t('new.blank')}</button>
  <h3>{t('new.template')}</h3>
  <div class="chips wrap">
    {#each TEMPLATES as id (id)}<button disabled={busy} onclick={() => create(id)}>{t(`tpl.${id}` as Key)}</button>{/each}
  </div>
  {#if own.value.length}
    <h3>{t('new.own')}</h3>
    <div class="chips wrap">{#each own.value as r (r.id)}<button onclick={() => fromOwn(r.id)}>{r.name}</button>{/each}</div>
  {/if}
</Sheet>
