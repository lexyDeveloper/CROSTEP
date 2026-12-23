<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { onDestroy, onMount } from 'svelte';
  import { project, settings, toast, ui, update } from '../../services/app.svelte.ts';
  import { meshes, cancelMeshes } from '../../services/mesh.ts';
import { getPref, setPref } from '../../services/prefs.ts';
  import { storeMedia } from '../../services/projects.ts';
  import { processPhoto } from '../../adapters/image.ts';
  import { validatePattern } from '../../core/validate.ts';
  import { FIBERS, type Fiber, type Pattern } from '../../core/types.ts';
  import { colorToHex, hexToColor } from '../../core/text.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import { profileOf, type Lod } from '../../render3d/geometry.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import type { Viewer } from '../../render3d/viewer.ts';

  let canvas = $state<HTMLCanvasElement>();
  let viewer: Viewer | null = null;
  let busy = $state(true);
  let fallback = $state(false);
  let fps = $state(0);
  let panel = $state<'' | 'thread' | 'color' | 'texture' | 'layers' | 'pose'>('');
  /** Relleno: 0 = sin relleno, 1 = relleno normal, 1.5 = muy relleno. Se recuerda en este dispositivo. */
  let stuffing = $state(1);
  let stuffingLoaded = false;
  void getPref<number>('stuffing').then((v) => { if (typeof v === 'number' && Number.isFinite(v)) stuffing = v; stuffingLoaded = true; });
  $effect(() => { const v = stuffing; if (stuffingLoaded) setPref('stuffing', v); });
  const poseKey = (): string => `pose.${p?.id ?? ''}`;
  function savePose() { if (viewer) setPref(poseKey(), viewer.getOrientation()); }
  function turn(a: 'x' | 'y' | 'z' | 'lay' | 'reset') { viewer?.orient(a); savePose(); }
  /** Al abrir: se restaura la posición guardada; una figura larga y delgada (serpiente) se acuesta sola. */
  async function initialPose() {
    if (!viewer) return;
    const saved = await getPref<unknown>(poseKey());
    if (!viewer) return;
    if (Array.isArray(saved)) viewer.setOrientation(saved as number[]);
    else if (viewer.isTallAndSlim()) { viewer.orient('lay'); savePose(); }
  }
  let lod = $state<Lod>('medium');
  let fiber = $state<Fiber>('algodon');
  let texture = $state(true);
  let explode = $state(0);
  let turntable = $state(false);
  let grid = $state(false);
  let coin = $state(false);
  let selected = $state<{ pieceId: string; round: number } | null>(null);
  let hidden = $state<Record<string, boolean>>({});
  let preview = $state<Record<string, number>>({});
  let loaded = false;
  let ro: ResizeObserver | undefined;
  let gen = 0;

  const p = $derived(project.current);
  const errors = $derived(new Set((p ? validatePattern(p) : []).filter((i) => i.roundId && i.severity !== 'info').map((i) => `${i.pieceId}:${i.round}`)));
  const profile = $derived.by(() => {
    if (!p || !fallback) return [];
    const defs = stitchMap(p.customStitches);
    return p.pieces.map((x) => ({ name: x.name, rings: profileOf(x, defs, p.gauge).rings }));
  });

  /** Copia del patrón con la vista actual: capas ocultas y colores en vista previa. */
  function shown(): Pattern | null {
    if (!p) return null;
    const c = JSON.parse(JSON.stringify(p)) as Pattern;
    c.palette.forEach((e) => { if (preview[e.id] !== undefined) e.color = preview[e.id]!; });
    c.pieces = c.pieces.filter((x) => !hidden[x.id]);
    c.joins = c.joins.filter((j) => !hidden[j.childPiece] && !hidden[j.parentPiece]);
    c.placements = c.placements.filter((x) => !hidden[x.pieceRef]);
    return c;
  }
  async function refresh(reframe = false) {
    const pat = shown();
    if (!viewer || !pat) return;
    const my = ++gen;
    busy = true;
    try {
      const m = await meshes(pat, lod, stuffing);
      if (my !== gen || !viewer) return;
      viewer.state.errorRounds = errors;
      viewer.state.highlight = selected;
      viewer.setPattern(pat, m);
      if (reframe) viewer.frame();
      measure();
    } catch {
      if (my === gen) toast(t('failed'), { error: true });
    } finally {
      if (my === gen) busy = false;
    }
  }

  onMount(async () => {
    if (settings.disable3d) { fallback = true; busy = false; return; }
    try {
      const mod = await import('../../render3d/viewer.ts');
      if (!mod.webgl2Available()) { fallback = true; busy = false; return; }
      viewer = new mod.Viewer(canvas!, {
        onselect: (pieceId, round) => { selected = { pieceId, round }; apply(); },
        onfps: (ms) => (fps = ms),
        onlost: () => { lod = viewer?.state.lod ?? lod; toast(t('v.quality', { q: t(`v.lod.${lod}` as Key) })); },
      });
      const q = settings.quality === 'auto' ? 'medium' : settings.quality;
      lod = q; viewer.setQuality(q);
      ro = new ResizeObserver(() => viewer?.resize());
      ro.observe(canvas!);
      loaded = true;
      await refresh(true);
      void initialPose();
    } catch {
      fallback = true; busy = false;
    }
  });
  onDestroy(() => { ro?.disconnect(); cancelMeshes(); viewer?.dispose(); viewer = null; });

  /** Tamaño real aproximado de lo que se ve (cm), calculado con la tensión de la muestra del proyecto. */
  let sizeCm = $state<[number, number, number] | null>(null);
  const noGauge = $derived(!p || p.gauge.stitches <= 0 || p.gauge.rounds <= 0);
  const fmt = (n: number) => (Math.round(n) / 10).toLocaleString(settings.lang, { maximumFractionDigits: 1 });
  function measure() {
    sizeCm = viewer?.sizeMm() ?? null;
  }

  function apply() {
    if (!viewer) return;
    Object.assign(viewer.state, { fiber, texture, explode, turntable, grid, coin, highlight: selected, errorRounds: errors });
    viewer.rebuild();
    measure();
  }
  // Cambios del proyecto o de la vista regeneran la malla (en worker).
  $effect(() => { void [p?.updatedAt, lod, stuffing, JSON.stringify(preview), JSON.stringify(hidden)]; if (loaded) void refresh(); });
  $effect(() => { void [fiber, texture, explode, turntable, grid, coin, selected, errors]; if (loaded) apply(); });
  $effect(() => { if (viewer && loaded) viewer.setQuality(lod); });

  async function shot() {
    if (!viewer || !p) return;
    try {
      const blob = await viewer.capture(2048);
      const { bytes, info } = await processPhoto(new Uint8Array(await blob.arrayBuffer()), 2048);
      const meta = await storeMedia(p.id, bytes, info, t('v.captureAlt', { name: p.title }));
      meta.type = 'render';
      update((q) => q.media.push(meta));
      toast(t('v.captured'));
    } catch { toast(t('failed'), { error: true }); }
  }
  function applyColors() {
    update((q) => q.palette.forEach((e) => { if (preview[e.id] !== undefined) e.color = preview[e.id]!; }));
    preview = {};
  }
  function applyFiber() {
    update((q) => q.palette.forEach((e) => (e.fiber = fiber)));
    toast(t('v.applied'));
  }
  const rounds = $derived(selected ? p?.pieces.find((x) => x.id === selected!.pieceId)?.rounds ?? [] : []);
