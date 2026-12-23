<script lang="ts">
  import Sheet from '../components/Sheet.svelte';
  import { Icon } from '../icons/index.ts';
  import { BADGES, WEEK_GOALS, rankKey } from '../../core/gamification.ts';
  import { XP, levelFloor, levelOf, progress, setWeekGoal } from '../../services/reward.svelte.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';

  let { onclose }: { onclose: () => void } = $props();
  const level = $derived(levelOf(progress.xp));
  const into = $derived(progress.xp - levelFloor(level));
  const span = $derived(levelFloor(level + 1) - levelFloor(level));
  const earned = $derived(new Set(progress.badges));
  const KINDS = ['round', 'piece', 'project', 'save', 'publish', 'file'] as const;
</script>

<Sheet title={t('pg.title')} {onclose}>
  <div class="card pg-top">
    <div class="row"><Icon name="trophy" size={40} />
      <div class="grow"><strong class="pg-rank">{t(rankKey(level) as Key)}</strong><br /><span class="muted">{t('cel.level', { n: level })}</span></div></div>
    <progress max={span} value={into} aria-label={t('cel.level', { n: level })}></progress>
    <p class="muted">{t('pg.nextLevel', { xp: progress.xp, n: levelFloor(level + 1) - progress.xp, next: level + 1 })}</p>
    <p>{t('pg.what')}</p>
  </div>

  <div class="card">
    <h3><Icon name="flame" size={20} /> {t('pg.streak')}</h3>
    <p>{t('pg.streakLine', { n: progress.streak, best: progress.best })}</p>
    <p class="muted">{t('pg.shield', { n: progress.shields })}</p>
  </div>

  <div class="card">
    <h3><Icon name="timer" size={20} /> {t('pg.week')}</h3>
    <progress max={progress.weekGoal} value={Math.min(progress.weekRounds, progress.weekGoal)} aria-label={t('pg.week')}></progress>
    <p>{t('pg.weekLine', { n: progress.weekRounds, goal: progress.weekGoal })}</p>
    {#if progress.weekDone}<p class="okline">{t('pg.weekDone')}</p>{/if}
    <p class="muted">{t('pg.weekPick')}</p>
    <div class="row" style="flex-wrap:wrap;gap:8px">
      {#each WEEK_GOALS as g (g)}
        <button class:primary={progress.weekGoal === g} aria-pressed={progress.weekGoal === g} onclick={() => setWeekGoal(g)}>{t(`pg.goal.${g}` as Key)}</button>
      {/each}
    </div>
  </div>

  <div class="card">
    <h3><Icon name="star" size={20} /> {t('pg.badges', { n: progress.badges.length, m: BADGES.length })}</h3>
    <ul class="badges">
      {#each BADGES as b (b.id)}
        {@const [name, how] = t(`bd.${b.id}` as Key).split(' — ')}
        <li class:locked={!earned.has(b.id)}>
          <span class="bi"><Icon name={b.icon as never} size={28} /></span>
          <span><strong>{name}</strong><br /><small class="muted">{how}</small></span>
          {#if earned.has(b.id)}<span class="sr-only">✓</span>{/if}
        </li>
      {/each}
    </ul>
  </div>

  <div class="card">
    <h3>{t('pg.how')}</h3>
    <ul class="xptable">
      {#each KINDS as k (k)}<li><span>{t(`pg.xp.${k}` as Key)}</span><strong>+{XP[k]}</strong></li>{/each}
    </ul>
    <p class="muted">{t('pg.stats', { rounds: progress.rounds, pieces: progress.pieces, projects: progress.projects })}</p>
  </div>
</Sheet>

<style>
  .pg-rank { font-size: 1.25rem; }
  progress { width: 100%; height: 12px; }
  .okline { color: var(--ok); font-weight: 700; }
  .badges { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
  .badges li { display: flex; gap: 10px; align-items: center; }
  .badges li.locked { opacity: 0.5; filter: grayscale(1); }
  .bi { color: var(--accent); }
  .xptable { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
  .xptable li { display: flex; justify-content: space-between; gap: 10px; }
</style>
