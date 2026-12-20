<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import { colorToHex } from '../../core/text.ts';
  import type { PdfBlock, PdfDesign } from '../../core/types.ts';

  /** Representación de cómo quedará el PDF con esta plantilla: usa datos de muestra, no los del proyecto. */
  let { design, scale = 1 }: { design: PdfDesign; scale?: number } = $props();

  const SIZES = { A4: [210, 297], letter: [215.9, 279.4], A5: [148, 210], 'half-letter': [139.7, 215.9] } as const;
  const dims = $derived(SIZES[design.pageSize] ?? SIZES.A4);
  const accent = $derived(colorToHex(design.accent));
  const pages = $derived.by(() => {
    const out: PdfBlock[][] = [[]];
    for (const b of design.blocks) { if (b.type === 'pagebreak') out.push([]); else if (!b.hidden) out.at(-1)!.push(b); }
    return out.filter((pg, i) => pg.length > 0 || out.length === 1 || i === 0);
  });
  let current = $state(0);
  $effect(() => { if (current > pages.length - 1) current = Math.max(0, pages.length - 1); });
  const shown = $derived(pages[current] ?? []);
  const SWATCHES = ['#57e389', '#f6d32d', '#ff7800', '#c061cb', '#3584e4'];
  const bars = (n: number, seed: number) => Array.from({ length: n }, (_, i) => 38 + ((i * 37 + seed * 17) % 55));
  const label = (b: PdfBlock) => t(`blk.${b.type}` as Key);
  const heroH = (s: PdfBlock['size']) => (s === 'l' ? 62 : s === 'm' ? 44 : 28);
  const sw = (s: PdfBlock['size']) => (s === 'l' ? 11 : s === 'm' ? 8 : 5.5);
</script>

<div class="pv">
  <div class="pv-bar">
    <span class="muted">{t('pv.hint')}</span>
    {#if pages.length > 1}
      <div class="pv-pages" role="group" aria-label={t('pv.pages')}>
        {#each pages.keys() as i (i)}
          <button class="icon" aria-pressed={i === current} aria-label={t('ed.page', { n: i + 1 })} onclick={() => (current = i)}>{i + 1}</button>
        {/each}
      </div>
    {/if}
  </div>
  <div class="pv-wrap" style="--pw:{dims[0]};--ph:{dims[1]};--m:{design.margin};--ts:{design.textScale * scale};--accent-pv:{accent}">
    <div class="pv-page" aria-label={t('pv.page', { n: current + 1, total: pages.length })} role="img">
      {#if design.header}<div class="pv-head">{design.header}</div>{/if}
      <div class="pv-body">
        {#each shown as b (b.id)}
          <section class="pv-block" class:bordered={b.border} data-align={b.align} data-type={b.type}>
            {#if b.type === 'cover'}
              <div class="pv-hero" style="height:calc({heroH(b.size)} * var(--u))"><Icon name="bear" size={44} /></div>
              <h4 class="pv-title">{t('pv.title')}</h4>
              <p class="pv-sub">{t('pv.subtitle')}</p>
              <p class="pv-by">{t('pv.by')}</p>
            {:else if b.type === 'palette'}
              <h5>{label(b)}</h5>
              <div class="pv-sw">{#each SWATCHES as c (c)}<span style="background:{c};width:calc({sw(b.size)} * var(--u));height:calc({sw(b.size)} * var(--u))"></span>{/each}</div>
            {:else if b.type === 'pieces'}
              <h5>{label(b)}</h5>
              {#each ['pv.r1', 'pv.r2', 'pv.r3', 'pv.r4'] as k, i (k)}<p class="pv-round"><b>{i + 1}</b> {t(k as Key)}</p>{/each}
            {:else if b.type === 'chart'}
              <h5>{label(b)}</h5>
              <div class="pv-chart">{#each Array.from({ length: 48 }, (_, i) => i) as i (i)}<span class:on={(i * 7 + (i >> 3)) % 5 < 2}></span>{/each}</div>
            {:else if b.type === 'steps' || b.type === 'gallery' || b.type === 'image' || b.type === 'assembly'}
              <h5>{label(b)}</h5>
              <div class="pv-photos">{#each [0, 1, 2] as i (i)}<span><Icon name={b.type === 'assembly' ? 'shapes' : 'camera'} size={22} /></span>{/each}</div>
              {#if b.type === 'image' && b.text}<p class="pv-cap">{b.text}</p>{/if}
            {:else if b.type === 'qr'}
              <div class="pv-qr" aria-hidden="true">{#each Array.from({ length: 49 }, (_, i) => i) as i (i)}<span class:on={(i * 13 + (i >> 2)) % 3 !== 0}></span>{/each}</div>
              {#if b.text}<p class="pv-cap">{b.text}</p>{/if}
            {:else if b.type === 'divider'}
              <hr />
            {:else if b.type === 'materials' || b.type === 'shopping' || b.type === 'counter'}
              <h5>{label(b)}</h5>
              {#each bars(4, b.type.length) as w, i (i)}<p class="pv-check"><i></i><span class="bar" style="width:{w}%"></span></p>{/each}
            {:else if b.type === 'abbreviations'}
              <h5>{label(b)}</h5>
              <div class="pv-two">{#each bars(6, 3) as w, i (i)}<p><b>{['pb', 'aum', 'dism', 'cad', 'pbj', 'pa'][i]}</b><span class="bar" style="width:{w}%"></span></p>{/each}</div>
            {:else}
              <h5>{label(b)}</h5>
              {#if (b.type === 'text' || b.type === 'tips') && b.text}<p class="pv-cap">{b.text}</p>{:else}
                {#each bars(b.type === 'license' || b.type === 'credits' ? 2 : 3, b.type.length) as w, i (i)}<p><span class="bar" style="width:{w}%"></span></p>{/each}
              {/if}
            {/if}
          </section>
        {/each}
      </div>
      <div class="pv-foot"><span>{design.footer}</span><span>{current + 1}</span></div>
    </div>
  </div>
</div>