</script>

{#if !p}
  <div class="empty"><p>{t('noProject')}</p><button class="primary" onclick={() => (ui.tab = 'library')}>{t('goLibrary')}</button></div>
{:else if fallback}
  <div class="page">
    <p class="notice">{t('v.fallback')}</p>
    {#each profile as pr (pr.name)}
      {@const maxR = Math.max(1, ...pr.rings.map((r) => r.radius))}
      {@const maxY = Math.max(1, pr.rings.at(-1)?.y ?? 1)}
      <div class="card">
        <strong>{pr.name}</strong>
        <svg viewBox="{-maxR * 1.1} 0 {maxR * 2.2} {maxY * 1.1}" role="img" aria-label={pr.name} style="max-height:50dvh;width:100%">
          <path d={pr.rings.map((r, i) => `${i ? 'L' : 'M'}${r.radius} ${maxY - r.y}`).join('') + pr.rings.slice().reverse().map((r) => `L${-r.radius} ${maxY - r.y}`).join('') + 'Z'} fill="var(--thread)" fill-opacity="0.5" stroke="var(--accent)" stroke-width={maxR / 40} />
        </svg>
      </div>
    {/each}
  </div>
{:else}
  <div style="display:grid;grid-template-rows:1fr auto;height:100%;min-height:0">
    <div class="viewer" style="min-height:0">
      <!-- El lienzo 3D es un control compuesto con teclado propio (flechas, +/−). -->
      <!-- svelte-ignore a11y_no_interactive_element_to_noninteractive_role -->
      <canvas bind:this={canvas} tabindex="0" role="application" aria-label={t('v.aria')} style="width:100%;height:100%;touch-action:none"></canvas>
      {#if busy}<div class="notice" role="status" style="position:absolute;left:8px;top:8px">{t('loading')}</div>{/if}
      {#if sizeCm}
        <details class="sizebox" role="note">
          <summary><strong>{t('v.size', { a: fmt(sizeCm[0]), b: fmt(sizeCm[1]), c: fmt(sizeCm[2]) })}</strong>{#if noGauge} <Icon name="warn" size={14} />{/if}</summary>
          {#if noGauge}
            <span>{t('v.sizeNoGauge')}</span>
            <button onclick={() => { ui.designTab = 'data'; ui.tab = 'design'; }}>{t('v.sizeSetGauge')}</button>
          {:else}
            <span>{t('v.sizeGauge', { s: p!.gauge.stitches, r: p!.gauge.rounds })}</span>
          {/if}
          {#if grid}<span>{t('v.gridNote')}</span>{/if}
        </details>
      {/if}
      <div class="tools">
        <button class="icon" onclick={() => viewer?.frame()} aria-label={t('v.center')}><Icon name="center" /></button>
        <button class="icon" onclick={() => viewer?.zoom(0.8)} aria-label={t('more')}>＋</button>
        <button class="icon" onclick={() => viewer?.zoom(1.25)} aria-label={t('less')}>－</button>
        <button class="icon" onclick={() => viewer?.realSize()} aria-label={t('v.real')}>1:1</button>
        <button class="icon" aria-pressed={turntable} onclick={() => (turntable = !turntable)} aria-label={t('v.turntable')}>⟳</button>
        <button class="icon" onclick={shot} aria-label={t('v.capture')}><Icon name="camera" /></button>
      </div>
      {#if selected}
        <div class="card" style="position:absolute;left:8px;right:8px;bottom:8px">
          <div class="row spread">
            <strong>{p.pieces.find((x) => x.id === selected!.pieceId)?.name} · {t('r.round', { n: selected.round })}</strong>
            <span class="row">
              <button onclick={() => { ui.pieceId = selected!.pieceId; ui.designTab = 'pieces'; ui.tab = 'design'; }}>{t('edit')}</button>
              <button onclick={() => (selected = null)}>{t('close')}</button>
            </span>
          </div>
        </div>
      {/if}
    </div>

    <div style="background:var(--surface);border-top:1px solid var(--line);padding:6px 8px;display:grid;gap:6px">
      <div class="chips">
        {#each ['pose', 'thread', 'color', 'texture', 'layers'] as k (k)}
          <button aria-pressed={panel === k} onclick={() => (panel = panel === k ? '' : (k as typeof panel))}>{t(`v.${k}` as Key)}</button>
        {/each}
        {#each ['front', 'back', 'left', 'right', 'top'] as v (v)}
          <button onclick={() => viewer?.preset(v as 'front')}>{t(`v.${v}` as Key)}</button>
        {/each}
      </div>
      {#if panel === 'pose'}
        <p class="muted">{t('v.poseHint')}</p>
        <div class="row">
          <button class="primary" onclick={() => turn('lay')}>{t('v.lay')}</button>
          <button onclick={() => turn('x')}>{t('v.turnX')}</button>
          <button onclick={() => turn('y')}>{t('v.turnY')}</button>
          <button onclick={() => turn('z')}>{t('v.turnZ')}</button>
          <button onclick={() => turn('reset')}>{t('v.resetPose')}</button>
        </div>
      {:else if panel === 'thread'}
        <div class="row">
          <label class="field grow">{t('m.fiber')}
            <select bind:value={fiber}>{#each FIBERS as f (f)}<option value={f}>{t(`fiber.${f}` as Key)}</option>{/each}</select></label>
          <button onclick={applyFiber}>{t('v.applyAll')}</button>
        </div>
      {:else if panel === 'color'}
        <p class="muted">{t('v.previewHint')}</p>
        <div class="row">
          {#each p.palette as c (c.id)}
            <label class="field" style="width:auto">{c.alias}<input type="color" value={colorToHex(preview[c.id] ?? c.color)} oninput={(e) => (preview[c.id] = hexToColor(e.currentTarget.value) ?? c.color)} /></label>
          {/each}
        </div>
        {#if Object.keys(preview).length}
          <div class="row"><button class="primary" onclick={applyColors}>{t('apply')}</button><button onclick={() => (preview = {})}>{t('cancel')}</button></div>
        {/if}
      {:else if panel === 'texture'}
        <label class="field">{t('v.stuffing')}: {Math.round(stuffing * 100)} %
          <input type="range" min="0" max="1.5" step="0.1" bind:value={stuffing} aria-describedby="stuffhint" /></label>
        <small id="stuffhint" class="muted">{t('v.stuffingHint')}</small>
        <label class="check"><input type="checkbox" bind:checked={texture} />{t('v.texture')}</label>
        <label class="field">{t('v.quality.label')}
          <select bind:value={lod}>{#each ['low', 'medium', 'high'] as q (q)}<option value={q}>{t(`v.lod.${q}` as Key)}</option>{/each}</select></label>
        <label class="check"><input type="checkbox" bind:checked={grid} />{t('v.ruler')}</label>
        <label class="check"><input type="checkbox" bind:checked={coin} />{t('v.coin')}</label>
      {:else if panel === 'layers'}
        {#each p.pieces as x (x.id)}
          <label class="check"><input type="checkbox" checked={!hidden[x.id]} onchange={(e) => (hidden[x.id] = !e.currentTarget.checked)} />{x.name}</label>
        {/each}
        <label class="field">{t('v.explode')}<input type="range" min="0" max="1" step="0.05" bind:value={explode} /></label>
        {#if selected}
          <label class="field">{t('v.round')}
            <select value={selected.round} onchange={(e) => (selected = { pieceId: selected!.pieceId, round: Number(e.currentTarget.value) })}>
              {#each rounds as r (r.id)}<option value={r.number}>{t('r.round', { n: r.number })}</option>{/each}
            </select></label>
        {/if}
      {/if}
      <small class="muted">{t(`v.lod.${lod}` as Key)}{fps ? ` · ${fps} ms` : ''}</small>
    </div>
  </div>
{/if}

<style>
  .sizebox { position: absolute; left: 8px; bottom: 8px; max-width: calc(100% - 70px); display: grid; gap: 2px; padding: 6px 10px; border-radius: 10px;
    background: color-mix(in srgb, var(--surface) 92%, transparent); border: 1px solid var(--line); font-size: 0.8125rem; }
  .sizebox summary { cursor: pointer; min-height: 32px; display: flex; align-items: center; gap: 6px; }
  .sizebox[open] { display: grid; }
  .sizebox button { justify-self: start; min-height: 36px; }
</style>
