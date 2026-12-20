<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { project, update, toast, identity, settings } from '../../services/app.svelte.ts';
  import { db, type SaleRecord } from '../../adapters/db.ts';
  import { live } from '../live.svelte.ts';
  import { buildPdf, defaultOptions } from '../../services/pdf.ts';
  import { format } from '../../services/format.ts';
  import { mediaOf, mediaBytes } from '../../services/projects.ts';
  import { checklist, listing, salePackage } from '../../services/sale.ts';
  import { newDesign } from '../../pdf/defaults.ts';
  import { patternPrice } from '../../core/calculators.ts';
  import { newId } from '../../core/ids.ts';
  import { cleanText, safeFileName, safeUrl } from '../../core/text.ts';
  import { validatePattern } from '../../core/validate.ts';
  import { toCsv } from '../../format/exports.ts';
  import { openExternal, saveFile, copyText } from '../../adapters/files.ts';
  import { COMMERCE_MODES, type Commerce } from '../../core/types.ts';
  import { t, tx } from '../i18n/index.svelte.ts';
  import { onDestroy } from 'svelte';

  const p = $derived(project.current!);
  const lang = $derived(settings.lang === 'en' ? 'en' : 'es');
  const blank = (): Commerce => ({ mode: 'free', price: 0, currency: 'USD', listingTitle: '', listingText: '', listingTags: [], donationUrl: '', listings: [] });
  const c = $derived(p.commerce ?? blank());
  const mod = (f: (x: Commerce) => void) => update((q) => { q.commerce ??= blank(); f(q.commerce); });
  let manual = $state<Record<string, boolean>>({});
  const items = $derived(checklist(p, manual));
  const blocked = $derived(validatePattern(p).some((i) => i.severity === 'error'));
  let busy = $state(false);
  const sales = live(() => db.sales.orderBy('date').reverse().toArray(), [] as SaleRecord[]);
  onDestroy(() => sales.stop());

  const l = $derived(listing(p, lang));
  const regenerate = () => mod((x) => { const g = listing({ ...p, commerce: undefined } as typeof p, lang); x.listingTitle = g.title; x.listingText = g.description; x.listingTags = g.tags; });

  // Calculadora de precio (H27)
  let calc = $state({ designHours: 20, testHours: 5, hourlyRate: 5, expectedSales: 50, feePercent: 6.5, feeFixed: 0.2, taxPercent: 0, discountPercent: 0 });
  const priceInfo = $derived(patternPrice(calc));

  async function pack() {
    if (blocked) return toast(t('sale.blocked'), { error: true });
    busy = true;
    try {
      const id = await identity();
      const snap = $state.snapshot(p) as typeof p;
      const design = snap.pdfDesign ?? newDesign('classic', snap);
      const buyer = '';
      const pdf = await buildPdf(snap, design, { ...defaultOptions(), labels: lang, watermark: c.mode === 'paid' ? buyer : '' });
      const crostep = await format('exportProject', snap, await mediaOf(snap), { secretKey: id.secretKey });
      const images: { name: string; bytes: Uint8Array }[] = [];
      for (const m of snap.media) { const b = await mediaBytes(m.id); if (b) images.push({ name: m.alt || m.id, bytes: b }); }
      const fee = c.price * 0.065 + 0.2;
      const zip = salePackage({ pattern: snap, lang, pdf: pdf.bytes, pdfName: pdf.fileName, crostep, images, price: c.mode === 'paid' ? { value: c.price, currency: c.currency, fee: Math.round(fee * 100) / 100 } : undefined });
      await saveFile(`${safeFileName(p.title) || 'patron'}-venta.zip`, zip, 'application/zip');
      toast(t('sale.packageDone'));
    } catch { toast(t('err.corrupt'), { error: true }); } finally { busy = false; }
  }

  let nw = $state({ date: new Date().toISOString().slice(0, 10), channel: 'Etsy', order: '', code: '', price: 0, fee: 0 });
  async function addSale() {
    await db.sales.put({ id: newId(), date: nw.date, channel: cleanText(nw.channel).slice(0, 30), order: cleanText(nw.order).slice(0, 40), code: cleanText(nw.code).slice(0, 40), price: Math.max(0, +nw.price || 0), fee: Math.max(0, +nw.fee || 0), version: String(p.revision), title: p.title });
    nw.order = ''; nw.code = '';
  }
  const exportCsv = () => saveFile('ventas.csv', new TextEncoder().encode(toCsv([['date', 'channel', 'order', 'code', 'price', 'fee', 'version', 'title'], ...sales.value.map((s) => [s.date, s.channel, s.order, s.code, s.price, s.fee, s.version, s.title])])), 'text/csv');
  const STORES = [['Etsy', 'https://www.etsy.com/your/shops/me/tools/listings/create'], ['Ravelry', 'https://www.ravelry.com/pattern/new'], ['Payhip', 'https://payhip.com/product/add'], ['Ko-fi', 'https://ko-fi.com/shop']] as const;
</script>

