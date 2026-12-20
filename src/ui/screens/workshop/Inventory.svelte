<script lang="ts">
  import { db } from '../../../adapters/db.ts';
  import { live } from '../../live.svelte.ts';
  import { newId } from '../../../core/ids.ts';
  import { cleanText, colorToHex, hexToColor } from '../../../core/text.ts';
  import { FIBERS, type Yarn } from '../../../core/types.ts';
  import { project } from '../../../services/app.svelte.ts';
  import { yarnUsage } from '../../../core/materials.ts';
  import { skeins } from '../../../core/calculators.ts';
  import { t } from '../../i18n/index.svelte.ts';
  import Sheet from '../../components/Sheet.svelte';
  import { onDestroy } from 'svelte';
  const yarns = live(() => db.yarns.toArray(), [] as Yarn[]);
  onDestroy(() => yarns.stop());
  let edit = $state<Yarn | null>(null);
  const blank = (): Yarn => ({ id: newId(), brand: '', name: '', fiber: FIBERS[0]!, weight: 3, metersPerSkein: 100, gramsPerSkein: 50, colorName: '', color: 0xd9668c, lot: '', stock: 1, location: '' });
  const save = async () => { if (!edit) return; edit.brand = cleanText(edit.brand); edit.name = cleanText(edit.name); edit.colorName = cleanText(edit.colorName); edit.lot = cleanText(edit.lot); edit.location = cleanText(edit.location); await db.yarns.put($state.snapshot(edit) as Yarn); edit = null; };
  const n = (v: string, max = 9999) => Math.max(0, Math.min(max, +v || 0));
  /** H19: compara el inventario con lo que necesita el proyecto abierto. */
  const needs = $derived(project.current ? yarnUsage(project.current).map((u) => {
    const e = project.current!.palette.find((c) => c.id === u.colorRef);
    const have = yarns.value.find((y) => y.id === e?.yarnRef);
    const need = e ? skeins(u.meters, e.metersPerSkein || 100, 0.1) : 0;
    return { name: e?.colorName || e?.alias || '?', need, have: have?.stock ?? 0, linked: !!have };
  }) : []);
</script>

{#if yarns.value.length === 0}<p class="muted">{t('inv.empty')}</p>{/if}
{#each yarns.value as y (y.id)}
  <button class="card" style="text-align:left" onclick={() => (edit = structuredClone($state.snapshot(y)) as Yarn)}>
    <span class="row"><span style="width:22px;height:22px;border-radius:50%;background:{colorToHex(y.color)};border:1px solid var(--line)" aria-hidden="true"></span>
      <strong>{y.brand} {y.name}</strong></span>
    <span class="muted">{y.colorName} · {y.metersPerSkein} m · ×{y.stock} {y.location && `· ${y.location}`} {#if y.stock <= 1}· {t('inv.lowStock')}{/if}</span>
  </button>
{/each}
<button class="primary" onclick={() => (edit = blank())}>{t('inv.add')}</button>

{#if needs.length}
  <div class="card"><h3>{t('inv.canMake')}</h3>
    <ul>{#each needs as x (x.name)}<li>{x.name}: {x.need} / {x.have} — {x.have >= x.need ? t('inv.enough') : t('inv.missing')}</li>{/each}</ul>
    <h4>{t('inv.shopping')}</h4>
    <ul>{#each needs.filter((x) => x.have < x.need) as x (x.name)}<li>{x.name}: {x.need - x.have}</li>{/each}</ul>
  </div>
{/if}

{#if edit}
  <Sheet title={t('inv.add')} onclose={() => (edit = null)}>
    <label class="field">{t('inv.brand')}<input maxlength="40" bind:value={edit.brand} /></label>
    <label class="field">{t('inv.name')}<input maxlength="40" bind:value={edit.name} /></label>
    <label class="field">{t('inv.colorName')}<input maxlength="40" bind:value={edit.colorName} /></label>
    <label class="field">Color<input type="color" value={colorToHex(edit.color)} onchange={(e) => edit && (edit.color = hexToColor(e.currentTarget.value) ?? edit.color)} /></label>
    <label class="field">{t('inv.fiber')}<select bind:value={edit.fiber}>{#each FIBERS as f (f)}<option value={f}>{f}</option>{/each}</select></label>
    <label class="field">{t('inv.weight')}<input type="number" min="0" max="7" value={edit.weight} onchange={(e) => edit && (edit.weight = n(e.currentTarget.value, 7))} /></label>
    <label class="field">{t('inv.meters')}<input type="number" min="0" value={edit.metersPerSkein} onchange={(e) => edit && (edit.metersPerSkein = n(e.currentTarget.value))} /></label>
    <label class="field">{t('inv.grams')}<input type="number" min="0" value={edit.gramsPerSkein} onchange={(e) => edit && (edit.gramsPerSkein = n(e.currentTarget.value))} /></label>
    <label class="field">{t('inv.lot')}<input maxlength="30" bind:value={edit.lot} /></label>
    <label class="field">{t('inv.stock')}<input type="number" min="0" value={edit.stock} onchange={(e) => edit && (edit.stock = n(e.currentTarget.value, 999))} /></label>
    <label class="field">{t('inv.location')}<input maxlength="40" bind:value={edit.location} /></label>
    <div class="row"><button class="primary" onclick={save}>{t('save')}</button>
      <button class="danger" onclick={async () => { if (edit) await db.yarns.delete(edit.id); edit = null; }}>{t('delete')}</button></div>
  </Sheet>
{/if}
