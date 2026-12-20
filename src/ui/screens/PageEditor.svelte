<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, update, toast } from '../../services/app.svelte.ts';
  import { newDesign } from '../../pdf/defaults.ts';
  import { block } from '../../pdf/defaults.ts';
  import { BLOCK_TYPES, type PdfBlock, type PdfDesign } from '../../core/types.ts';
  import { cleanText, colorToHex, hexToColor } from '../../core/text.ts';
  import { db } from '../../adapters/db.ts';
  import { format } from '../../services/format.ts';
  import { saveFile, pickFile } from '../../adapters/files.ts';
  import { newId } from '../../core/ids.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';

  import TemplatePreview from '../components/TemplatePreview.svelte';
  import { SAMPLE_PATTERN } from '../../pdf/sample.ts';
  /** `standalone`: edita una plantilla guardada en «Mis plantillas», sin proyecto de por medio. */
  let { onclose, standalone }: { onclose: () => void; standalone?: { id: string; name: string; design: PdfDesign } } = $props();
  const p = $derived(project.current ?? SAMPLE_PATTERN);
  // svelte-ignore state_referenced_locally
  let local = $state<PdfDesign | null>(standalone ? (JSON.parse(JSON.stringify(standalone.design)) as PdfDesign) : null);
  // svelte-ignore state_referenced_locally
  let tplName = $state(standalone?.name ?? project.current?.title ?? '');
  const d = $derived(local ?? p.pdfDesign ?? newDesign('classic', p));
  let sel = $state<string | null>(null);
  let lib = $state(false);
  let q = $state('');

  const ensure = (f: (x: PdfDesign) => void) => {
    if (local) f(local);
    else update((pp) => { pp.pdfDesign ??= newDesign('classic', pp); f(pp.pdfDesign); });
  };
  const blk = (id: string) => d.blocks.find((b) => b.id === id);
  /** Páginas = segmentos entre saltos de página fijados; el motor reparte el resto. */
  const pages = $derived.by(() => {
    const out: PdfBlock[][] = [[]];
    for (const b of d.blocks) { if (b.type === 'pagebreak') out.push([]); else out.at(-1)!.push(b); }
    return out;
  });
  const flat = (ps: PdfBlock[][]) => ps.flatMap((pg, i) => (i < ps.length - 1 ? [...pg, block('pagebreak', { id: newId() })] : pg));
  const setPages = (ps: PdfBlock[][]) => ensure((x) => (x.blocks = flat(ps)));
  function movePage(i: number, dir: -1 | 1) {
    const j = i + dir; if (j < 0 || j >= pages.length) return;
    const ps = pages.map((x) => [...x]); [ps[i], ps[j]] = [ps[j]!, ps[i]!]; setPages(ps);
  }
  const dupPage = (i: number) => { const ps = pages.map((x) => [...x]); ps.splice(i + 1, 0, ps[i]!.map((b) => ({ ...b, id: newId() }))); setPages(ps); };
  const delPage = (i: number) => { if (pages.length < 2) return; const ps = pages.map((x) => [...x]); ps.splice(i, 1); setPages(ps); };
  const newPage = () => setPages([...pages.map((x) => [...x]), []]);
  function moveBlock(id: string, dir: -1 | 1) {
    ensure((x) => { const i = x.blocks.findIndex((b) => b.id === id), j = i + dir; if (i < 0 || j < 0 || j >= x.blocks.length) return; [x.blocks[i], x.blocks[j]] = [x.blocks[j]!, x.blocks[i]!]; });
  }
  const mod = (id: string, f: (b: PdfBlock) => void) => ensure((x) => { const b = x.blocks.find((y) => y.id === id); if (b) f(b); });
  function add(type: PdfBlock['type']) { ensure((x) => x.blocks.push(block(type, { id: newId() }))); lib = false; }
  const remove = (id: string) => { ensure((x) => (x.blocks = x.blocks.filter((b) => b.id !== id))); sel = null; };
  const filtered = $derived(BLOCK_TYPES.filter((b) => b !== 'pagebreak' && t(`blk.${b}` as Key).toLowerCase().includes(q.toLowerCase())));
  const reset = () => {
    if (local) local = newDesign((local.template as 'classic') ?? 'classic', SAMPLE_PATTERN);
    else update((pp) => { pp.pdfDesign = newDesign((pp.pdfDesign?.template as 'classic') ?? 'classic', pp); });
  };

  /** Guarda (o actualiza) la plantilla en «Mis plantillas»: queda disponible para cualquier proyecto. */
  async function saveToMine() {
    const name = cleanText(tplName).slice(0, 60) || t('tpl.new');
    const design = JSON.parse(JSON.stringify(d)) as PdfDesign;
    await db.templates.put({ id: standalone?.id ?? newId(), type: 'pdf', name, design });
    toast(t('tpl.saved'));
    if (standalone) onclose();
  }
  /** Exporta la plantilla como archivo .crostpl para compartirla. */
  async function saveTpl() {
    const bytes = await format('exportTemplate', { name: tplName || p.title, design: JSON.parse(JSON.stringify(d)) as PdfDesign });
    await saveFile(`${tplName || p.title}.crostpl`, bytes, 'application/octet-stream');
    toast(t('file.done'));
  }
  async function loadTpl() {
    const f = await pickFile('.crostpl'); if (!f) return;
    try { const r = await format('importTemplate', f.bytes); if (r.design) { if (local) local = r.design as PdfDesign; else update((pp) => (pp.pdfDesign = r.design as PdfDesign)); } }
    catch { toast(t('err.corrupt'), { error: true }); }
  }
</script>

