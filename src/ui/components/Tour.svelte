<script lang="ts">
  /** Recorrido guiado del primer uso: oscurece todo, deja un bloque claro sobre la sección explicada y muestra una nota. */
  import { onMount, tick } from 'svelte';
  import { project, ui, type DesignTab, type Tab } from '../../services/app.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';

  let { onfinish }: { onfinish: () => void } = $props();

  interface Step { id: string; target?: string; tab?: Tab; sub?: DesignTab; needsProject?: boolean }
  const ALL: Step[] = [
    { id: 'intro', tab: 'library' },
    { id: 'title', target: 'title', tab: 'library' },
    { id: 'lib', target: 'lib-actions', tab: 'library' },
    { id: 'nav.library', target: 'nav-library', tab: 'library' },
    { id: 'nav.design', target: 'nav-design', tab: 'design' },
    { id: 'design.data', target: 'sub-data', tab: 'design', sub: 'data', needsProject: true },
    { id: 'design.pieces', target: 'sub-pieces', tab: 'design', sub: 'pieces', needsProject: true },
    { id: 'design.materials', target: 'sub-materials', tab: 'design', sub: 'materials', needsProject: true },
    { id: 'design.assembly', target: 'sub-assembly', tab: 'design', sub: 'assembly', needsProject: true },
    { id: 'design.steps', target: 'sub-steps', tab: 'design', sub: 'steps', needsProject: true },
    { id: 'nav.view3d', target: 'nav-view3d', tab: 'view3d' },
    { id: 'nav.publish', target: 'nav-publish', tab: 'publish' },
    { id: 'pub.sub', target: 'pub-sub', tab: 'publish', needsProject: true },
    { id: 'nav.workshop', target: 'nav-workshop', tab: 'workshop' },
    { id: 'outro', tab: 'library' },
  ];
  const steps = ALL.filter((s) => !s.needsProject || project.current);
  const originTab = ui.tab;
  const originSub = ui.designTab;

  let i = $state(0);
  let rect = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let vw = $state(window.innerWidth);
  let vh = $state(window.innerHeight);
  let nextBtn = $state<HTMLButtonElement>();
  let note = $state<HTMLElement>();
  let el: Element | null = null;
  let token = 0;
  const step = $derived(steps[i]!);
  const last = $derived(i === steps.length - 1);
  const PAD = 6;

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function waitFor(selector: string): Promise<Element | null> {
    for (let n = 0; n < 40; n++) {
      const found = document.querySelector(selector);
      if (found && found.getBoundingClientRect().width > 0) return found;
      await sleep(40);
    }
    return null;
  }
  function measure() {
    if (!el) { rect = null; return; }
    const r = el.getBoundingClientRect();
    rect = { x: r.left - PAD, y: r.top - PAD, w: r.width + PAD * 2, h: r.height + PAD * 2 };
  }
  async function show(n: number) {
    const my = ++token;
    const s = steps[n]!;
    if (s.tab) ui.tab = s.tab;
    if (s.sub) ui.designTab = s.sub;
    await tick();
    el = null; rect = null;
    if (s.target) {
      el = await waitFor(`[data-tour="${s.target}"]`);
      if (my !== token) return;
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      await sleep(30);
    }
    if (my !== token) return;
    measure();
    await tick();
    nextBtn?.focus({ preventScroll: true });
  }
  $effect(() => { void show(i); });

  function finish() {
    token++;
    ui.tab = originTab === 'library' || originTab === 'workshop' ? 'library' : originTab;
    ui.designTab = originSub;
    onfinish();
  }
  const next = () => (last ? finish() : (i += 1));
  const back = () => { if (i > 0) i -= 1; };

  function onkey(e: KeyboardEvent) {
    if (e.key === 'Escape') { e.preventDefault(); finish(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); next(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); back(); }
    else if (e.key === 'Tab' && note) {
      const f = [...note.querySelectorAll<HTMLElement>('button:not([disabled])')];
      if (f.length === 0) return;
      const at = f.indexOf(document.activeElement as HTMLElement);
      const to = e.shiftKey ? (at <= 0 ? f.length - 1 : at - 1) : (at === f.length - 1 ? 0 : at + 1);
      e.preventDefault(); f[to]!.focus();
    }
  }
  onMount(() => {
    const resize = () => { vw = window.innerWidth; vh = window.innerHeight; measure(); };
    addEventListener('resize', resize);
    addEventListener('scroll', measure, true);
    addEventListener('keydown', onkey, true);
    const settle = setInterval(measure, 400);
    return () => { removeEventListener('resize', resize); removeEventListener('scroll', measure, true); removeEventListener('keydown', onkey, true); clearInterval(settle); };
  });

  const noteW = $derived(Math.min(340, vw - 24));
  const noteStyle = $derived.by(() => {
    if (!rect) return `width:${noteW}px;left:${(vw - noteW) / 2}px;top:50%;transform:translateY(-50%)`;
    const left = Math.max(12, Math.min(rect.x + rect.w / 2 - noteW / 2, vw - noteW - 12));
    return rect.y + rect.h / 2 > vh / 2
      ? `width:${noteW}px;left:${left}px;bottom:${vh - rect.y + 14}px`
      : `width:${noteW}px;left:${left}px;top:${rect.y + rect.h + 14}px`;
  });
  const key = (suffix: 't' | 'x') => `tour.${step.id}.${suffix}` as Key;
