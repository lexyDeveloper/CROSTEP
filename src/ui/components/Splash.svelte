<script lang="ts">
  import { onMount } from 'svelte';
  import { t } from '../i18n/index.svelte.ts';

  /** Pantalla de carga de marca: dura 2 s como mínimo y avisa cuando termina. */
  let { ms = 2000, ondone }: { ms?: number; ondone: () => void } = $props();
  let leaving = $state(false);

  onMount(() => {
    const out = setTimeout(() => (leaving = true), Math.max(0, ms - 250));
    const end = setTimeout(ondone, ms);
    return () => { clearTimeout(out); clearTimeout(end); };
  });
</script>

<div class="splash" class:leaving role="status" aria-label={t('splash.loading')}>
  <svg class="mark" viewBox="0 0 108 108" aria-hidden="true">
    <defs>
      <radialGradient id="sp-ball" cx="0.36" cy="0.3" r="0.85"><stop offset="0" stop-color="#ffffff" /><stop offset="0.6" stop-color="#fbeed0" /><stop offset="1" stop-color="#e9cf9a" /></radialGradient>
      <linearGradient id="sp-hook" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffd36a" /><stop offset="1" stop-color="#e2a11b" /></linearGradient>
      <clipPath id="sp-clip"><circle cx="50" cy="58" r="21" /></clipPath>
    </defs>
    <ellipse cx="52" cy="82" rx="22" ry="3.2" fill="#140e3d" opacity="0.3" />
    <path class="tail" d="M64 74 C80 78 84 64 74 58 C66 53 58 60 66 66" fill="none" stroke="#fbeed0" stroke-width="3.2" stroke-linecap="round" />
    <circle cx="50" cy="58" r="21" fill="url(#sp-ball)" />
    <g clip-path="url(#sp-clip)" fill="none" stroke="#e2a11b" stroke-width="2.4" stroke-linecap="round">
      <path d="M24 50 C38 42 56 44 74 54" /><path d="M24 60 C38 52 58 54 76 64" /><path d="M26 70 C40 62 58 64 74 74" />
      <path d="M38 38 C44 50 44 66 38 80" stroke="#4a3aa8" stroke-width="2" opacity="0.55" /><path d="M54 36 C60 50 60 66 54 82" stroke="#4a3aa8" stroke-width="2" opacity="0.55" />
    </g>
    <circle cx="50" cy="58" r="21" fill="none" stroke="#c9a96a" stroke-width="1.2" opacity="0.7" />
    <g transform="rotate(38 54 52)"><g class="hook">
      <path d="M50.6 76 V16.5 C50.6 11 54 8.6 57.2 9.8 C59.2 10.6 59.6 12.8 58 14 L55.6 15.8 C54.9 16.3 54.2 16.8 54.2 17.8 V22 C54.2 23.4 55.4 24 57 24 V76 Z" fill="url(#sp-hook)" stroke="#b97c0a" stroke-width="0.9" stroke-linejoin="round" />
      <path d="M52 22 V70" stroke="#fff3c9" stroke-width="1.2" stroke-linecap="round" opacity="0.7" />
      <rect x="49.4" y="38" width="8.8" height="4.2" rx="2.1" fill="#ffd36a" stroke="#b97c0a" stroke-width="0.9" />
    </g></g>
  </svg>
  <p class="name">CROSTEP</p>
  <p class="tag">{t('splash.tag')}</p>
</div>

<style>
  .splash {
    position: fixed; inset: 0; z-index: 9999; display: grid; place-content: center; justify-items: center; gap: 6px;
    background: linear-gradient(155deg, #6c58d8 0%, #4a3aa8 55%, #271d69 100%); color: #fff;
    transition: opacity 0.25s ease; padding: env(safe-area-inset-top) 16px env(safe-area-inset-bottom);
  }
  .splash.leaving { opacity: 0; }
  .mark { width: min(46vw, 200px); height: auto; animation: pop 0.7s cubic-bezier(0.2, 1.4, 0.4, 1) both; }
  .hook { transform-box: view-box; transform-origin: 54px 52px; animation: sway 1.6s ease-in-out 0.5s both; }
  .tail { stroke-dasharray: 80; stroke-dashoffset: 80; animation: draw 0.9s ease-out 0.4s forwards; }
  .name { margin: 10px 0 0; font-size: 2rem; font-weight: 800; letter-spacing: 0.22em; text-indent: 0.22em; animation: rise 0.5s ease-out 0.5s both; }
  .tag { margin: 0; opacity: 0.85; font-size: 0.95rem; animation: rise 0.5s ease-out 0.7s both; }
  @keyframes pop { from { transform: scale(0.6); opacity: 0; } to { transform: scale(1); opacity: 1; } }
  @keyframes draw { to { stroke-dashoffset: 0; } }
  @keyframes sway { 0% { transform: rotate(0); } 35% { transform: rotate(-5deg); } 70% { transform: rotate(3deg); } 100% { transform: rotate(0); } }
  @keyframes rise { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 0.95; } }
  @media (prefers-reduced-motion: reduce) { .mark, .hook, .tail, .name, .tag { animation: none; } .tail { stroke-dashoffset: 0; } .splash { transition: none; } }
</style>