<Sheet title={standalone ? t('tpl.edit') : t('ed.title')} {onclose}>
  <TemplatePreview design={d} />
  <div class="card">
    <label class="field">{t('tpl.name')}<input maxlength="60" bind:value={tplName} /></label>
    <button class="primary" onclick={saveToMine}>{standalone ? t('tpl.update') : t('tpl.save')}</button>
  </div>
  <p class="muted">{t('ed.autoNote')}</p>
  <div class="card">
    <h3>{t('ed.brand')}</h3>
    <label class="field">{t('ed.accent')}<input type="color" value={colorToHex(d.accent)} onchange={(e) => ensure((x) => (x.accent = hexToColor(e.currentTarget.value) ?? x.accent))} /></label>
    <label class="field">{t('ed.header')}<input maxlength="80" value={d.header} onchange={(e) => ensure((x) => (x.header = cleanText(e.currentTarget.value)))} /></label>
    <label class="field">{t('ed.footer')}<input maxlength="80" value={d.footer} onchange={(e) => ensure((x) => (x.footer = cleanText(e.currentTarget.value)))} /></label>
    <label class="field">{t('ed.margin')}<input type="number" min="8" max="30" value={d.margin} onchange={(e) => ensure((x) => (x.margin = Math.min(30, Math.max(8, +e.currentTarget.value || 15))))} /></label>
    <label class="field">{t('ed.textScale')}<input type="range" min="0.8" max="1.4" step="0.05" value={d.textScale} onchange={(e) => ensure((x) => (x.textScale = +e.currentTarget.value))} /></label>
  </div>

  {#each pages as pg, i (i)}
    <section class="card" aria-label={t('ed.page', { n: i + 1 })}>
      <div class="row"><strong class="grow">{t('ed.page', { n: i + 1 })}</strong>
        <button class="icon" aria-label={t('ed.pageUp')} onclick={() => movePage(i, -1)}><Icon name="up" /></button>
        <button class="icon" aria-label={t('ed.pageDown')} onclick={() => movePage(i, 1)}><Icon name="down" /></button>
        <button class="icon" aria-label={t('ed.pageDup')} onclick={() => dupPage(i)}>⧉</button>
        <button class="icon" aria-label={t('ed.pageDel')} onclick={() => delPage(i)}><Icon name="close" /></button></div>
      {#each pg as b (b.id)}
        <div class="row" style="border:1px solid var(--line);border-radius:8px;padding:6px;opacity:{b.hidden ? 0.5 : 1}">
          <button class="grow" style="text-align:left" onclick={() => (sel = b.id)}>{t(`blk.${b.type}` as Key)}{b.hidden ? ` (${t('ed.hidden')})` : ''}</button>
          <button class="icon" aria-label={t('r.moveUp')} onclick={() => moveBlock(b.id, -1)}><Icon name="up" /></button>
          <button class="icon" aria-label={t('r.moveDown')} onclick={() => moveBlock(b.id, 1)}><Icon name="down" /></button>
        </div>
      {/each}
    </section>
  {/each}
  <div class="row"><button onclick={newPage}>{t('ed.newPage')}</button><button class="primary" onclick={() => (lib = true)}>{t('ed.addBlock')}</button></div>
  <div class="row"><button onclick={saveTpl}>{t('ed.saveTpl')}</button><button onclick={loadTpl}>{t('ed.loadTpl')}</button><button class="danger" onclick={reset}>{t('ed.reset')}</button></div>
</Sheet>

{#if lib}
  <Sheet title={t('ed.addBlock')} onclose={() => (lib = false)}>
    <input type="search" placeholder={t('ed.search')} aria-label={t('ed.search')} bind:value={q} />
    <div class="chips" style="flex-wrap:wrap">{#each filtered as b (b)}<button onclick={() => add(b)}>{t(`blk.${b}` as Key)}</button>{/each}</div>
  </Sheet>
{/if}

{#if sel && blk(sel)}
  {@const b = blk(sel)!}
  <Sheet title={t(`blk.${b.type}` as Key)} onclose={() => (sel = null)}>
    <label class="row"><input type="checkbox" checked={!b.hidden} onchange={(e) => mod(b.id, (x) => (x.hidden = !e.currentTarget.checked))} />{t('ed.visible')}</label>
    {#if b.type === 'text' || b.type === 'tips' || b.type === 'qr' || b.type === 'image'}
      <label class="field">{b.type === 'qr' ? 'https://' : t('ed.text')}<textarea maxlength="2000" rows="4" value={b.text} onchange={(e) => mod(b.id, (x) => (x.text = cleanText(e.currentTarget.value)))}></textarea></label>
    {/if}
    {#if b.type === 'image'}
      <label class="field">{t('ed.image')}
        <select value={b.mediaRef ?? ''} onchange={(e) => mod(b.id, (x) => (x.mediaRef = e.currentTarget.value || undefined))}>
          <option value="">—</option>{#each p.media as m (m.id)}<option value={m.id}>{m.alt || m.id.slice(0, 6)}</option>{/each}</select></label>
    {/if}
    <label class="field">{t('ed.size')}<select value={b.size} onchange={(e) => mod(b.id, (x) => (x.size = e.currentTarget.value as 's'))}>{#each ['s', 'm', 'l'] as s (s)}<option value={s}>{t(`size.${s}` as Key)}</option>{/each}</select></label>
    <label class="field">{t('ed.align')}<select value={b.align} onchange={(e) => mod(b.id, (x) => (x.align = e.currentTarget.value as 'left'))}><option value="left">{t('ed.left')}</option><option value="center">{t('ed.center')}</option></select></label>
    <label class="row"><input type="checkbox" checked={b.border} onchange={(e) => mod(b.id, (x) => (x.border = e.currentTarget.checked))} />{t('ed.border')}</label>
    <button class="danger" onclick={() => remove(b.id)}>{t('delete')}</button>
  </Sheet>
{/if}
