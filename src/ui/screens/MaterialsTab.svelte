<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, update, toast } from '../../services/app.svelte.ts';
  import { db } from '../../adapters/db.ts';
  import { paletteEntry } from '../../core/project.ts';
  import { materialTable, yarnUsage } from '../../core/materials.ts';
  import { LIMITS } from '../../core/limits.ts';
  import { cleanText, colorToHex, hexToColor } from '../../core/text.ts';
  import { FIBERS, ROLES, TOOL_KINDS, UNITS, type Material, type PaletteEntry, type Yarn } from '../../core/types.ts';
  import { newId } from '../../core/ids.ts';
  import { live } from '../live.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import { stitchMap } from '../../core/catalog.ts';
  import Sheet from '../components/Sheet.svelte';

  const p = $derived(project.current!);
  const yarns = live(() => db.yarns.toArray(), [] as Yarn[]);
  $effect(() => () => yarns.stop());
  const usage = $derived(new Map(yarnUsage(p).map((u) => [u.colorRef, u])));
  const table = $derived(materialTable(p, (k) => t(`acc.${k}` as Key)));
  let picker = $state(false);
  void stitchMap;

  const inUse = (id: string) =>
    p.pieces.some((x) => x.startColor === id || JSON.stringify(x.rounds).includes(id));
  function addColor() {
    if (p.palette.length >= LIMITS.palette) return;
    update((q) => q.palette.push(paletteEntry(`Color ${String.fromCharCode(65 + q.palette.length)}`, 0x7a8cc4)));
  }
  function removeColor(id: string) {
    if (inUse(id)) return toast(t('m.inUse'), { error: true });
    update((q) => (q.palette = q.palette.filter((c) => c.id !== id)));
  }
  const mod = (id: string, f: (c: PaletteEntry) => void) => update((q) => { const c = q.palette.find((x) => x.id === id); if (c) f(c); });
  function fromYarn(y: Yarn) {
    update((q) => {
      const e = paletteEntry(cleanText(y.colorName).slice(0, 30) || `Color ${q.palette.length + 1}`, y.color, y.colorName);
      Object.assign(e, { brand: y.brand, yarnName: y.name, fiber: y.fiber, weight: y.weight, metersPerSkein: y.metersPerSkein, yarnRef: y.id });
      q.palette.push(e);
    });
    picker = false;
  }
  function addMaterial() {
    update((q) => q.materials.push({ id: newId(), kind: 'other', name: '', spec: '', quantity: 1, unit: 'pieza', purchaseHint: '' }));
  }
  const modM = (id: string, f: (m: Material) => void) => update((q) => { const m = q.materials.find((x) => x.id === id); if (m) f(m); });
</script>

