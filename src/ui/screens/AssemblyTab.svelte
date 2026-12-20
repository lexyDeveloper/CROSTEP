<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, update, issues } from '../../services/app.svelte.ts';
  import { JOIN_TYPES, ACCESSORY_TYPES, type Anchor, type Join, type Placement } from '../../core/types.ts';
  import { colorToHex, hexToColor } from '../../core/text.ts';
  import { LIMITS } from '../../core/limits.ts';
  import { newId } from '../../core/ids.ts';
  import { hasCycle } from '../../core/validate.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';

  const p = $derived(project.current!);
  const cycle = $derived(hasCycle(p));
  const problems = $derived(issues().filter((i) => ['V06', 'V07', 'V10'].includes(i.code)));
  const anchorsOf = (pieceId: string) => p.pieces.find((x) => x.id === pieceId)?.anchors ?? [];
  const anchorLabel = (a: Anchor) => t('a.label', { r: a.roundNumber, a: Math.round(a.angle) });
  const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Number.isFinite(v) ? v : lo));

  function addAnchor(pieceId: string) {
    update((q) => {
      const x = q.pieces.find((z) => z.id === pieceId);
      if (x && x.anchors.length < LIMITS.anchors) x.anchors.push({ id: newId(), roundNumber: 1, angle: 0, offset: 0 });
    });
  }
  const modA = (pieceId: string, id: string, f: (a: Anchor) => void) =>
    update((q) => { const a = q.pieces.find((z) => z.id === pieceId)?.anchors.find((z) => z.id === id); if (a) f(a); });
  function delAnchor(pieceId: string, id: string) {
    update((q) => {
      const x = q.pieces.find((z) => z.id === pieceId);
      if (x) x.anchors = x.anchors.filter((a) => a.id !== id);
      q.joins = q.joins.filter((j) => j.childAnchor !== id && j.parentAnchor !== id);
      q.placements = q.placements.filter((z) => z.anchorRef !== id);
    });
  }
  function addJoin() {
    const [a, b] = p.pieces;
    if (!a || !b) return;
    update((q) => q.joins.push({
      id: newId(), childPiece: b.id, childAnchor: b.anchors[0]?.id ?? '', parentPiece: a.id, parentAnchor: a.anchors[0]?.id ?? '',
      joinType: 'sew', rotation: 0, tilt: 0, scale: 100, sewnStitches: 0, order: q.joins.length + 1,
    } satisfies Join));
  }
  const modJ = (id: string, f: (j: Join) => void) => update((q) => { const j = q.joins.find((z) => z.id === id); if (j) f(j); });
  function addPlacement() {
    const piece = p.pieces[0];
    if (!piece) return;
    update((q) => q.placements.push({
      id: newId(), type: 'safetyEye', pieceRef: piece.id, anchorRef: piece.anchors[0]?.id ?? '', count: 2, separation: 6, sizeMm: 9, color: 0x111111,
    } satisfies Placement));
  }
  const modP = (id: string, f: (j: Placement) => void) => update((q) => { const j = q.placements.find((z) => z.id === id); if (j) f(j); });
</script>

