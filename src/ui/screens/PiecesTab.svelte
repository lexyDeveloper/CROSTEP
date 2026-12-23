<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, update, ui, toast, settings } from '../../services/app.svelte.ts';
  import { STITCHES, stitchMap, STITCH_CATEGORIES, type StitchCategory } from '../../core/catalog.ts';
  import { countInstructions, pieceTotals, flattenRound } from '../../core/count.ts';
  import { describeInstructions, describeRound, roundLabel } from '../../core/describe.ts';
  import { suggestNext } from '../../core/shapes.ts';
  import { validatePattern } from '../../core/validate.ts';
  import { newPiece } from '../../core/project.ts';
  import { colorToHex } from '../../core/text.ts';
  import { stitchInstr } from '../../core/count.ts';
  import { ACTIONS, LOOPS, type ActionId, type Instruction, type Loop, type Round } from '../../core/types.ts';
  import { cloneInstructions, duplicateRound, insertRound, makeRound, moveRound, nextNumber, removeRound, renumber } from '../editor.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Stitch from '../components/Stitch.svelte';
  import Stepper from '../components/Stepper.svelte';
  import Shortcuts from '../components/Shortcuts.svelte';
  import RoundRow from './RoundRow.svelte';
  import { getPref, setPref } from '../../services/prefs.ts';
  import RoundActions from './RoundActions.svelte';
  import PieceSettings from './PieceSettings.svelte';
  import TextMode from './TextMode.svelte';
  import Shapes from './Shapes.svelte';
  import Chart from './Chart.svelte';
  import { newId } from '../../core/ids.ts';

  const p = $derived(project.current!);
  const defs = $derived(stitchMap(p.customStitches));
  const piece = $derived(p.pieces.find((x) => x.id === ui.pieceId) ?? p.pieces[0]);
  const opts = $derived({ terminology: p.terminology, lang: settings.lang, palette: p.palette, custom: p.customStitches });

  // Borrador de la vuelta en captura (5.6.1)
  let seq = $state<Instruction[]>([]);
  let n = $state(1);
  let note = $state('');
  let expected = $state(0);
  let until = $state(0);
  let editing = $state('');
  let category = $state<'all' | StitchCategory>('all');
  let sheet = $state<'' | 'settings' | 'text' | 'shapes' | 'chart' | 'actions'>('');
  let actionRound = $state('');
  let groupRepeat = $state(2);
  let panel = $state(46);
  // Lista de vueltas plegable: se recuerda la preferencia para no robar media pantalla a los puntos.
  let rollOpen = $state(true);
  void getPref<boolean>('rollOpen').then((v) => { if (v === false) rollOpen = false; });
  function toggleRoll(): void {
    rollOpen = !rollOpen;
    setPref('rollOpen', rollOpen);
  }

  const usage = $derived.by(() => {
    const m = new Map<string, number>();
    for (const x of p.pieces) for (const r of x.rounds) walk(r.instructions, m);
    return m;
  });
  function walk(items: readonly Instruction[], m: Map<string, number>) {
    for (const it of items) {
      if (it.kind === 'group') walk(it.items, m);
      else if (it.kind === 'stitch') m.set(it.stitchId, (m.get(it.stitchId) ?? 0) + it.count);
    }
  }
  const catalog = $derived(
    [...stitchMap(p.customStitches).values()]
      .filter((s) => category === 'all' || s.category === category)
      .sort((a, b) => (usage.get(b.id) ?? 0) - (usage.get(a.id) ?? 0) || STITCHES.indexOf(a) - STITCHES.indexOf(b)),
  );
  const issues = $derived(validatePattern(p));
  const byRound = $derived(new Map(issues.filter((i) => i.roundId).map((i) => [i.roundId!, i])));
  const totals = $derived(piece ? pieceTotals(piece, defs) : { rounds: 0, stitches: 0, lastCount: 0 });
  const pieceIssues = $derived(piece ? issues.filter((i) => i.pieceId === piece.id && i.severity !== 'info') : []);
  const pieceWarn = $derived(piece ? issues.filter((i) => i.pieceId === piece.id && i.severity !== 'info').length : 0);
  const suggestion = $derived(piece && !editing ? suggestNext(piece) : null);
  const draftCount = $derived(countInstructions(seq, defs));
  const colorOf = (id: string) => colorToHex(p.palette.find((c) => c.id === id)?.color ?? 0x888888);

  /** Color vigente al llegar a cada vuelta, para mostrarlo en la barra lateral. */
  const colorAt = $derived.by(() => {
    // eslint-disable-next-line svelte/prefer-svelte-reactivity -- índice local de una expresión derivada: no se muta después de calcularse
    const out = new Map<string, string>();
    if (!piece) return out;
    let c = piece.startColor;
    for (const r of piece.rounds) { out.set(r.id, c); c = flattenRound(r, c).endColor; }
    return out;
  });
  const endColor = $derived(piece ? flattenRound(piece.rounds.at(-1) ?? { id: '', number: 0, instructions: [], note: '', turnChain: 0, direction: 'rs' }, [...colorAt.values()].at(-1) ?? piece.startColor).endColor : '');
  const issueText = (r: Round) => {
    const i = byRound.get(r.id);
    return i ? t(i.code as Key, i.params) : '';
  };
  const label = (r: Round) => roundLabel(r, settings.lang, piece?.workType === 'rows');
  const sname = (id: string) => defs.get(id)?.terms[p.terminology].abbr ?? id;

  /** Lado por el que se tejen los siguientes puntos (ambas hebras, solo la trasera o solo la delantera). */
  let side = $state<Loop>('both');
  function addStitch(id: string) {
    seq.push(stitchInstr(id, n, { loop: side }));
    n = 1;
  }
  /** Aplica el lado elegido a TODOS los puntos de la vuelta en captura (también dentro de grupos). */
  function applySide(items: Instruction[]): void {
    for (const it of items) {
      if (it.kind === 'group') applySide(it.items);
      else if (it.kind === 'stitch') it.loop = side;
    }
  }
  function sideAll() { applySide(seq); toast(t('sc.sideAllDone')); }
  /** Total de la vuelta anterior a la que se está armando: a ese número se busca llegar. */
  const prevCount = $derived.by(() => {
    if (!piece) return 0;
    const i = editing ? piece.rounds.findIndex((r) => r.id === editing) : piece.rounds.length;
    return i > 0 ? countInstructions(piece.rounds[i - 1]!.instructions, defs).produced : 0;
  });
  function startRing(count: number) {
    if (!piece) return;
    const pid = piece.id;
    update((pp) => {
      const target = pp.pieces.find((x) => x.id === pid)!;
      target.startType = 'magicRing';
      if (!target.rounds.length) insertRound(target, makeRound(target, [stitchInstr('sc', count, { placement: 'ring' })]));
    });
    navigator.vibrate?.(15);
  }
  function addAction(id: ActionId) {
    seq.push({ kind: 'action', actionId: id });
  }
  /** Un solo toque: el cambio de color se inserta aquí y sigue valiendo en los puntos y vueltas siguientes. */
  function changeColor(id: string) {
    seq.push({ kind: 'action', actionId: 'color', colorRef: id });
  }
  /** Color que estará activo al final de lo que se está armando (marca la muestra vigente). */
  const draftColor = $derived.by(() => {
    const start = editing ? (colorAt.get(editing) ?? piece?.startColor ?? '') : endColor || piece?.startColor || '';
    return flattenRound({ id: '', number: 0, instructions: seq, note: '', turnChain: 0, direction: 'rs' }, start, 5000).endColor;
  });
  let lastK = $state(2);
  /** Agrupa solo los últimos K elementos: permite grupos dentro de grupos, p. ej. ((2 pb, 1 aum) ×3, 1 pb) ×4. */
  function groupLast() {
    const k = Math.min(Math.max(1, lastK), seq.length);
    if (!seq.length) return;
    const tail = cloneInstructions(seq.slice(-k));
    seq = [...seq.slice(0, seq.length - k), { kind: 'group', repeat: Math.min(999, Math.max(2, groupRepeat)), items: tail }];
  }
  /** Deshace un grupo: sus elementos vuelven a la secuencia en el mismo lugar. */
  function ungroup(i: number) {
    const g = seq[i];
    if (g?.kind !== 'group') return;
    seq = [...seq.slice(0, i), ...cloneInstructions(g.items), ...seq.slice(i + 1)];
  }
  const draftText = $derived(seq.length ? describeInstructions(seq, opts) : '');
  function groupAll() {
    if (!seq.length) return;
    seq = [{ kind: 'group', repeat: Math.min(999, Math.max(2, groupRepeat)), items: cloneInstructions(seq) }];
  }
  function reset() { seq = []; n = 1; note = ''; expected = 0; until = 0; editing = ''; }

  function loadRound(r: Round) {
    editing = r.id; seq = cloneInstructions(r.instructions); note = r.note; expected = r.expectedCount ?? 0;
    until = r.numberEnd ?? 0; n = 1;
  }
  function save(duplicate = false) {
    if (!piece || !seq.length) return;
    const instructions = cloneInstructions(seq);
    const extra = { note, expectedCount: expected > 0 ? expected : undefined };
    const pid = piece.id;
    update((pp) => {
      const target = pp.pieces.find((x) => x.id === pid)!;
      if (editing) {
        const r = target.rounds.find((x) => x.id === editing);
        if (r) {
          r.instructions = instructions; r.note = note; r.expectedCount = extra.expectedCount;
          r.numberEnd = until > r.number ? until : undefined;
          renumber(target);
        }
      } else {
        const r = makeRound(target, instructions, extra);
        if (until > r.number) r.numberEnd = until;
        insertRound(target, r);
      }
    });
    if (duplicate) { editing = ''; until = 0; note = ''; } else reset();
    navigator.vibrate?.(15);
  }
  function applySuggestion() {
    if (!piece || !suggestion) return;
    const pid = piece.id, s = suggestion;
    update((pp) => insertRound(pp.pieces.find((x) => x.id === pid)!, { ...s, id: newId(), number: nextNumber(pp.pieces.find((x) => x.id === pid)!) }));
  }
  function del(id: string) {
    if (!piece) return;
    const pid = piece.id;
    const before = $state.snapshot(piece.rounds) as Round[];
    update((pp) => removeRound(pp.pieces.find((x) => x.id === pid)!, id));
    if (editing === id) reset();
    toast(t('r.deleted'), { action: { label: t('undo'), run: () => update((pp) => { const q = pp.pieces.find((x) => x.id === pid); if (q) { q.rounds = before; } }) } });
  }
  function dup(id: string) {
    if (!piece) return;
    const pid = piece.id;
    update((pp) => duplicateRound(pp.pieces.find((x) => x.id === pid)!, id));
    toast(t('r.duplicated'));
  }
  function move(id: string, d: -1 | 1) {
    const pid = piece!.id;
    update((pp) => moveRound(pp.pieces.find((x) => x.id === pid)!, id, d));
  }
  function addPiece() {
    update((pp) => {
      const q = newPiece(t('p.defaultName', { n: pp.pieces.length + 1 }), pp.palette[0]?.id ?? '');
      pp.pieces.push(q);
      ui.pieceId = q.id;
    });
    reset();
  }
  $effect(() => { void piece?.id; reset(); });
  const tags: Key[] = ['tag.mark', 'tag.eyes', 'tag.stuff', 'tag.tail'];
  const cats: ('all' | StitchCategory)[] = ['all', ...STITCH_CATEGORIES.filter((c) => c !== 'personalizado' || p.customStitches.length > 0)];
