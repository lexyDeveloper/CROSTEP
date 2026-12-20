<script lang="ts">
  import { Icon } from '../../icons/index.ts';
  import { db } from '../../../adapters/db.ts';
  import { newId } from '../../../core/ids.ts';
  import { cleanText } from '../../../core/text.ts';
  import { t } from '../../i18n/index.svelte.ts';
  import { keepAwake } from '../../../adapters/platform.ts';
  interface Counter { id: string; name: string; value: number }
  let list = $state<Counter[]>([]);
  let loaded = $state(false);
  $effect(() => { void db.settings.get('counters').then((r) => { list = (r?.value as Counter[]) ?? []; loaded = true; }); void keepAwake(true); return () => void keepAwake(false); });
  const persist = () => db.settings.put({ key: 'counters', value: $state.snapshot(list) });
  const add = () => { list.push({ id: newId(), name: t('cn.new', { n: list.length + 1 }), value: 0 }); void persist(); };
  const bump = (c: Counter, d: number) => { c.value = Math.max(0, Math.min(99999, c.value + d)); if (!matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate?.(15); void persist(); };
</script>
{#if loaded && list.length === 0}<p class="muted">{t('cn.empty')}</p>{/if}
{#each list as c (c.id)}
  <div class="card">
    <div class="row"><input class="grow" aria-label={t('cn.name')} maxlength="30" value={c.name} onchange={(e) => { c.name = cleanText(e.currentTarget.value); void persist(); }} />
      <button class="icon" aria-label={t('delete')} onclick={() => { list = list.filter((x) => x.id !== c.id); void persist(); }}><Icon name="close" size={18} /></button></div>
    <div class="row" style="justify-content:space-between">
      <button style="min-width:72px;min-height:72px;font-size:2rem" aria-label="−" onclick={() => bump(c, -1)}>−</button>
      <output style="font-size:3rem;font-weight:800" aria-live="polite">{c.value}</output>
      <button class="primary" style="min-width:96px;min-height:72px;font-size:2rem" aria-label="+" onclick={() => bump(c, 1)}>＋</button>
    </div>
    <button onclick={() => { c.value = 0; void persist(); }}>{t('cn.reset')}</button>
  </div>
{/each}
<button class="primary" onclick={add}>{t('cn.add')}</button>
