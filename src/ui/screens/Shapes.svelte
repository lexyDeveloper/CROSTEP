<script lang="ts">
  import { project, update } from '../../services/app.svelte.ts';
  import { SHAPES, generateShape, stitchSize, type Shape } from '../../core/shapes.ts';
  import { pieceTotals } from '../../core/count.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import { nextNumber, renumber } from '../editor.ts';
  import { newId } from '../../core/ids.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import type { Piece } from '../../core/types.ts';
  let { pieceId, onclose }: { pieceId: string; onclose: () => void } = $props();
  let shape = $state<Shape>('sphere');
  let d = $state(60);
  let h = $state(60);
  const p = $derived(project.current!);
  const piece = $derived(p.pieces.find((x) => x.id === pieceId)!);
  const proposal = $derived(generateShape({ shape, diameterMm: d, heightMm: h, lengthMm: h, diameter2Mm: d * 0.7 }, p.gauge, piece.startColor));
  const stats = $derived.by(() => {
    const tmp = { rounds: proposal.rounds } as Piece;
    const x = pieceTotals(tmp, stitchMap());
    const { a } = stitchSize(p.gauge);
    return { r: x.rounds, s: x.stitches, h: Math.round(x.rounds * a) };
  });
  function append() {
    const rounds = proposal.rounds.map((r) => ({ ...r, id: newId() }));
    update((pp) => {
      const q = pp.pieces.find((x) => x.id === pieceId)!;
      const first = nextNumber(q) === 1;
      if (first) { q.workType = proposal.workType; q.startType = proposal.startType; }
      q.rounds.push(...rounds);
      renumber(q);
    });
    onclose();
  }
</script>

<Sheet title={t('r.shapes')} {onclose}>
  <div class="chips wrap">
    {#each SHAPES as s (s)}<button aria-pressed={shape === s} onclick={() => (shape = s)}>{t(`shape.${s}` as Key)}</button>{/each}
  </div>
  <label class="field">{t('shape.width')}<input type="number" min="10" max="600" bind:value={d} /></label>
  <label class="field">{t('shape.height')}<input type="number" min="10" max="600" bind:value={h} /></label>
  <p class="notice">{t('shape.preview', { r: stats.r, s: stats.s, w: d, h: stats.h })}</p>
  <button class="primary" onclick={append}>{t('shape.append')}</button>
</Sheet>
