<script lang="ts">
  import { t } from '../../i18n/index.svelte.ts';
  import { ui } from '../../../services/app.svelte.ts';
  import Lessons from './Lessons.svelte';
</script>
<h3>{t('help.tutorials')}</h3>
{#each ['help.t1', 'help.t2', 'help.t3', 'help.t4'] as k (k)}<p class="card">{t(k as 'help.t1')}</p>{/each}
<button class="primary" onclick={() => (ui.tour = true)}>{t('tour.replay')}</button>

<hr />
<Lessons />
