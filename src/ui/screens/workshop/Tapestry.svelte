<script lang="ts">
  import { Icon } from '../../icons/index.ts';
  import { pickFile } from '../../../adapters/files.ts';
  import { pixels } from '../../../adapters/image.ts';
  import { LIMITS } from '../../../core/limits.ts';
  import { newPattern } from '../../../core/project.ts';
  import { MAX_TAPESTRY_COLORS, MAX_TAPESTRY_SIDE, buildTapestry, planTapestry, type TapestryPlan } from '../../../core/tapestry.ts';
  import { createProject, profile, project, settings, update } from '../../../services/app.svelte.ts';
  import { t } from '../../i18n/index.svelte.ts';
  import Intro from '../../components/Intro.svelte';

  const hex = (c: number): string => `#${c.toString(16).padStart(6, '0')}`;
  const p = $derived(project.current);
  let msg = $state('');
  let busy = $state(false);

  let width = $state(40);
  let colors = $state(4);
  let crisp = $state(false);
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
      let img = await pixels(source, w, crisp);
      if (img.height > MAX_TAPESTRY_SIDE) { w = Math.max(8, Math.floor((w * MAX_TAPESTRY_SIDE) / img.height)); img = await pixels(source, w, crisp); }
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


  async function createNew(): Promise<void> {
    if (!plan) return;
    const name = t('x.tapName');
    const me = await profile();
    const base = newPattern({ title: name, author: me, language: settings.lang, terminology: settings.terminology });
    const { piece, palette } = buildTapestry(plan, name, 0, (n) => t('x.tapAlias', { n }));
    base.palette = palette;
    base.pieces = [piece];
    await createProject(base);
    msg = t('x.created', { name, rows: plan.height });
  }
</script>

<Intro id="tapestry" />
{#if msg}<p class="card" role="status">{msg}</p>{/if}
<div style="display:grid;gap:10px">
  <label>{t('x.stitchesWide')}
    <input type="number" inputmode="numeric" min="8" max={MAX_TAPESTRY_SIDE} bind:value={width} onchange={rebuild} /></label>
  <label>{t('x.colorsCount')}
    <input type="number" inputmode="numeric" min="2" max={MAX_TAPESTRY_COLORS} bind:value={colors} onchange={rebuild} /></label>
  <label class="check"><input type="checkbox" bind:checked={crisp} onchange={rebuild} /> {t('x.crisp')}</label>
  <p class="muted" style="margin:0">{t('x.crispHint')}</p>
  <button onclick={chooseImage} disabled={busy}><Icon name="camera" size={20} /> {t('x.pickPhoto')}</button>
  {#if !plan}<p class="muted">{t('x.pickFirst')}</p>{/if}
  {#if plan}
    <p class="muted">{t('x.size', { w: plan.width, h: plan.height })}</p>
    <canvas bind:this={canvas} aria-label={t('x.preview')} style="max-width:100%;image-rendering:pixelated;border:2px solid var(--line);border-radius:8px"></canvas>
    {#if p}<button class="primary" onclick={createPiece}>{t('x.addHere', { title: p.title })}</button>
    {:else}<p class="muted">{t('x.noProjectHint')}</p>{/if}
    <button class={p ? '' : 'primary'} onclick={createNew}>{t('x.createNew')}</button>
  {/if}
</div>