<div class="page">
  <h2>{t('m.palette')}</h2>
  {#each p.palette as c (c.id)}
    <div class="card">
      <div class="row">
        <input type="color" value={colorToHex(c.color)} aria-label={t('m.colorName')} onchange={(e) => mod(c.id, (x) => (x.color = hexToColor(e.currentTarget.value) ?? x.color))} />
        <label class="field grow">{t('m.alias')}<input value={c.alias} maxlength="30" onchange={(e) => mod(c.id, (x) => (x.alias = cleanText(e.currentTarget.value).slice(0, 30) || x.alias))} /></label>
        <button class="icon danger" onclick={() => removeColor(c.id)} aria-label={t('delete')}><Icon name="trash" /></button>
      </div>
      <div class="cols2">
        <label class="field">{t('m.colorName')}<input value={c.colorName} maxlength="60" onchange={(e) => mod(c.id, (x) => (x.colorName = cleanText(e.currentTarget.value).slice(0, 60)))} /></label>
        <label class="field">{t('m.role')}
          <select value={c.role} onchange={(e) => mod(c.id, (x) => (x.role = e.currentTarget.value as never))}>
            {#each ROLES as r (r)}<option value={r}>{t(`role.${r}` as Key)}</option>{/each}
          </select></label>
        <label class="field">{t('m.brand')}<input value={c.brand} maxlength="60" onchange={(e) => mod(c.id, (x) => (x.brand = cleanText(e.currentTarget.value).slice(0, 60)))} /></label>
        <label class="field">{t('m.yarn')}<input value={c.yarnName} maxlength="60" onchange={(e) => mod(c.id, (x) => (x.yarnName = cleanText(e.currentTarget.value).slice(0, 60)))} /></label>
        <label class="field">{t('m.fiber')}
          <select value={c.fiber} onchange={(e) => mod(c.id, (x) => (x.fiber = e.currentTarget.value as never))}>
            {#each FIBERS as f (f)}<option value={f}>{t(`fiber.${f}` as Key)}</option>{/each}
          </select></label>
        <label class="field">{t('m.weight')}<input type="number" min="0" max="7" value={c.weight} onchange={(e) => mod(c.id, (x) => (x.weight = Math.min(7, Math.max(0, Math.round(e.currentTarget.valueAsNumber) || 0))))} /></label>
        <label class="field">{t('m.mps')}<input type="number" min="1" max="5000" value={c.metersPerSkein} onchange={(e) => mod(c.id, (x) => (x.metersPerSkein = Math.min(5000, Math.max(1, e.currentTarget.valueAsNumber || 100))))} /></label>
      </div>
      {#if usage.get(c.id)}<p class="muted">{t('m.usage', { m: Math.round(usage.get(c.id)!.meters), s: usage.get(c.id)!.skeins })}</p>{/if}
    </div>
  {/each}
  <div class="row">
    <button onclick={addColor}>＋ {t('m.addColor')}</button>
    <button onclick={() => (picker = true)}>{t('m.fromInventory')}</button>
  </div>

  <h2>{t('m.materials')}</h2>
  {#each p.materials as m (m.id)}
    <div class="card">
      <div class="cols2">
        <label class="field">{t('m.kind')}
          <select value={m.kind} onchange={(e) => modM(m.id, (x) => (x.kind = e.currentTarget.value as never))}>
            {#each TOOL_KINDS as k (k)}<option value={k}>{t(`kind.${k}` as Key)}</option>{/each}
          </select></label>
        <label class="field">{t('name')}<input value={m.name} maxlength="80" onchange={(e) => modM(m.id, (x) => (x.name = cleanText(e.currentTarget.value).slice(0, 80)))} /></label>
        <label class="field">{t('m.spec')}<input value={m.spec} maxlength="120" onchange={(e) => modM(m.id, (x) => (x.spec = cleanText(e.currentTarget.value).slice(0, 120)))} /></label>
        <label class="field">{t('m.hint')}<input value={m.purchaseHint} maxlength="120" onchange={(e) => modM(m.id, (x) => (x.purchaseHint = cleanText(e.currentTarget.value).slice(0, 120)))} /></label>
        <label class="field">{t('m.qty')}<input type="number" min="0" step="any" value={m.quantity} onchange={(e) => modM(m.id, (x) => (x.quantity = Math.max(0, e.currentTarget.valueAsNumber || 0)))} /></label>
        <label class="field">{t('m.unit')}
          <select value={m.unit} onchange={(e) => modM(m.id, (x) => (x.unit = e.currentTarget.value as never))}>
            {#each UNITS as u (u)}<option value={u}>{t(`unit.${u}` as Key)}</option>{/each}
          </select></label>
      </div>
      <button class="danger" onclick={() => update((q) => (q.materials = q.materials.filter((x) => x.id !== m.id)))}>{t('delete')}</button>
    </div>
  {/each}
  <button onclick={addMaterial}>＋ {t('m.addMaterial')}</button>

  <h3>{t('m.table')}</h3>
  <table>
    <tbody>
      {#each table as r, i (i)}
        <tr><td>{r.name || t(`kind.${r.kind}` as Key)}{r.spec ? ` · ${r.spec}` : ''}</td><td>{r.quantity} {t(`unit.${r.unit}` as Key)}</td><td class="muted">{r.auto ? t('m.auto') : ''}</td></tr>
      {/each}
    </tbody>
  </table>
</div>

{#if picker}
  <Sheet title={t('m.fromInventory')} onclose={() => (picker = false)}>
    {#if yarns.value.length === 0}<p class="empty">{t('y.empty')}</p>{/if}
    {#each yarns.value as y (y.id)}
      <button onclick={() => fromYarn(y)}><span class="swatch" style:background={colorToHex(y.color)}></span> {y.brand} {y.name} · {y.colorName}</button>
    {/each}
  </Sheet>
{/if}