</script>

<div class="tour" class:dim={!rect} role="dialog" aria-modal="true" aria-label={t('tour.label')}>
  {#if rect}<div class="spot" style="left:{rect.x}px;top:{rect.y}px;width:{rect.w}px;height:{rect.h}px"></div>{/if}
  <section class="note" bind:this={note} style={noteStyle} aria-live="polite">
    <p class="count">{t('tour.step', { n: i + 1, total: steps.length })}</p>
    <h2>{t(key('t'))}</h2>
    <p>{t(key('x'))}</p>
    <div class="dots" aria-hidden="true">{#each steps as s, k (s.id)}<span class:on={k === i}></span>{/each}</div>
    <div class="actions">
      {#if !last}<button class="link" onclick={finish}>{t('tour.skip')}</button>{:else}<span></span>{/if}
      <span class="grow"></span>
      {#if i > 0}<button onclick={back}>{t('tour.back')}</button>{/if}
      <button class="primary" bind:this={nextBtn} onclick={next}>{last ? t('tour.done') : t('tour.next')}</button>
    </div>
  </section>
</div>

<style>
  .tour { position: fixed; inset: 0; z-index: 200; }
  .tour.dim { background: rgba(10, 8, 30, 0.8); }
  .spot {
    position: fixed; border-radius: 16px; pointer-events: none;
    box-shadow: 0 0 0 100vmax rgba(10, 8, 30, 0.8);
    outline: 3px solid #fff; outline-offset: 0; background: rgba(255, 255, 255, 0.12);
    transition: left 0.25s, top 0.25s, width 0.25s, height 0.25s;
  }
  :global(:root[data-motion='reduce']) .spot { transition: none; }
  @media (prefers-reduced-motion: reduce) { .spot { transition: none; } }
  .note { position: fixed; background: var(--surface); color: var(--ink); border-radius: 18px; padding: 14px 16px 12px; display: grid; gap: 6px; box-shadow: 0 10px 40px rgba(0, 0, 0, 0.45); max-height: calc(100dvh - 24px); overflow-y: auto; }
  .count { color: var(--muted); font-size: 0.85rem; }
  .dots { display: flex; gap: 4px; flex-wrap: wrap; margin: 2px 0; }
  .dots span { width: 7px; height: 7px; border-radius: 50%; background: var(--line); }
  .dots span.on { background: var(--accent); width: 18px; border-radius: 4px; }
  .actions { display: flex; align-items: center; gap: 8px; margin-top: 4px; }
  .grow { flex: 1; }
  .link { border-color: transparent; background: transparent; color: var(--muted); text-decoration: underline; }
</style>
