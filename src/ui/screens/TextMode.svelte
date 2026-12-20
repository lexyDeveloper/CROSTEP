<script lang="ts">
  import { project, update, settings } from '../../services/app.svelte.ts';
  import { parsePattern } from '../../core/notation.ts';
  import { describeRound } from '../../core/describe.ts';
  import { countInstructions } from '../../core/count.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import { nextNumber, renumber } from '../editor.ts';
  import { t, tn } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  let { pieceId, onclose }: { pieceId: string; onclose: () => void } = $props();
  let text = $state('');
  const p = $derived(project.current!);
  const piece = $derived(p.pieces.find((x) => x.id === pieceId)!);
  // 5.6.2: vista previa en vivo con errores localizados línea y columna.
  const result = $derived(
    parsePattern(text, { terminology: p.terminology, colors: p.palette.map((c) => ({ id: c.id, names: [c.alias, c.colorName].filter(Boolean) })), custom: p.customStitches }, nextNumber(piece)),
  );
  const defs = $derived(stitchMap(p.customStitches));
  const opts = $derived({ terminology: p.terminology, lang: settings.lang, palette: p.palette, custom: p.customStitches });
  function add() {
    if (result.errors.length || !result.rounds.length) return;
    const rounds = structuredClone(result.rounds.map((r) => $state.snapshot(r)));
    update((pp) => {
      const q = pp.pieces.find((x) => x.id === pieceId)!;
      q.rounds.push(...(rounds as never[]));
      renumber(q);
    });
    onclose();
  }
</script>

<Sheet title={t('r.textMode')} {onclose}>
  <p class="muted">{t('r.textHint')}</p>
  <textarea bind:value={text} rows="8" spellcheck="false" autocapitalize="none" aria-label={t('r.textMode')} style="font-family:ui-monospace,monospace"></textarea>
  {#each result.errors as e (`${e.line}:${e.column}:${e.code}`)}
    <p class="errtext" role="alert">
      {t('parse.line', { l: e.line, c: e.column, t: e.token ?? e.code })}
      {#if e.suggestion}{t('parse.hint', { s: e.suggestion })}{/if}
    </p>
  {/each}
  {#each result.rounds as r (r.id)}
    <p class="card">{describeRound(r, opts, piece.workType === 'rows')}<br /><small class="muted">{tn('r.count', countInstructions(r.instructions, defs).produced)}</small></p>
  {/each}
  <button class="primary" disabled={result.errors.length > 0 || result.rounds.length === 0} onclick={add}>
    {tn('r.addText', result.rounds.length)}
  </button>
</Sheet>
