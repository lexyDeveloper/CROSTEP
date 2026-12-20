<script lang="ts">
  import Icon from '../../icons/Icon.svelte';
  import { pickFile } from '../../../adapters/files.ts';
  import { pixels } from '../../../adapters/image.ts';
  import { CVD, colorDistance, harmonies, productPrice, quantize, simulateCvd } from '../../../core/calculators.ts';
  import { LIMITS } from '../../../core/limits.ts';
  import { paletteEntry } from '../../../core/project.ts';
  import { MAX_TAPESTRY_COLORS, MAX_TAPESTRY_SIDE, buildTapestry, planTapestry, type TapestryPlan } from '../../../core/tapestry.ts';
  import { project, update } from '../../../services/app.svelte.ts';
  import { t } from '../../i18n/index.svelte.ts';

  const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
  const KINDS = Object.keys(CVD) as (keyof typeof CVD)[];
  const p = $derived(project.current);
  let msg = $state('');
  let busy = $state(false);

  // ---- Colores del proyecto -------------------------------------------------
  /** Pares de colores que quedan casi iguales para alguien con daltonismo. */
  const confusing = $derived.by(() => {
    const out: { a: string; b: string }[] = [];
    const pal = p?.palette ?? [];
    for (let i = 0; i < pal.length; i++) for (let j = i + 1; j < pal.length; j++) {
      const a = pal[i]!, b = pal[j]!;
      if (colorDistance(a.color, b.color) < 40) continue; // ya se parecen para todos: no es cosa del daltonismo
      if (KINDS.some((k) => colorDistance(simulateCvd(a.color, k), simulateCvd(b.color, k)) < 28)) out.push({ a: a.alias, b: b.alias });
    }
    return out.slice(0, 5);
  });

  // ---- Colores de una foto -------------------------------------------------
  let photoColors = $state<number[]>([]);
  async function fromPhoto(): Promise<void> {
    msg = '';
    const f = await pickFile('image/*').catch(() => null);
    if (!f) return;
    busy = true;
    try {
      const img = await pixels(f.bytes, 48);
      photoColors = quantize(img.data, 5).palette;
    } catch { msg = t('x.badImage'); } finally { busy = false; }
  }
  function addColor(rgb: number): void {
    if (!p) return;
    if (p.palette.length >= LIMITS.palette) { msg = t('x.paletteFull', { n: LIMITS.palette }); return; }
    update((q) => { q.palette.push(paletteEntry(`${q.palette.length + 1}`, rgb)); });
    msg = t('x.added');
  }

  // ---- Imagen a tapiz -----------------------------------------------------
  let width = $state(40);
  let colors = $state(4);
  let source: Uint8Array | null = null;
  let plan = $state<TapestryPlan | null>(null);
  let canvas: HTMLCanvasElement | undefined = $state();

  async function chooseImage(): Promise<void> {
    msg = '';
    const f = await pickFile('image/*').catch(() => null);
    if (!f) return;
    source = f.bytes;
    await rebuild();
  }
  async function rebuild(): Promise<void> {
    if (!source) return;
    busy = true;
    try {
      let w = Math.min(MAX_TAPESTRY_SIDE, Math.max(8, Math.round(width)));
      let img = await pixels(source, w);
      if (img.height > MAX_TAPESTRY_SIDE) { w = Math.max(8, Math.floor((w * MAX_TAPESTRY_SIDE) / img.height)); img = await pixels(source, w); }
      plan = planTapestry({ rgba: img.data, width: img.width, height: img.height, colors });
    } catch { plan = null; msg = t('x.badImage'); } finally { busy = false; }
  }
  $effect(() => {
    if (!plan || !canvas) return;
    const cell = Math.max(2, Math.floor(300 / plan.width));
    canvas.width = plan.width * cell;
    canvas.height = plan.height * cell;
    const g = canvas.getContext('2d');
    if (!g) return;
    plan.cells.forEach((c, i) => {
      g.fillStyle = hex(plan!.palette[c]!);
      g.fillRect((i % plan!.width) * cell, Math.floor(i / plan!.width) * cell, cell, cell);
    });
  });
  function createPiece(): void {
    if (!p || !plan) return;
    const free = LIMITS.palette - p.palette.length;
    if (plan.palette.length > free) { msg = t('x.tooMany', { n: plan.palette.length }); return; }
    const name = t('x.tapName');
    const { piece, palette } = buildTapestry(plan, name, p.palette.length, (n) => t('x.tapAlias', { n }));
    update((q) => { q.palette.push(...palette); q.pieces.push(piece); });
    msg = t('x.created', { name, rows: plan.height });
  }

  // ---- Precio de producto -------------------------------------------------
  let yarnCost = $state(60), stuffCost = $state(15), hours = $state(5), rate = $state(50), margin = $state(30);
  const price = $derived(productPrice(yarnCost, stuffCost, hours, rate, margin));
  const num = (set: (n: number) => void) => (e: Event) => set(Number((e.currentTarget as HTMLInputElement).value) || 0);
