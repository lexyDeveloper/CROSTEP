<script lang="ts">
  import { Icon } from './icons/index.ts';
  import { onMount } from 'svelte';
  import { boot, project, redo, retrySave, settings, ui, undo, type Tab } from '../services/app.svelte.ts';
  import { t } from './i18n/index.svelte.ts';
  import { pieceTotals } from '../core/count.ts';
  import { stitchMap } from '../core/catalog.ts';
  import Welcome from './screens/Welcome.svelte';
  import Library from './screens/Library.svelte';
  import Design from './screens/Design.svelte';
  import View3d from './screens/View3d.svelte';
  import ProjectMenu from './screens/ProjectMenu.svelte';
  import Switcher from './screens/Switcher.svelte';
  import { issues, saveSettings, toast } from '../services/app.svelte.ts';
  import Tour from './components/Tour.svelte';
  import { Native, isNative, fromB64 } from '../adapters/platform.ts';
  import { installExample } from '../services/example.ts';
  import Celebration from './components/Celebration.svelte';
  import Splash from './components/Splash.svelte';
  import { loadProgress } from '../services/reward.svelte.ts';
  import { configureSound, play } from './sound.ts';
  import { decideBack, handleBack, hasBack } from '../services/back.ts';
  import { exitApp, onBackButton, setImmersive } from '../adapters/platform.ts';

  let ready = $state(false);
  let safe = $state(false);
  let menu = $state(false);
  let switcher = $state(false);
  let weaving = $state(false);
  let update = $state(false);
  /** Activa el service worker en espera y recarga cuando toma el control (el usuario decide cuándo, 13/PWA). */
  async function applyUpdate() {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (!reg?.waiting) return location.reload();
    navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });
    reg.waiting.postMessage({ type: 'SKIP_WAITING' });
  }

  // Pantalla de carga de marca (2 s). Se omite al automatizar pruebas, salvo que se pida con ?splash=1.
  const wantSplash = ((): boolean => {
    try { return new URLSearchParams(location.search).has('splash') || !navigator.webdriver; } catch { return true; }
  })();
  let showSplash = $state(wantSplash);
  onMount(async () => {
    safe = !(await boot());
    await loadProgress();
    ready = true;
    if (!safe && !settings.exampleInstalled) {
      try { if (await installExample()) { settings.exampleInstalled = true; await saveSettings(); } } catch { /* sin red o archivo faltante: se reintenta en el próximo inicio */ }
    }
    if (isNative()) {
      const open = async () => {
        const r = await Native.takeOpenedFile().catch(() => ({ data: null as string | null, tooLarge: false }));
        if (r.tooLarge) toast(t('err.size'), { error: true });
        else if (r.data) { ui.incoming = { name: 'archivo.crostep', bytes: fromB64(r.data) }; ui.tab = 'library'; }
      };
      await open();
      void Native.addListener('openFile', () => void open()).catch(() => undefined);
    }
    const on = () => (ui.online = navigator.onLine);
    on();
    addEventListener('online', on);
    addEventListener('offline', on);
    if ('serviceWorker' in navigator && import.meta.env.PROD) {
      try {
        const reg = await navigator.serviceWorker.register('./sw.js');
        reg.addEventListener('updatefound', () => {
          reg.installing?.addEventListener('statechange', function () {
            if (this.state === 'installed' && navigator.serviceWorker.controller) update = true;
          });
        });
      } catch {
        /* sin service worker la app funciona igual */
      }
    }
  });

  // Ajustes visuales globales (5.12).
  $effect(() => {
    const r = document.documentElement;
    r.lang = settings.lang;
    if (settings.theme === 'auto') r.removeAttribute('data-theme');
    else r.dataset.theme = settings.theme;
    r.style.setProperty('--scale', String(settings.textScale / 100));
    r.dataset.hand = settings.leftHanded ? 'left' : 'right';
    if (settings.reducedMotion) r.dataset.motion = 'reduce';
    else delete r.dataset.motion;
  });

  const tabs: { id: Tab; icon: string }[] = [
    { id: 'library', icon: 'M4 5h4v14H4zM10 5h4v14h-4zM16 7l4-1 2 13-4 1z' },
    { id: 'design', icon: 'M4 20l4-1L19 8l-3-3L5 16zM14 7l3 3' },
    { id: 'view3d', icon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5' },
    { id: 'publish', icon: 'M12 16V4M7 9l5-5 5 5M5 20h14' },
    { id: 'workshop', icon: 'M14 6a4 4 0 0 0-5 5L3 17l4 4 6-6a4 4 0 0 0 5-5l-3 3-3-3z' },
  ];
  const defs = $derived(stitchMap(project.current?.customStitches ?? []));
  const totals = $derived.by(() => {
    const p = project.current;
    if (!p) return { r: 0, s: 0 };
    let r = 0, s = 0;
    for (const piece of p.pieces) {
      const x = pieceTotals(piece, defs);
      r += x.rounds;
      s += x.stitches;
    }
    return { r, s };
  });
  const warnings = $derived(issues().filter((i) => i.severity !== 'info').length);
  const saveLabel = $derived(t(`save.${project.save}`));
  $effect(() => { void setImmersive(settings.immersive); });
  /** «Atrás» de Android: cierra lo último abierto → vuelve a la biblioteca → pide confirmar para salir. */
  let exitArmed = false;
  function back() {
    const what = decideBack({ hasOverlay: hasBack(), onHome: ui.tab === 'library', armed: exitArmed });
    if (what === 'closed') handleBack();
    else if (what === 'home') ui.tab = 'library';
    else if (what === 'exit') void exitApp();
    else { exitArmed = true; toast(t('back.again')); setTimeout(() => (exitArmed = false), 2000); }
  }
  onMount(() => {
    let off: (() => void) | undefined;
    void onBackButton(back).then((f) => (off = f));
    // Al volver a la app (o tras un diálogo del sistema) las barras pueden reaparecer: se vuelven a ocultar.
    const reapply = () => { if (!document.hidden && settings.immersive) void setImmersive(true); };
    document.addEventListener('visibilitychange', reapply);
    return () => { off?.(); document.removeEventListener('visibilitychange', reapply); };
  });
  $effect(() => configureSound(settings.sound, settings.soundVolume));
  /** Sonido y vibración suaves en cada botón (un solo escuchador para toda la app). */
  function tapFeedback(e: Event) {
    const b = (e.target as HTMLElement | null)?.closest?.('button');
    if (!b || b.disabled || b.dataset.silent !== undefined) return;
    play('tap');
    if (settings.haptics && !settings.reducedMotion) { try { navigator.vibrate?.(8); } catch { /* sin vibración */ } }
  }
</script>
<svelte:document onclick={tapFeedback} />
<Celebration />
{#if showSplash}<Splash ondone={() => (showSplash = false)} />{/if}

{#if !ready}
  <div class="empty" role="status"><span class="brand">CROSTEP</span><p>{t('loading')}</p></div>
{:else if safe}
  <div class="page">
    <h1>{t('safe.title')}</h1>
    <p class="notice">{t('safe.text')}</p>
    <button class="primary" onclick={() => location.reload()}>{t('retry')}</button>
  </div>
{:else if !settings.onboarded}
  <Welcome />
{:else}
  <div class="app">
    <header class="topbar">
      <button class="title" data-tour="title" onclick={() => (switcher = true)} title={t('tab.library')}>
        <strong>{project.current?.title ?? 'CROSTEP'}</strong>
        <small>
          {#if project.current}{t('badge', { r: totals.r, s: totals.s })}{:else}<span class="brand">CROSTEP</span>{/if}
        </small>
      </button>
      {#if !ui.online}<span class="badge">{t('offline')}</span>{/if}
      {#if project.current}
        <button class="icon" onclick={undo} disabled={!project.canUndo} aria-label={t('undo')}><Icon name="undo" /></button>
        <button class="icon" onclick={redo} disabled={!project.canRedo} aria-label={t('redo')}><Icon name="redo" /></button>
        <span class="badge" class:errtext={project.save === 'error'} role="status" aria-live="polite">{saveLabel}</span>
        {#if project.save === 'error'}<button onclick={retrySave}>{t('retry')}</button>{/if}
        <button class="icon" onclick={() => (menu = true)} aria-label={t('menu')}>⋮</button>
      {/if}
    </header>

    <main>
      {#if update}
        <div class="notice row spread">{t('update')} <button onclick={applyUpdate}>{t('reload')}</button></div>
      {/if}
      {#if ui.tab === 'library'}<Library />
      {:else if ui.tab === 'design'}<Design />
      {:else if ui.tab === 'view3d'}<View3d />
      {:else if ui.tab === 'publish'}{#await import('./screens/Publish.svelte') then m}<m.default />{/await}
      {:else}{#await import('./screens/Workshop.svelte') then m}<m.default />{/await}{/if}
    </main>

    <nav class="nav" aria-label="CROSTEP">
      {#each tabs as tab (tab.id)}
        <button data-tour={`nav-${tab.id}`} aria-current={ui.tab === tab.id ? 'page' : undefined} onclick={() => (ui.tab = tab.id)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d={tab.icon} /></svg>
          {t(`tab.${tab.id}`)}
          {#if tab.id === 'design' && warnings > 0}<span class="dot" title={t('sev.warning')}></span>{/if}
        </button>
      {/each}
    </nav>
  </div>

  {#if ui.tour || !settings.tourDone}<Tour onfinish={() => { ui.tour = false; settings.tourDone = true; void saveSettings(); }} />{/if}
  {#if menu}<ProjectMenu onclose={() => (menu = false)} onweave={() => ((menu = false), (weaving = true))} />{/if}
  {#if switcher}<Switcher onclose={() => (switcher = false)} />{/if}
  {#if weaving}{#await import('./screens/Weaving.svelte') then m}<m.default onclose={() => (weaving = false)} />{/await}{/if}
  {#if ui.toast}
    <div class="toast" class:error={ui.toast.error} role="status" aria-live="polite">
      <span>{ui.toast.text}</span>
      {#if ui.toast.action}<button onclick={() => { ui.toast?.action?.run(); ui.toast = null; }}>{ui.toast.action.label}</button>{/if}
    </div>
  {/if}
{/if}