<div class="page">
  <h2>{t('sub.assembly')}</h2>
  {#if p.pieces.length < 1}<p class="empty">{t('a.needPieces')}</p>{/if}
  {#if cycle}<p class="notice" role="alert">{t('V10')}</p>{/if}
  {#each problems as i, k (k)}<p class="notice">{t(i.code as Key, i.params)}</p>{/each}

  <h3>{t('a.anchors')}</h3>
  {#each p.pieces as piece (piece.id)}
    <div class="card">
      <strong>{piece.name}</strong>
      {#each piece.anchors as a (a.id)}
        <div class="row">
          <label class="field grow">{t('a.round')}<input type="number" min="1" max="2000" value={a.roundNumber} onchange={(e) => modA(piece.id, a.id, (x) => (x.roundNumber = clamp(Math.round(e.currentTarget.valueAsNumber), 1, 2000)))} /></label>
          <label class="field grow">{t('a.angle')}<input type="number" min="0" max="359" value={a.angle} onchange={(e) => modA(piece.id, a.id, (x) => (x.angle = ((e.currentTarget.valueAsNumber % 360) + 360) % 360 || 0))} /></label>
          <label class="field grow">{t('a.offset')}<input type="number" min="-30" max="30" value={a.offset} onchange={(e) => modA(piece.id, a.id, (x) => (x.offset = clamp(e.currentTarget.valueAsNumber, -30, 30)))} /></label>
          <button class="icon danger" onclick={() => delAnchor(piece.id, a.id)} aria-label={t('delete')}><Icon name="trash" /></button>
        </div>
      {/each}
      <button onclick={() => addAnchor(piece.id)}>＋ {t('a.addAnchor')}</button>
    </div>
  {/each}

  <h3>{t('a.joins')}</h3>
  {#each p.joins as j (j.id)}
    <div class="card">
      <div class="cols2">
        <label class="field">{t('a.child')}
          <select value={j.childPiece} onchange={(e) => modJ(j.id, (x) => { x.childPiece = e.currentTarget.value; x.childAnchor = anchorsOf(x.childPiece)[0]?.id ?? ''; })}>
            {#each p.pieces as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
          </select></label>
        <label class="field">{t('a.anchor')}
          <select value={j.childAnchor} onchange={(e) => modJ(j.id, (x) => (x.childAnchor = e.currentTarget.value))}>
            {#each anchorsOf(j.childPiece) as a (a.id)}<option value={a.id}>{anchorLabel(a)}</option>{/each}
          </select></label>
        <label class="field">{t('a.parent')}
          <select value={j.parentPiece} onchange={(e) => modJ(j.id, (x) => { x.parentPiece = e.currentTarget.value; x.parentAnchor = anchorsOf(x.parentPiece)[0]?.id ?? ''; })}>
            {#each p.pieces as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
          </select></label>
        <label class="field">{t('a.anchor')}
          <select value={j.parentAnchor} onchange={(e) => modJ(j.id, (x) => (x.parentAnchor = e.currentTarget.value))}>
            {#each anchorsOf(j.parentPiece) as a (a.id)}<option value={a.id}>{anchorLabel(a)}</option>{/each}
          </select></label>
        <label class="field">{t('a.joinType')}
          <select value={j.joinType} onchange={(e) => modJ(j.id, (x) => (x.joinType = e.currentTarget.value as never))}>
            {#each JOIN_TYPES as k (k)}<option value={k}>{t(`join.${k}` as Key)}</option>{/each}
          </select></label>
        <label class="field">{t('a.sewn')}<input type="number" min="0" max="999" value={j.sewnStitches} onchange={(e) => modJ(j.id, (x) => (x.sewnStitches = clamp(Math.round(e.currentTarget.valueAsNumber), 0, 999)))} /></label>
        <label class="field">{t('a.rotation')}<input type="number" min="-180" max="180" value={j.rotation} onchange={(e) => modJ(j.id, (x) => (x.rotation = clamp(e.currentTarget.valueAsNumber, -180, 180)))} /></label>
        <label class="field">{t('a.tilt')}<input type="number" min="-180" max="180" value={j.tilt} onchange={(e) => modJ(j.id, (x) => (x.tilt = clamp(e.currentTarget.valueAsNumber, -180, 180)))} /></label>
        <label class="field">{t('a.scale')}<input type="number" min="25" max="400" value={j.scale} onchange={(e) => modJ(j.id, (x) => (x.scale = clamp(e.currentTarget.valueAsNumber, 25, 400)))} /></label>
      </div>
      <button class="danger" onclick={() => update((q) => (q.joins = q.joins.filter((z) => z.id !== j.id)))}>{t('delete')}</button>
    </div>
  {/each}
  <button disabled={p.pieces.length < 2 || p.joins.length >= LIMITS.joins} onclick={addJoin}>＋ {t('a.addJoin')}</button>

  <h3>{t('a.accessories')}</h3>
  {#each p.placements as a (a.id)}
    <div class="card">
      <div class="cols2">
        <label class="field">{t('m.kind')}
          <select value={a.type} onchange={(e) => modP(a.id, (x) => (x.type = e.currentTarget.value as never))}>
            {#each ACCESSORY_TYPES as k (k)}<option value={k}>{t(`acc.${k}` as Key)}</option>{/each}
          </select></label>
        <label class="field">{t('a.piece')}
          <select value={a.pieceRef} onchange={(e) => modP(a.id, (x) => { x.pieceRef = e.currentTarget.value; x.anchorRef = anchorsOf(x.pieceRef)[0]?.id ?? ''; })}>
            {#each p.pieces as x (x.id)}<option value={x.id}>{x.name}</option>{/each}
          </select></label>
        <label class="field">{t('a.anchor')}
          <select value={a.anchorRef} onchange={(e) => modP(a.id, (x) => (x.anchorRef = e.currentTarget.value))}>
            {#each anchorsOf(a.pieceRef) as k (k.id)}<option value={k.id}>{anchorLabel(k)}</option>{/each}
          </select></label>
        <label class="field">{t('p.quantity')}<input type="number" min="1" max="20" value={a.count} onchange={(e) => modP(a.id, (x) => (x.count = clamp(Math.round(e.currentTarget.valueAsNumber), 1, 20)))} /></label>
        <label class="field">{t('a.separation')}<input type="number" min="0" max="200" value={a.separation} onchange={(e) => modP(a.id, (x) => (x.separation = clamp(e.currentTarget.valueAsNumber, 0, 200)))} /></label>
        <label class="field">{t('a.size')}<input type="number" min="1" max="200" value={a.sizeMm} onchange={(e) => modP(a.id, (x) => (x.sizeMm = clamp(e.currentTarget.valueAsNumber, 1, 200)))} /></label>
        <label class="field">{t('r.color')}<input type="color" value={colorToHex(a.color)} onchange={(e) => modP(a.id, (x) => (x.color = hexToColor(e.currentTarget.value) ?? x.color))} /></label>
      </div>
      <button class="danger" onclick={() => update((q) => (q.placements = q.placements.filter((z) => z.id !== a.id)))}>{t('delete')}</button>
    </div>
  {/each}
  <button disabled={p.pieces.length < 1 || p.placements.length >= LIMITS.placements} onclick={addPlacement}>＋ {t('a.addAccessory')}</button>
</div>