</script>

<div style="display:grid;gap:10px">
  {#if msg}<p class="card" role="status">{msg}</p>{/if}

  <details class="card" open>
    <summary>{t('x.colors')}</summary>
    <p class="muted">{t('x.colorsHint')}</p>
    {#if !p}<p>{t('x.noProject')}</p>
    {:else if p.palette.length === 0}<p>{t('x.noColors')}</p>
    {:else}
      {#each p.palette as c (c.id)}
        <div class="card" style="display:grid;gap:6px">
          <div class="row"><span class="swatch" style:background={hex(c.color)} style="width:28px;height:28px;border-radius:8px;border:2px solid var(--line)"></span><strong>{c.alias}</strong> <span class="muted">{hex(c.color)}</span></div>
          <div class="row" style="flex-wrap:wrap;gap:8px">
            {#each [['x.complementary', harmonies(c.color).complementary], ['x.analogous', harmonies(c.color).analogous], ['x.triad', harmonies(c.color).triad]] as const as [k, list] (k)}
              <span class="row" style="gap:4px"><small class="muted">{t(k)}</small>
                {#each list as h (h)}<button class="icon" style:background={hex(h)} style="width:32px;height:32px;min-height:32px;border-radius:8px" aria-label={`${t(k)} ${hex(h)}`} onclick={() => addColor(h)}></button>{/each}
              </span>
            {/each}
          </div>
          <div class="row" style="gap:6px;flex-wrap:wrap"><small class="muted">{t('x.cvd')}</small>
            {#each KINDS as k (k)}<span class="row" style="gap:3px"><span style:background={hex(simulateCvd(c.color, k))} style="width:22px;height:22px;border-radius:6px;border:2px solid var(--line)"></span><small>{t(`x.${k}`)}</small></span>{/each}
          </div>
        </div>
      {/each}
      {#each confusing as x (x.a + x.b)}<p class="errtext"><Icon name="warn" size={16} /> {t('x.confuse', x)}</p>{/each}
    {/if}
    <div class="row" style="gap:8px;margin-top:6px">
      <button onclick={fromPhoto} disabled={busy}><Icon name="camera" size={20} /> {t('x.pickPhoto')}</button>
    </div>
    {#if photoColors.length}
      <h4>{t('x.photoColors')}</h4>
      <div class="row" style="flex-wrap:wrap;gap:8px">
        {#each photoColors as c (c)}
          <button style="display:grid;gap:4px;justify-items:center" onclick={() => addColor(c)} disabled={!p} aria-label={`${t('x.addColor')} ${hex(c)}`}>
            <span style:background={hex(c)} style="width:44px;height:44px;border-radius:10px;border:2px solid var(--line)"></span><small>{hex(c)}</small>
          </button>
        {/each}
      </div>
    {/if}
  </details>

  <details class="card">
    <summary>{t('x.tapestry')}</summary>
    <p class="muted">{t('x.tapestryHint')}</p>
    {#if !p}<p>{t('x.noProject')}</p>{:else}
      <label>{t('x.stitchesWide')}
        <input type="number" inputmode="numeric" min="8" max={MAX_TAPESTRY_SIDE} bind:value={width} onchange={rebuild} /></label>
      <label>{t('x.colorsCount')}
        <input type="number" inputmode="numeric" min="2" max={MAX_TAPESTRY_COLORS} bind:value={colors} onchange={rebuild} /></label>
      <button onclick={chooseImage} disabled={busy}><Icon name="camera" size={20} /> {t('x.pickPhoto')}</button>
      {#if plan}
        <p class="muted">{t('x.size', { w: plan.width, h: plan.height })}</p>
        <canvas bind:this={canvas} aria-label={t('x.preview')} style="max-width:100%;image-rendering:pixelated;border:2px solid var(--line);border-radius:8px"></canvas>
        <button class="primary" onclick={createPiece}>{t('x.create')}</button>
      {/if}
    {/if}
  </details>

  <details class="card">
    <summary>{t('x.price')}</summary>
    <p class="muted">{t('x.priceHint')}</p>
    <label>{t('x.yarnCost')}<input type="number" inputmode="decimal" min="0" value={yarnCost} oninput={num((n) => (yarnCost = n))} /></label>
    <label>{t('x.stuffCost')}<input type="number" inputmode="decimal" min="0" value={stuffCost} oninput={num((n) => (stuffCost = n))} /></label>
    <label>{t('x.hours')}<input type="number" inputmode="decimal" min="0" value={hours} oninput={num((n) => (hours = n))} /></label>
    <label>{t('x.rate')}<input type="number" inputmode="decimal" min="0" value={rate} oninput={num((n) => (rate = n))} /></label>
    <label>{t('x.margin')}<input type="number" inputmode="decimal" min="0" value={margin} oninput={num((n) => (margin = n))} /></label>
    <p><strong>{t('x.result')}: {price}</strong></p>
    <p class="muted">{t('x.estimate')}</p>
  </details>
</div>