<div class="page" style="display:grid;gap:12px">
  <div class="card">
    <label class="field">{t('sale.mode')}
      <select value={c.mode} onchange={(e) => mod((x) => (x.mode = e.currentTarget.value as Commerce['mode']))}>{#each COMMERCE_MODES as m (m)}<option value={m}>{tx('mode', m)}</option>{/each}</select></label>
    {#if c.mode === 'free'}<p class="muted">{t('sale.freeNote')}</p>{/if}
    {#if c.mode === 'paid'}
      <div class="row">
        <label class="field grow">{t('sale.price')}<input type="number" min="0" step="0.01" value={c.price} onchange={(e) => mod((x) => (x.price = Math.max(0, +e.currentTarget.value || 0)))} /></label>
        <label class="field">{t('sale.currency')}<input maxlength="3" size="4" value={c.currency} onchange={(e) => mod((x) => (x.currency = e.currentTarget.value.toUpperCase().slice(0, 3)))} /></label>
      </div>
    {/if}
    {#if c.mode === 'donation'}
      <label class="field">{t('sale.donationUrl')}<input type="url" inputmode="url" value={c.donationUrl} onchange={(e) => mod((x) => (x.donationUrl = safeUrl(e.currentTarget.value) ?? ''))} /></label>
    {/if}
  </div>

  <div class="card">
    <h3>{t('sale.listing')}</h3>
    <label class="field">{t('sale.listTitle')}<input maxlength="140" value={c.listingTitle || l.title} onchange={(e) => mod((x) => (x.listingTitle = cleanText(e.currentTarget.value)))} /></label>
    <label class="field">{t('sale.listText')}<textarea rows="8" maxlength="5000" value={c.listingText || l.description} onchange={(e) => mod((x) => (x.listingText = e.currentTarget.value.slice(0, 5000)))}></textarea></label>
    <label class="field">{t('sale.tags')}<input value={(c.listingTags.length ? c.listingTags : l.tags).join(', ')} onchange={(e) => mod((x) => (x.listingTags = e.currentTarget.value.split(',').map((s) => cleanText(s).slice(0, 20)).filter(Boolean).slice(0, 13)))} /></label>
    <div class="row"><button onclick={regenerate}>{t('sale.regenerate')}</button><button onclick={async () => { await copyText(`${c.listingTitle || l.title}\n\n${c.listingText || l.description}`); toast(t('copy')); }}>{t('sale.copy')}</button></div>
  </div>

  <div class="card">
    <h3>{t('sale.checklist')}</h3>
    <ul style="list-style:none;padding:0;display:grid;gap:6px">
      {#each items as it (it.id)}
        <li class="row">
          {#if it.manual}<label class="row"><input type="checkbox" checked={it.ok} onchange={(e) => (manual[it.id] = e.currentTarget.checked)} />{tx('chk', it.id)}</label>
          {:else}<Icon name={it.ok ? 'check' : 'close'} size={18} label={it.ok ? t('ok') : t('fail')} /><span class:errtext={!it.ok}>{tx('chk', it.id)}</span>{/if}
        </li>
      {/each}
    </ul>
    {#if blocked}<p class="errtext" role="alert">{t('sale.blocked')}</p>{/if}
    <button class="primary" disabled={busy || blocked} onclick={pack}>{t('sale.package')}</button>
    <p class="muted">{t('sale.copyright')}</p>
  </div>

  <details class="card"><summary>{t('sale.price')} (H27)</summary>
    {#each Object.keys(calc) as k (k)}
      <label class="field">{k}<input type="number" min="0" step="any" bind:value={calc[k as keyof typeof calc]} /></label>
    {/each}
    {#if priceInfo}<p><strong>{priceInfo.price} {c.currency}</strong> · neto {priceInfo.net} · {priceInfo.breakEven}</p>
      <button onclick={() => mod((x) => (x.price = priceInfo.price))}>{t('apply')}</button>{/if}
  </details>

  <div class="card">
    <h3>{t('sale.channels')}</h3>
    <div class="row">{#each STORES as [name, url] (name)}<button onclick={() => openExternal(url)}>{t('sale.open', { name })}</button>{/each}</div>
  </div>

  <details class="card"><summary>{t('sale.ledger')}</summary>
    <p class="muted">{t('sale.ledgerNote')}</p>
    <label class="field">{t('sale.date')}<input type="date" bind:value={nw.date} /></label>
    <label class="field">{t('sale.channel')}<input maxlength="30" bind:value={nw.channel} /></label>
    <label class="field">{t('sale.order')}<input maxlength="40" bind:value={nw.order} /></label>
    <label class="field">{t('sale.code')}<input maxlength="40" bind:value={nw.code} /></label>
    <div class="row"><label class="field grow">{t('sale.price')}<input type="number" min="0" step="0.01" bind:value={nw.price} /></label><label class="field grow">{t('sale.fee')}<input type="number" min="0" step="0.01" bind:value={nw.fee} /></label></div>
    <button class="primary" onclick={addSale}>{t('sale.addSale')}</button>
    <ul>{#each sales.value as s (s.id)}<li>{s.date} · {s.channel} · {s.order} · {s.price}</li>{/each}</ul>
    <button onclick={exportCsv}>{t('sale.exportCsv')}</button>
  </details>
</div>
