<script lang="ts">
  import { Icon } from '../icons/index.ts';
  import { db } from '../../adapters/db.ts';
  import { openProject, project, toast, ui, removeProject } from '../../services/app.svelte.ts';
  import { live } from '../live.svelte.ts';
  import { t } from '../i18n/index.svelte.ts';
  import { pickFile } from '../../adapters/files.ts';
  import NewProject from './NewProject.svelte';
  import Progress from './Progress.svelte';
  import { levelOf, progress } from '../../services/reward.svelte.ts';
  import { rankKey } from '../../core/gamification.ts';
  import type { Key } from '../i18n/index.svelte.ts';
  import ImportPreview from './ImportPreview.svelte';
  import Trash from './Trash.svelte';

  const rows = live(() => db.projects.orderBy('updatedAt').reverse().toArray(), []);
  $effect(() => () => rows.stop());
  let query = $state('');
  let mode = $state<'list' | 'grid'>((() => { try { return (localStorage.getItem('crostep.view') as 'list' | 'grid') || 'list'; } catch { return 'list'; } })());
  let creating = $state(false);
  let trash = $state(false);
  let showProgress = $state(false);
  let incoming = $state<{ name: string; bytes: Uint8Array } | null>(null);
  $effect(() => { if (ui.incoming) { incoming = ui.incoming; ui.incoming = null; } });

  const shown = $derived.by(() => {
    const q = query.trim().toLowerCase();
    const list = rows.value.filter((r) => !q || r.title.toLowerCase().includes(q) || r.tags.some((x) => x.toLowerCase().includes(q)) || r.author.toLowerCase().includes(q));
    return [...list].sort((a, b) => Number(b.favorite) - Number(a.favorite));
  });
  $effect(() => { try { localStorage.setItem('crostep.view', mode); } catch { /* sin almacenamiento */ } });

  async function open(id: string) {
    const r = await openProject(id);
    if (r === false) return toast(t('failed'), { error: true });
    if (r === 'damaged') toast(t('damaged'), { error: true, ms: 8000 });
    ui.tab = 'design';
  }
  async function choose() {
    const f = await pickFile('.crostep,.json,application/octet-stream,application/json');
    if (f) incoming = f;
  }
  async function fav(id: string, value: boolean) { await db.projects.update(id, { favorite: value }); }
  void project; void removeProject;
</script>

<div class="page">
  <button class="card row progress-card" style="text-align:left;min-height:56px;width:100%" onclick={() => (showProgress = true)}>
    <span class="wicon"><Icon name="trophy" size={28} /></span>
    <span class="grow"><strong>{t('cel.level', { n: levelOf(progress.xp) })} · {t(rankKey(levelOf(progress.xp)) as Key)}</strong><br />
      <small class="muted">{t('pg.cardLine', { s: progress.streak, n: progress.weekRounds, goal: progress.weekGoal })}</small></span>
    <Icon name="next" size={20} />
  </button>

  <div class="row">
    <input class="grow" type="search" bind:value={query} placeholder={t('lib.search')} aria-label={t('lib.search')} />
    <button class="icon" onclick={() => (mode = mode === 'list' ? 'grid' : 'list')} aria-label={mode === 'list' ? t('lib.grid') : t('lib.list')}><Icon name={mode === 'list' ? 'grid' : 'list'} /></button>
  </div>
  <div class="row" data-tour="lib-actions">
    <button class="primary" onclick={() => (creating = true)}>＋ {t('lib.new')}</button>
    <button onclick={choose}>{t('lib.import')}</button>
    <button onclick={() => (trash = true)}>{t('lib.trash')}</button>
  </div>

  {#if rows.value.length === 0}
    <div class="empty">
      <svg width="96" height="96" viewBox="0 0 28 28" aria-hidden="true" class="symbol" style="color:var(--accent)"><path d="M14 5C8 5 5 9 5 14s3 9 9 9 9-4 9-9-3-9-9-9zM7 11c4-2 10-2 14 0M6 15c5-2 11-2 16 0M8 19c4-2 8-2 12 0" /></svg>
      <p>{t('lib.empty')}</p>
      <button class="primary" onclick={() => (creating = true)}>{t('lib.new')}</button>
    </div>
  {:else if shown.length === 0}
    <p class="empty">{t('lib.noResults')}</p>
  {:else}
    <div class={mode === 'grid' ? 'grid' : ''} style={mode === 'list' ? 'display:grid;gap:8px' : ''}>
      {#each shown as r (r.id)}
        <div class="card">
          <button style="text-align:left;border:0;padding:0;background:transparent;min-height:48px" onclick={() => open(r.id)}>
            <strong>{r.title}</strong><br />
            <span class="muted">{r.author || '—'} · {t(`status.${r.status}` as never)} · {t('lib.meta', { r: r.rounds, p: r.pieces })}</span>
          </button>
          <div class="row spread">
            <span class="muted">{new Date(r.updatedAt).toLocaleDateString()}{#if r.signed}<Icon name="verify" size={14} label={t('lib.signed')} />{/if}{#if r.sealed}<Icon name="lock" size={14} label={t('lib.sealed')} />{/if}</span>
            <button class="icon" aria-pressed={r.favorite} aria-label={t('lib.favorite')} onclick={() => fav(r.id, !r.favorite)}><Icon name={r.favorite ? 'starFill' : 'star'} /></button>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

{#if creating}<NewProject onclose={() => (creating = false)} />{/if}
{#if incoming}<ImportPreview file={incoming} onclose={() => (incoming = null)} />{/if}
{#if trash}<Trash onclose={() => (trash = false)} />{/if}
{#if showProgress}<Progress onclose={() => (showProgress = false)} />{/if}
