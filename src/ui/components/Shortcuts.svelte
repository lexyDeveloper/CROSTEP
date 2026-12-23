<script lang="ts">
  import { t } from '../i18n/index.svelte.ts';
  import Stepper from './Stepper.svelte';
  import { stitchInstr } from '../../core/count.ts';
  import type { Instruction } from '../../core/types.ts';

  /**
   * Atajos para registrar vueltas sin teclear cada punto:
   *  · anillo mágico de N puntos (solo al empezar una pieza);
   *  · ritmo "a puntos + 1 aumento/disminución × k";
   *  · completar con un punto hasta el total que se busca.
   */
  let { first, produced, target, onadd, onring }: {
    first: boolean;
    /** Puntos que produce lo que se está armando. */
    produced: number;
    /** Total de la vuelta anterior (o el esperado): a eso se quiere llegar. */
    target: number;
    onadd: (items: Instruction[]) => void;
    onring: (n: number) => void;
  } = $props();

  let ringN = $state(6);
  let a = $state(2);
  let k = $state(6);
  let kind = $state<'inc' | 'dec'>('inc');
  let fillWith = $state<'sc' | 'hdc' | 'inc' | 'dec'>('sc');
  let to = $state(0);
  // El total buscado se sigue al de la vuelta anterior mientras la persona no lo cambie a mano.
  let touched = $state(false);
  const goal = $derived(touched ? to : target);
  const missing = $derived(goal - produced);
  const per = $derived(fillWith === 'inc' ? 2 : fillWith === 'dec' ? 0.5 : 1);
  const needed = $derived(Math.max(0, Math.round(missing / per)));
</script>

<details class="shortcuts">
  <summary>{t('sc.title')}</summary>
  {#if first}
    <div class="sc-block">
      <strong>{t('sc.ring')}</strong>
      <div class="chips">
        {#each [3, 4, 5, 6, 7, 8] as n (n)}<button class:current={ringN === n} aria-pressed={ringN === n} onclick={() => (ringN = n)}>{n}</button>{/each}
      </div>
      <button class="primary" onclick={() => onring(ringN)}>{t('sc.ringGo', { n: ringN })}</button>
    </div>
  {/if}
  <div class="sc-block">
    <strong>{t('sc.rhythm')}</strong>
    <p class="muted">{t('sc.rhythmHint')}</p>
    <div class="row">
      <div class="grow"><Stepper bind:value={a} label={t('sc.plain')} min={0} max={30} /></div>
      <div class="grow"><Stepper bind:value={k} label={t('sc.times')} min={1} max={99} /></div>
    </div>
    <div class="chips">
      <button aria-pressed={kind === 'inc'} onclick={() => (kind = 'inc')}>{t('sc.inc')}</button>
      <button aria-pressed={kind === 'dec'} onclick={() => (kind = 'dec')}>{t('sc.dec')}</button>
    </div>
    <button onclick={() => onadd([{ kind: 'group', repeat: Math.max(2, k), items: [...(a > 0 ? [stitchInstr('sc', a)] : []), stitchInstr(kind, 1)] }])}>
      {t('sc.add', { a, k, what: t(kind === 'inc' ? 'sc.inc' : 'sc.dec') })}
    </button>
  </div>
  <div class="sc-block">
    <strong>{t('sc.fill')}</strong>
    <p class="muted">{t('sc.fillHint')}</p>
    <div class="row">
      <div class="grow"><Stepper value={goal} label={t('sc.goal')} min={1} max={999} onchange={(v) => { touched = true; to = v; }} /></div>
    </div>
    <div class="chips">
      {#each ['sc', 'hdc', 'inc', 'dec'] as s (s)}<button aria-pressed={fillWith === s} onclick={() => (fillWith = s as typeof fillWith)}>{t(`sc.f.${s}` as 'sc.f.sc')}</button>{/each}
    </div>
    {#if missing > 0}
      <button class="primary" onclick={() => onadd([stitchInstr(fillWith, needed)])}>{t('sc.fillGo', { n: needed, what: t(`sc.f.${fillWith}` as 'sc.f.sc') })}</button>
    {:else if missing < 0}
      <p class="errtext">{t('sc.over', { n: -missing })}</p>
    {:else}
      <p class="muted">{t('sc.exact', { n: goal })}</p>
    {/if}
  </div>
</details>

<style>
  .shortcuts { border: 1px solid var(--line); border-radius: var(--radius); padding: 6px 10px; }
  .shortcuts summary { cursor: pointer; font-weight: 700; min-height: 44px; display: flex; align-items: center; }
  .sc-block { display: grid; gap: 6px; padding: 8px 0; border-top: 1px solid var(--line); }
  .sc-block:first-of-type { border-top: 0; }
  p { margin: 0; }
</style>
