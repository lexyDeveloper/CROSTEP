<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { onDestroy } from 'svelte';
  import { project, update, toast } from '../../services/app.svelte.ts';
  import { NOTICE_TYPES, type Step } from '../../core/types.ts';
  import { LIMITS } from '../../core/limits.ts';
  import { newId } from '../../core/ids.ts';
  import { cleanText } from '../../core/text.ts';
  import { pickFile } from '../../adapters/files.ts';
  import { processPhoto } from '../../adapters/image.ts';
  import { mediaBytes, storeMedia } from '../../services/projects.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';

  const p = $derived(project.current!);
  // eslint-disable-next-line svelte/prefer-svelte-reactivity -- índice local de una expresión derivada: no se muta después de calcularse
  const urls = new Map<string, string>();
  let version = $state(0);
  async function preview(id: string) {
    if (urls.has(id)) return;
    const b = await mediaBytes(id);
    if (b) { urls.set(id, URL.createObjectURL(new Blob([new Uint8Array(b)], { type: 'image/webp' }))); version++; }
  }
  $effect(() => { for (const m of p.media) void preview(m.id); });
  onDestroy(() => urls.forEach((u) => URL.revokeObjectURL(u)));
  const src = (id?: string) => { void version; return id ? urls.get(id) : undefined; };

  const mod = (id: string, f: (s: Step) => void) => update((q) => { const s = q.steps.find((x) => x.id === id); if (s) f(s); });
  function add() {
    if (p.steps.length >= LIMITS.steps) return;
    update((q) => q.steps.push({ id: newId(), title: '', text: '', notice: 'none' }));
  }
  function move(i: number, d: -1 | 1) {
    update((q) => { const [s] = q.steps.splice(i, 1); q.steps.splice(Math.min(q.steps.length, Math.max(0, i + d)), 0, s!); });
  }
  async function photo(stepId?: string) {
    const f = await pickFile('image/png,image/jpeg,image/webp');
    if (!f) return;
    try {
      if (p.media.length >= LIMITS.media) throw new Error('limit');
      const { bytes, info } = await processPhoto(f.bytes);
      const meta = await storeMedia(p.id, bytes, info, '');
      update((q) => { q.media.push(meta); if (stepId) { const s = q.steps.find((x) => x.id === stepId); if (s) s.mediaRef = meta.id; } });
    } catch {
      toast(t('s.badPhoto'), { error: true });
    }
  }
  const alt = (id: string, v: string) => update((q) => { const m = q.media.find((x) => x.id === id); if (m) m.alt = cleanText(v).slice(0, 200); });
  function dropMedia(id: string) {
    update((q) => { q.media = q.media.filter((m) => m.id !== id); q.steps.forEach((s) => { if (s.mediaRef === id) s.mediaRef = undefined; }); });
  }
</script>

<div class="page">
  <h2>{t('sub.steps')}</h2>
  {#if p.steps.length === 0}<p class="empty">{t('s.empty')}</p>{/if}
  {#each p.steps as s, i (s.id)}
    <div class="card">
      <label class="field">{t('s.title')}<input value={s.title} maxlength="120" onchange={(e) => mod(s.id, (x) => (x.title = cleanText(e.currentTarget.value).slice(0, 120)))} /></label>
      <label class="field">{t('s.text')}<textarea value={s.text} maxlength="4000" onchange={(e) => mod(s.id, (x) => (x.text = cleanText(e.currentTarget.value).slice(0, 4000)))}></textarea></label>
      <label class="field">{t('s.notice')}
        <select value={s.notice} onchange={(e) => mod(s.id, (x) => (x.notice = e.currentTarget.value as never))}>
          {#each NOTICE_TYPES as n (n)}<option value={n}>{t(`notice.${n}` as Key)}</option>{/each}
        </select></label>
      {#if s.mediaRef}
        {#if src(s.mediaRef)}<img class="thumb" src={src(s.mediaRef)} alt={p.media.find((m) => m.id === s.mediaRef)?.alt ?? ''} />{/if}
        <button onclick={() => mod(s.id, (x) => (x.mediaRef = undefined))}>{t('delete')} · {t('s.photo')}</button>
      {:else}
        <button onclick={() => photo(s.id)}>{t('s.addPhoto')}</button>
      {/if}
      <div class="row">
        <button class="icon" disabled={i === 0} onclick={() => move(i, -1)} aria-label={t('r.moveUp')}><Icon name="up" /></button>
        <button class="icon" disabled={i === p.steps.length - 1} onclick={() => move(i, 1)} aria-label={t('r.moveDown')}><Icon name="down" /></button>
        <button class="danger" onclick={() => update((q) => (q.steps = q.steps.filter((x) => x.id !== s.id)))}>{t('delete')}</button>
      </div>
    </div>
  {/each}
  <button class="primary" onclick={add}>＋ {t('s.add')}</button>

  <h3>{t('s.gallery')}</h3>
  <div class="grid">
    {#each p.media as m (m.id)}
      <div class="card">
        {#if src(m.id)}<img class="thumb" src={src(m.id)} alt={m.alt} />{/if}
        <label class="field">{t('s.alt')}<input value={m.alt} maxlength="200" onchange={(e) => alt(m.id, e.currentTarget.value)} /></label>
        <button class="danger" onclick={() => dropMedia(m.id)}>{t('delete')}</button>
      </div>
    {/each}
  </div>
  <button onclick={() => photo()}>{t('s.addPhoto')}</button>
</div>
