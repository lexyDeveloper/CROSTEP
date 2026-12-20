<script lang="ts">
  import { celebration, levelOf, levelFloor, progress } from '../../services/reward.svelte.ts';
  import { settings } from '../../services/app.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import { Icon } from '../icons/index.ts';
  import { pushBack } from '../../services/back.ts';

  const COLORS = ['#e8590c', '#f59f00', '#2f9e44', '#1c7ed6', '#ae3ec9', '#d6336c'];
  const PIECES = Array.from({ length: 44 }, (_, i) => ({ left: (i * 37) % 100, delay: ((i * 53) % 90) / 100, dur: 1.8 + ((i * 29) % 14) / 10, color: COLORS[i % COLORS.length]!, rot: (i * 47) % 360, w: 6 + (i % 4) * 2 }));
  const level = $derived(levelOf(progress.xp));
  const into = $derived(progress.xp - levelFloor(level));
  const span = $derived(levelFloor(level + 1) - levelFloor(level));
  const variant = $derived((celebration.seq % 4) + 1);
  const msgKey = $derived(`cel.${celebration.kind}.${variant}` as Key);
  let layer = $state<HTMLDialogElement>();
  let timer: ReturnType<typeof setTimeout> | undefined;

  $effect(() => {
    if (!celebration.open) return;
    clearTimeout(timer);
    timer = setTimeout(close, celebration.kind === 'project' ? 9000 : 5500);
    return () => clearTimeout(timer);
  });
  /** Las hojas inferiores son <dialog> modales: la felicitación también lo es, para quedar encima y recibir toques. */
  $effect(() => {
    const el = layer;
    if (el && !el.open) { try { el.showModal(); } catch { /* sin soporte: queda visible por z-index */ } }
  });
  $effect(() => (celebration.open ? pushBack(close) : undefined));
  function close() { celebration.open = false; }
  function key(e: KeyboardEvent) { if (e.key === 'Escape') close(); }
</script>

<svelte:window onkeydown={key} />
{#if celebration.open && settings.celebrations}
  <dialog class="cel" bind:this={layer} aria-live="assertive" oncancel={(e) => { e.preventDefault(); close(); }} aria-label={t(`cel.${celebration.kind}.title` as Key)}>
    {#if !settings.reducedMotion}
      <div class="confetti" aria-hidden="true">
        {#each PIECES as c, i (i)}
          <span style="left:{c.left}%;width:{c.w}px;height:{c.w * 1.6}px;background:{c.color};animation-delay:{c.delay}s;animation-duration:{c.dur}s;transform:rotate({c.rot}deg)"></span>
        {/each}
      </div>
    {/if}
    <div class="panel">
      <div class="badge" class:bounce={!settings.reducedMotion}><Icon name={celebration.kind === 'project' ? 'trophy' : celebration.kind === 'piece' ? 'bear' : 'sparkle'} size={72} /></div>
      <h2>{t(`cel.${celebration.kind}.title` as Key)}</h2>
      <p class="msg">{t(msgKey)}</p>
      <div class="stats">
        <span class="stat"><Icon name="sparkle" size={20} /> +{celebration.xp} XP</span>
        <span class="stat"><Icon name="flame" size={20} /> {t('cel.streak', { n: progress.streak })}</span>
      </div>
      <div class="level" aria-label={t('cel.level', { n: level })}>
        <span>{t('cel.level', { n: level })}</span>
        <progress max={span} value={into} aria-hidden="true"></progress>
      </div>
      {#if celebration.leveledUp}<p class="up"><Icon name="star" size={18} /> {t('cel.levelUp', { n: level })}</p>{/if}
      <button class="primary" onclick={close}>{t('cel.continue')}</button>
    </div>
  </dialog>
{/if}