</script>

{#if !piece}
  <div class="empty">
    <p>{t('r.empty')}</p>
    <button class="primary" onclick={addPiece}>{t('p.add')}</button>
  </div>
{:else}
  <div class="editor" class:folded={!rollOpen} style:--panel="{panel}%">
    <div class="strip">
      <div class="tabs" role="tablist" aria-label={t('sub.pieces')}>
        {#each p.pieces as x (x.id)}
          <button role="tab" aria-selected={x.id === piece.id} onclick={() => (ui.pieceId = x.id)}>{x.name}</button>
        {/each}
      </div>
      <button onclick={addPiece} aria-label={t('p.add')}>＋</button>
      <button class="icon" onclick={() => (sheet = 'settings')} aria-label={t('p.settings')}><Icon name="settings" /></button>
    </div>
    <div class="summary">
    <div class="row spread">
      <span class="muted">{t('p.summary', { r: totals.rounds, s: totals.stitches, l: totals.lastCount })}</span>
      <span class="row">
        <button class="icon" onclick={toggleRoll} aria-expanded={rollOpen} aria-controls="rounds-list" aria-label={rollOpen ? t('r.hideRounds') : t('r.showRounds')}><Icon name={rollOpen ? 'up' : 'down'} /></button>
        <button class="icon" onclick={() => (sheet = 'chart')} aria-label={t('r.chart')}><Icon name="grid" /></button>
        <button class="icon" onclick={() => (sheet = 'shapes')} aria-label={t('r.shapes')}><Icon name="shapes" /></button>
        <button class="icon" onclick={() => (sheet = 'text')} aria-label={t('r.textMode')}>Aa</button>
      </span>
    </div>
    {#if pieceWarn > 0}
      <details class="warnbox">
        <summary class="errtext"><Icon name="warn" size={16} /> {t(pieceWarn === 1 ? 'p.warnN' : 'p.warnNs', { n: pieceWarn })}</summary>
        <ul>
          {#each pieceIssues as i, k (k)}
            <li>{#if i.roundId}<strong>{label(piece.rounds.find((r) => r.id === i.roundId) ?? piece.rounds[0]!)}:</strong>{:else}<strong>{t('p.warnPiece')}:</strong>{/if} {t(i.code as Key, i.params)}</li>
          {/each}
        </ul>
      </details>
    {/if}
    </div>

    {#if !rollOpen}
      <button class="foldbar" onclick={toggleRoll} aria-expanded="false" aria-controls="rounds-list">
        <Icon name="down" size={18} />
        <span class="grow">{#if piece.rounds.length}{t('r.showRoundsN', { n: piece.rounds.length })} · <span class="muted">{label(piece.rounds[piece.rounds.length - 1]!)}: {describeInstructions(piece.rounds[piece.rounds.length - 1]!.instructions, { ...opts, color: colorAt.get(piece.rounds[piece.rounds.length - 1]!.id) })}</span>{:else}{t('r.empty')}{/if}</span>
      </button>
    {:else}
    <div class="rounds" id="rounds-list" role="list" aria-label={t('sub.pieces')}>
      {#if piece.rounds.length === 0}<p class="empty">{t('r.empty')}</p>{/if}
      {#each piece.rounds as r (r.id)}
        <div role="listitem" class="li"><RoundRow
          label={label(r)}
          text={describeInstructions(r.instructions, { ...opts, color: colorAt.get(r.id) })}
          count={countInstructions(r.instructions, defs).produced}
          warn={issueText(r)}
          color={colorOf(colorAt.get(r.id) ?? '')}
          selected={editing === r.id}
          onedit={() => loadRound(r)}
          onactions={() => { actionRound = r.id; sheet = 'actions'; }}
          ondelete={() => del(r.id)}
          onduplicate={() => dup(r.id)} /></div>
      {/each}
    </div>
    {/if}

    <section class="panel" aria-label={t('r.sequence')}>
      {#if suggestion}
        <div class="notice row spread">
          <span>{t('r.suggest', { text: describeRound(suggestion, { ...opts, color: endColor }, piece.workType === 'rows') })}</span>
          <button class="primary" onclick={applySuggestion}>{t('apply')}</button>
        </div>
      {/if}

      <Shortcuts first={piece.rounds.length === 0 && !editing} produced={draftCount.produced} target={expected > 0 ? expected : prevCount}
        onadd={(items) => { seq = [...seq, ...cloneInstructions(items)]; }} onring={startRing} />

      <div class="sideRow" role="group" aria-label={t('sc.side')}>
        <span class="muted">{t('sc.side')}</span>
        <div class="chips">
          {#each LOOPS as l (l)}<button class:current={side === l} aria-pressed={side === l} onclick={() => (side = l)}>{t(`loop.${l}` as Key)}</button>{/each}
          <button disabled={!seq.length} onclick={sideAll}>{t('sc.sideAll')}</button>
        </div>
        {#if side !== 'both'}<p class="muted">{t('sc.sideHint')}</p>{/if}
      </div>

      <div class="chips" role="tablist">
        {#each cats as c (c)}<button role="tab" aria-selected={category === c} onclick={() => (category = c)}>{t(`scat.${c}` as Key)}</button>{/each}
      </div>
      <div class="stitches">
        {#each catalog as s (s.id)}
          <button onclick={() => addStitch(s.id)} aria-label="{s.terms[p.terminology].abbr}: {s.terms[p.terminology].name} ×{n}">
            <Stitch symbol={s.symbol} /><span>{s.terms[p.terminology].abbr}</span>
          </button>
        {/each}
      </div>

      <div class="row">
        <div class="grow"><Stepper bind:value={n} label={t('r.times')} min={1} max={999} /></div>
        <div class="grow"><Stepper bind:value={groupRepeat} label={t('r.repeat')} min={2} max={999} /></div>
      </div>

      <div class="seq" aria-live="polite" aria-label={t('r.sequence')}>
        {#if seq.length === 0}<span class="muted">{t('r.seqEmpty')}</span>{/if}
        {#each seq as it, i (i)}
          {#if it.kind === 'group'}<button class="ghost" onclick={() => ungroup(i)} aria-label={t('r.ungroup')} title={t('r.ungroup')}>⤢</button>{/if}
          <button onclick={() => seq.splice(i, 1)} aria-label="{t('delete')}">
            {it.kind === 'stitch' ? `${it.count} ${sname(it.stitchId)}${it.loop !== 'both' ? ` · ${t(`loop.${it.loop}` as Key)}` : ''}` : it.kind === 'action' ? (it.actionId === 'color' ? t('r.changeTo', { name: p.palette.find((c) => c.id === it.colorRef)?.alias ?? '' }) : t(`act.${it.actionId}` as Key)) : `( ${describeInstructions(it.items, opts)} ) ×${it.repeat}`} <Icon name="close" size={18} />
          </button>
        {/each}
        {#if seq.length}<button onclick={groupAll}>{t('r.group')}</button>{/if}
      </div>
      {#if draftText}<p class="draft" aria-live="polite">{t('r.draft', { text: draftText })}</p>{/if}
      {#if seq.length > 1}
        <div class="row">
          <div class="grow"><Stepper bind:value={lastK} label={t('r.lastK')} min={1} max={Math.max(1, seq.length)} /></div>
          <button class="grow" onclick={groupLast}>{t('r.groupLast', { k: Math.min(lastK, seq.length), n: groupRepeat })}</button>
        </div>
      {/if}
      <p class="muted" aria-live="polite">{t('r.count', { n: draftCount.produced }).split('|')[draftCount.produced === 1 ? 0 : 1] ?? ''}</p>

      {#if p.palette.length > 1}
        <div class="colorrow" role="group" aria-label={t('r.color')}>
          <span class="muted">{t('r.colorHint')}</span>
          <div class="chips">
            {#each p.palette as c (c.id)}
              <button class="colorbtn" class:current={c.id === draftColor} aria-pressed={c.id === draftColor} onclick={() => changeColor(c.id)}
                aria-label={t('r.changeTo', { name: c.alias })}>
                <span class="swatch" style="background:{colorToHex(c.color)}"></span>{c.alias}
              </button>
            {/each}
          </div>
        </div>
      {/if}
      <div class="row">
        <label class="field grow">{t('r.action')}
          <select onchange={(e) => { if (e.currentTarget.value) addAction(e.currentTarget.value as ActionId); e.currentTarget.value = ''; }}>
            <option value=""></option>
            {#each ACTIONS.filter((x) => x !== 'color') as a (a)}<option value={a}>{t(`act.${a}` as Key)}</option>{/each}
          </select>
        </label>
      </div>
      <div class="chips">
        {#each tags as k (k)}<button onclick={() => (note = note ? `${note}; ${t(k)}` : t(k))}>{t(k)}</button>{/each}
      </div>
      <label class="field">{t('r.note')}<input bind:value={note} maxlength="200" /></label>
      <div class="cols2">
        <label class="field">{t('r.expected')}<input type="number" min="0" max="5000" bind:value={expected} /></label>
        <label class="field">{t('r.until')}<input type="number" min="0" max="2000" bind:value={until} /></label>
      </div>

      <div class="saverow">
        <button class="primary" disabled={!seq.length} onclick={() => save(false)}>{editing ? t('r.update') : t('r.saveRound')}</button>
        <button disabled={!seq.length} onclick={() => save(true)}>{t('r.saveDup')}</button>
        {#if editing}<button onclick={reset}>{t('cancel')}</button>{/if}
      </div>
    </section>
  </div>
{/if}

{#if sheet === 'settings' && piece}<PieceSettings pieceId={piece.id} onclose={() => (sheet = '')} />{/if}
{#if sheet === 'text' && piece}<TextMode pieceId={piece.id} onclose={() => (sheet = '')} />{/if}
{#if sheet === 'shapes' && piece}<Shapes pieceId={piece.id} onclose={() => (sheet = '')} />{/if}
{#if sheet === 'chart' && piece}<Chart pieceId={piece.id} onclose={() => (sheet = '')} />{/if}
{#if sheet === 'actions'}
  <RoundActions onclose={() => (sheet = '')} onmove={(d) => move(actionRound, d)} ondup={() => dup(actionRound)} ondel={() => del(actionRound)} />
{/if}
