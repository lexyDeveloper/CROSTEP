<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { onDestroy, onMount } from 'svelte';
  import { project, settings } from '../../services/app.svelte.ts';
  import { db } from '../../adapters/db.ts';
  import { Native, isNative, keepAwake } from '../../adapters/platform.ts';
  import { describeRound } from '../../core/describe.ts';
  import { countInstructions, flattenRound } from '../../core/count.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import { t } from '../i18n/index.svelte.ts';
  import { reward } from '../../services/reward.svelte.ts';
  import { pushBack } from '../../services/back.ts';
  import { getPref, setPref } from '../../services/prefs.ts';
  import Stitch from '../components/Stitch.svelte';
  import Stepper from '../components/Stepper.svelte';
  import { colorToHex } from '../../core/text.ts';
  import type { Key } from '../i18n/index.svelte.ts';

  let { onclose }: { onclose: () => void } = $props();
  const p = $derived(project.current!);
  const defs = $derived(stitchMap(p.customStitches));
  const opts = $derived({ terminology: p.terminology, lang: settings.lang, palette: p.palette, custom: p.customStitches });
  const pieces = $derived(p.pieces.filter((x) => x.rounds.length > 0));
  let pieceId = $state('');
  let index = $state(0);
  let stitches = $state(0);
  let seconds = $state(0);
  let paused = $state(false);
  let alertText = $state('');
  let pieceDone = $state(false);
  const piece = $derived(pieces.find((x) => x.id === pieceId));
  const round = $derived(piece?.rounds[index]);
  const next = $derived(piece?.rounds[index + 1]);
  const total = $derived(round ? countInstructions(round.instructions, defs).produced : 0);
  const finished = $derived(!!piece && index >= piece.rounds.length - 1 && total > 0 && stitches >= total);
  const startColor = $derived.by(() => {
    if (!piece) return '';
    let c = piece.startColor;
    for (let i = 0; i < index; i++) c = flattenRound(piece.rounds[i]!, c).endColor;
    return c;
  });
  const changesColor = $derived(!!round && flattenRound(round, startColor).endColor !== startColor);
  const stuffNow = $derived(!!piece && piece.stuffing.grams > 0 && !!round && (piece.stuffing.when.match(/\d+/g) ?? ([] as string[])).includes(String(round.number)));
  const percent = $derived(piece ? Math.round(((index + (total ? Math.min(stitches, total) / total : 0)) / piece.rounds.length) * 100) : 0);
  // El punto que toca ahora (en vez de la vista previa de la vuelta siguiente): símbolo, nombre, lado y color.
  const flat = $derived(round ? flattenRound(round, startColor, 5000) : null);
  const current = $derived(flat && stitches < flat.list.length ? flat.list[stitches] : undefined);
  const currentDef = $derived(current ? defs.get(current.stitchId) : undefined);
  const currentColor = $derived(current ? p.palette.find((c) => c.id === current.color) : undefined);

  // Ritmo: cada cuántos segundos avanza solo un punto. "manual" = solo al tocar.
  const PACES = { veryslow: 6, slow: 4, mid: 2.5, fast: 1.5, pro: 0.9 } as const;
  type Pace = keyof typeof PACES | 'manual' | 'custom';
  let pace = $state<Pace>('mid');
  let customSec = $state(3);
  void getPref<Pace>('weavePace').then((v) => { if (v) pace = v; });
  void getPref<number>('weaveCustom').then((v) => { if (v) customSec = v; });
  const setPace = (v: Pace) => { pace = v; setPref('weavePace', v); };
  const stepMs = $derived(pace === 'manual' ? 0 : (pace === 'custom' ? customSec : PACES[pace]) * 1000);
  $effect(() => {
    // Un solo temporizador por punto: tocar a mano lo reinicia; en pausa o al cerrar la vuelta se detiene.
    void [stitches, index, pieceId];
    if (paused || !stepMs || !round || stitches >= total || pieceDone && finished) return;
    const id = setTimeout(() => plus(), stepMs);
    return () => clearTimeout(id);
  });
  const text = $derived(round ? describeRound(round, { ...opts, color: startColor }, piece!.workType === 'rows') : '');
  const mmss = (s: number) => `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
  const buzz = (ms = 25) => { try { if (!settings.reducedMotion) navigator.vibrate?.(ms); } catch { /* sin vibración */ } };

  async function load(id: string) {
    pieceId = id;
    const rec = await db.progress.get([p.id, id]);
    index = Math.min(rec?.index ?? 0, (pieces.find((x) => x.id === id)?.rounds.length ?? 1) - 1);
    stitches = rec?.stitches ?? 0;
    seconds = rec?.seconds ?? 0;
    pieceDone = !!rec?.done;
  }
  let dirty = false;
  async function save() {
    if (!piece || !dirty) return;
    dirty = false;
    await db.progress.put({ projectId: p.id, pieceId: piece.id, index, stitches, seconds, updatedAt: new Date().toISOString(), done: pieceDone });
  }
  const touch = () => (dirty = true);
  function speak() {
    if (!settings.speak || !text || !('speechSynthesis' in window)) return;
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text.replace(/\(\d+\)$/, ''));
    u.lang = settings.lang;
    speechSynthesis.speak(u);
  }
  function plus() {
    if (!round) return;
    stitches = Math.min(stitches + 1, Math.max(total, 1));
    touch();
    if (stitches === total) {
      buzz(60);
      alertText = finished ? t('wv.pieceDone') : t('wv.roundDone');
      if (finished) void completePiece(); else reward('round');
    }
  }
  /** Felicita una sola vez por pieza; si era la última pendiente, felicita por el proyecto completo. */
  async function completePiece() {
    if (!piece || pieceDone) return;
    pieceDone = true; dirty = true;
    await save();
    const rows = await db.progress.where('projectId').equals(p.id).toArray();
    const done = new Set(rows.filter((r) => r.done).map((r) => r.pieceId));
    reward(pieces.every((x) => done.has(x.id)) ? 'project' : 'piece');
  }
  const minus = () => { stitches = Math.max(0, stitches - 1); touch(); alertText = ''; };
  function go(d: 1 | -1) {
    if (!piece) return;
    const n = index + d;
    if (n < 0 || n >= piece.rounds.length) return;
    index = n; stitches = 0; alertText = ''; touch(); buzz(); speak();
  }
  const repeat = () => speak();

  // Alertas de pausa (H06)
  let sinceBreak = 0;
  let tick: ReturnType<typeof setInterval>;
  let autosave: ReturnType<typeof setInterval>;
  let recog: { stop(): void } | null = null;
  let removeVolume: (() => Promise<void>) | undefined;
  let removeBack: (() => void) | undefined;

  onMount(async () => {
    const unregisterBack = pushBack(() => void exit());
    removeBack = unregisterBack;
    void keepAwake(true);
    paused = true; // con avance automático, empieza al tocar ▶ para que no se adelante antes de estar listo
    await load(pieces[0]?.id ?? '');
    tick = setInterval(() => {
      if (document.hidden || paused) return;
      seconds += 1; sinceBreak += 1; touch();
      if (settings.breakMinutes > 0 && sinceBreak >= settings.breakMinutes * 60) { sinceBreak = 0; alertText = t('wv.break'); buzz(120); }
    }, 1000);
    autosave = setInterval(save, 5000);
    if (settings.voice) startVoice();
    if (settings.volumeButtons && isNative()) {
      await Native.setVolumeButtons({ on: true }).catch(() => undefined);
      const h = await Native.addListener('volume', (e) => (e.direction === 'down' ? minus() : plus())).catch(() => undefined);
      removeVolume = h?.remove.bind(h);
    }
  });
  onDestroy(() => {
    removeBack?.(); clearInterval(tick); clearInterval(autosave);
    void save(); void keepAwake(false); recog?.stop(); speechSynthesis?.cancel?.();
    void removeVolume?.(); if (isNative()) void Native.setVolumeButtons({ on: false }).catch(() => undefined);
  });

  function startVoice() {
    const Ctor = (window as unknown as { SpeechRecognition?: new () => never; webkitSpeechRecognition?: new () => never }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: new () => never }).webkitSpeechRecognition;
    if (!Ctor) return;
    const r = new Ctor() as unknown as { lang: string; continuous: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> & { length: number } }) => void; onend: () => void; start(): void; stop(): void };
    r.lang = settings.lang; r.continuous = true;
    r.onresult = (e) => {
      const said = (e.results[e.results.length - 1]?.[0]?.transcript ?? '').toLowerCase().trim();
      if (/siguiente|next|próxima|suivant/.test(said)) go(1);
      else if (/atrás|atras|back|voltar|retour/.test(said)) go(-1);
      else if (/repite|repeat|repetir|répéter/.test(said)) repeat();
    };
    r.onend = () => { if (recog) try { r.start(); } catch { /* ya activo */ } };
    recog = r; try { r.start(); } catch { recog = null; }
  }
  const restart = () => { index = 0; stitches = 0; seconds = 0; pieceDone = false; touch(); alertText = ''; };
  const exit = async () => { await save(); onclose(); };
</script>

<div class="weave" role="dialog" aria-modal="true" aria-label={t('w.weave')} data-hand={settings.leftHanded ? 'left' : 'right'}>
  <header class="row">
    <button onclick={exit} aria-label={t('wv.exit')}><Icon name="close" size={18} /> {t('wv.exit')}</button>
    {#if pieces.length > 1}
      <select aria-label={t('wv.piece')} value={pieceId} onchange={(e) => { void save().then(() => load(e.currentTarget.value)); }}>
        {#each pieces as pc (pc.id)}<option value={pc.id}>{pc.name}</option>{/each}
      </select>
    {:else if piece}<strong>{piece.name}</strong>{/if}
    <button aria-pressed={paused} aria-label={paused ? t('wv.resume') : t('wv.pause')} onclick={() => (paused = !paused)}><Icon name={paused ? 'play' : 'pause'} /></button>
  </header>

  {#if !piece || !round}
    <p class="muted" style="padding:24px">{t('wv.nothing')}</p>
  {:else}
    <section aria-live="polite" class="now">
      <p class="muted">{t('wv.round', { n: index + 1, total: piece.rounds.length })} · {t('wv.percent', { pct: percent })}</p>
      <p class="big">{text}</p>
      {#if changesColor}<p class="alert"><Icon name="palette" /> {t('wv.colorChange')}</p>{/if}
      {#if stuffNow}<p class="alert"><Icon name="bear" /> {t('wv.stuff')} ({piece.stuffing.grams} g)</p>{/if}
      {#if alertText}<p class="alert" role="status">{alertText}</p>{/if}
      {#if paused && stepMs}<p class="muted">{t('wv.pressPlay')}</p>{/if}
    </section>

    {#if current && currentDef}
      <div class="stitchnow" aria-live="polite">
        <span class="sym"><Stitch symbol={currentDef.symbol} /></span>
        <span class="info">
          <small class="muted">{t('wv.nowOf', { n: stitches + 1, total })}</small>
          <strong>{currentDef.terms[p.terminology].abbr} · {currentDef.terms[p.terminology].name}</strong>
          {#if current.loop !== 'both'}<span>{t(`loop.${current.loop}` as Key)}</span>{/if}
        </span>
        {#if currentColor}<span class="swdot" style="background:{colorToHex(currentColor.color)}" title={currentColor.alias}></span>{/if}
      </div>
    {:else if stitches >= total && total > 0}
      <p class="next">{next ? t('wv.roundEnd') : t('wv.pieceEnd')}</p>
    {/if}

    <details class="pace" open={false}>
      <summary>{t('wv.paceTitle')}: <strong>{t(`wv.pace.${pace}` as Key)}</strong></summary>
      <div class="chips">
        {#each ['manual', 'veryslow', 'slow', 'mid', 'fast', 'pro', 'custom'] as k (k)}
          <button aria-pressed={pace === k} onclick={() => setPace(k as Pace)}>{t(`wv.pace.${k}` as Key)}</button>
        {/each}
      </div>
      {#if pace === 'custom'}<Stepper bind:value={customSec} label={t('wv.secPer')} min={1} max={30} onchange={(v) => setPref('weaveCustom', v)} />{/if}
    </details>

    <div class="counter">
      <div class="count" aria-live="off">{stitches}<small> / {total}</small></div>
      <progress max={total || 1} value={Math.min(stitches, total)} aria-label={t('wv.stitches', { n: stitches, total })}></progress>
      <button class="huge primary" onclick={plus} aria-label={t('wv.plus')}>＋</button>
      <button class="huge" onclick={minus} aria-label={t('wv.minus')}>－</button>
    </div>

    <footer class="row">
      <button disabled={index === 0} onclick={() => go(-1)}><Icon name="prev" size={18} /> {t('wv.prevRound')}</button>
      <button class="primary" disabled={index >= piece.rounds.length - 1} onclick={() => go(1)}>{t('wv.nextRound')} <Icon name="next" size={18} /></button>
    </footer>
    <p class="muted" style="text-align:center"><Icon name="timer" size={16} /> {t('wv.time')}: {mmss(seconds)} {#if settings.voice}· {t('wv.voiceOn')}{/if}</p>
    <button class="link" onclick={restart}>{t('wv.reset')}</button>
  {/if}
</div>

<style>
  .weave { position: fixed; inset: 0; z-index: 50; background: var(--bg); display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; height: 100dvh; overflow: hidden; }
  .weave > header { flex: none; flex-wrap: nowrap; justify-content: space-between; }
  .weave > header select, .weave > header strong { flex: 1; min-width: 0; text-overflow: ellipsis; }
  .weave > header button { min-width: 0; padding-inline: 0.6rem; }
  .now { flex: 1; min-height: 0; overflow-y: auto; align-self: stretch; }
  .big { font-size: calc(1.35rem * var(--scale, 1)); line-height: 1.3; font-weight: 700; margin: 6px 0 8px; overflow-wrap: anywhere; }
  .next { color: var(--muted); font-size: 1.05rem; }
  .stitchnow { flex: none; display: flex; align-items: center; gap: 12px; padding: 10px 12px; border: 2px solid var(--accent); border-radius: var(--radius); background: var(--surface); margin: 6px 0; }
  .stitchnow .sym { width: 56px; height: 56px; flex: none; display: grid; place-items: center; }
  .stitchnow .info { display: grid; gap: 2px; flex: 1; min-width: 0; font-size: 1.125rem; }
  .stitchnow .swdot { width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--line); flex: none; }
  .pace { flex: none; min-width: 0; max-width: 100%; }
  .pace :global(.chips) { flex-wrap: wrap; overflow: visible; }
  .pace summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; gap: 6px; }
  .pace[open] { display: grid; gap: 4px; }
  .alert { background: var(--warn-bg); color: var(--warn-ink); padding: 8px 12px; border-radius: 10px; font-weight: 600; margin: 6px 0; }
  .counter { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; align-items: stretch; }
  .count { grid-column: 1 / -1; font-size: 4rem; font-weight: 800; text-align: center; line-height: 1; }
  .count small { font-size: 1.5rem; color: var(--muted); }
  progress { grid-column: 1 / -1; width: 100%; height: 12px; }
  .huge { min-height: 96px; font-size: 3rem; }
  .weave > footer { flex: none; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .weave > p, .weave > .link { flex: none; margin: 0; }
  .weave[data-hand='left'] .counter { direction: rtl; }
  .weave[data-hand='left'] .counter > * { direction: ltr; }
</style>
