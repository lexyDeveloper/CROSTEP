<script lang="ts">
  import { project, settings } from '../../services/app.svelte.ts';
  import { flattenRound, roundSpan } from '../../core/count.ts';
  import { symbolPath } from '../../core/symbols.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import { colorToHex } from '../../core/text.ts';
  import { roundLabel } from '../../core/describe.ts';
  import { t } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { pieceId, onclose }: { pieceId: string; onclose: () => void } = $props();
  const p = $derived(project.current!);
  const piece = $derived(p.pieces.find((x) => x.id === pieceId)!);
  const defs = $derived(stitchMap(p.customStitches));
  const CELL = 28, LABEL = 44, MAXC = 120;
  // P08: esquema gráfico; las vueltas largas se recortan al dibujar, nunca en los datos.
  const rows = $derived.by(() => {
    let color = piece.startColor;
    return piece.rounds.map((r) => {
      const f = flattenRound(r, color, MAXC + 1);
      color = f.endColor;
      return { r, list: f.list.slice(0, MAXC), cut: f.list.length > MAXC };
    });
  });
  const width = $derived(LABEL + Math.max(1, ...rows.map((x) => x.list.length)) * CELL + 8);
  const hex = (id: string) => colorToHex(p.palette.find((c) => c.id === id)?.color ?? 0x888888);
</script>

<Sheet title={t('r.chart')} {onclose}>
  <div class="chart">
    <svg {width} height={rows.length * CELL + 8} role="img" aria-label={t('r.chart')} style="color:var(--ink)">
      {#each rows as row, y (row.r.id)}
        <text x="2" y={y * CELL + 20} font-size="11" fill="currentColor">{roundLabel(row.r, settings.lang)}{roundSpan(row.r) > 1 ? '' : ''}</text>
        {#each row.list as s, x (x)}
          <g transform="translate({LABEL + x * CELL} {y * CELL + 2}) scale(0.85)" style="color:{hex(s.color)}">
            <rect width="28" height="28" fill="none" />
            <path d={symbolPath(defs.get(s.stitchId)?.symbol ?? 'custom')} fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />
          </g>
        {/each}
        {#if row.cut}<text x={LABEL + MAXC * CELL} y={y * CELL + 20} fill="currentColor">…</text>{/if}
      {/each}
    </svg>
  </div>
</Sheet>
