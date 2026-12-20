<script lang="ts">
  import { project, update, toast, ui } from '../../services/app.svelte.ts';
  import { WORK_TYPES, START_TYPES } from '../../core/types.ts';
  import { cleanText } from '../../core/text.ts';
  import { duplicatePiece } from '../editor.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { pieceId, onclose }: { pieceId: string; onclose: () => void } = $props();
  const piece = $derived(project.current!.pieces.find((x) => x.id === pieceId));
  const mod = (f: (x: NonNullable<typeof piece>) => void) => update((p) => { const x = p.pieces.find((q) => q.id === pieceId); if (x) f(x); });
  function remove() {
    const p = project.current!;
    const keep = p.pieces.filter((x) => x.id !== pieceId);
    const before = $state.snapshot(p.pieces) as typeof p.pieces;
    update((q) => {
      q.pieces = keep.map((x) => $state.snapshot(x) as never);
      q.joins = q.joins.filter((j) => j.childPiece !== pieceId && j.parentPiece !== pieceId);
      q.placements = q.placements.filter((x) => x.pieceRef !== pieceId);
    });
    ui.pieceId = keep[0]?.id ?? '';
    onclose();
    toast(t('p.deleted'), { action: { label: t('undo'), run: () => update((q) => { q.pieces = before; }) } });
  }
  function dup() {
    update((q) => { const c = duplicatePiece(q, pieceId); if (c) ui.pieceId = c.id; });
    onclose();
  }
</script>

{#if piece}
<Sheet title={t('p.settings')} {onclose}>
  <label class="field">{t('name')}<input value={piece.name} maxlength="80" onchange={(e) => mod((x) => (x.name = cleanText(e.currentTarget.value).slice(0, 80) || x.name))} /></label>
  <div class="cols2">
    <label class="field">{t('p.work')}
      <select value={piece.workType} onchange={(e) => mod((x) => (x.workType = e.currentTarget.value as never))}>
        {#each WORK_TYPES as w (w)}<option value={w}>{t(`work.${w}` as Key)}</option>{/each}
      </select></label>
    <label class="field">{t('p.start')}
      <select value={piece.startType} onchange={(e) => mod((x) => (x.startType = e.currentTarget.value as never))}>
        {#each START_TYPES as w (w)}<option value={w}>{t(`start.${w}` as Key)}</option>{/each}
      </select></label>
    <label class="field">{t('p.color')}
      <select value={piece.startColor} onchange={(e) => mod((x) => (x.startColor = e.currentTarget.value))}>
        {#each project.current!.palette as c (c.id)}<option value={c.id}>{c.alias}</option>{/each}
      </select></label>
    <label class="field">{t('p.quantity')}<input type="number" min="1" max="99" value={piece.quantity} onchange={(e) => mod((x) => (x.quantity = Math.min(99, Math.max(1, Math.round(e.currentTarget.valueAsNumber) || 1))))} /></label>
  </div>
  <label class="check"><input type="checkbox" checked={piece.mirrored} onchange={(e) => mod((x) => (x.mirrored = e.currentTarget.checked))} />{t('p.mirrored')}</label>
  <div class="cols2">
    <label class="field">{t('p.stuffing')}<input type="number" min="0" max="5000" value={piece.stuffing.grams} onchange={(e) => mod((x) => (x.stuffing.grams = Math.max(0, e.currentTarget.valueAsNumber || 0)))} /></label>
    <label class="field">{t('p.stuffWhen')}<input value={piece.stuffing.when} maxlength="120" onchange={(e) => mod((x) => (x.stuffing.when = cleanText(e.currentTarget.value).slice(0, 120)))} /></label>
  </div>
  <label class="field">{t('p.notes')}<textarea value={piece.notes} maxlength="4000" onchange={(e) => mod((x) => (x.notes = cleanText(e.currentTarget.value).slice(0, 4000)))}></textarea></label>
  <div class="row">
    <button onclick={dup}>{t('duplicate')}</button>
    <button class="danger" onclick={remove}>{t('delete')}</button>
  </div>
</Sheet>
{/if}
