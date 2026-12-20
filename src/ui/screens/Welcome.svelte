<script lang="ts">
  import { saveSettings, settings, profile } from '../../services/app.svelte.ts';
  import { db } from '../../adapters/db.ts';
  import { cleanText } from '../../core/text.ts';
  import { t, tx } from '../i18n/index.svelte.ts';
  import type { Lang, Terminology } from '../../core/types.ts';

  const langs: [Lang, string][] = [['es', 'Español'], ['en', 'English'], ['pt', 'Português'], ['fr', 'Français']];
  const terms: Terminology[] = ['es-lat', 'es-es', 'us', 'uk'];
  async function start() {
    settings.onboarded = true;
    const name = cleanText(settings.authorName).slice(0, 80);
    if (name) {
      const me = await profile();
      me.displayName = name;
      await db.authors.put(me);
    }
    await saveSettings();
  }
</script>

<div class="page welcome" style="min-height:100dvh">
  <span class="brand">CROSTEP</span>
  <fieldset class="card" style="border:1px solid var(--line)">
    <legend>{t('welcome.pickLang')}</legend>
    <div class="chips wrap">
      {#each langs as [id, label] (id)}
        <button aria-pressed={settings.lang === id} onclick={() => { settings.lang = id; void saveSettings(); }} lang={id}>{label}</button>
      {/each}
    </div>
  </fieldset>
  <label class="field">{t('set.theme')}
    <select bind:value={settings.theme} onchange={() => void saveSettings()}>
      {#each ['auto', 'light', 'dark', 'contrast'] as x (x)}<option value={x}>{tx('th', x)}</option>{/each}
    </select>
  </label>
  <h1>{t('welcome.title')}</h1>
  <p class="muted">{t('welcome.text')}</p>
  <label class="field">{t('set.terminology')}
    <select bind:value={settings.terminology}>
      {#each terms as id (id)}<option value={id}>{t(`term.${id}`)}</option>{/each}
    </select>
  </label>
  <label class="field">{t('set.units')}
    <select bind:value={settings.units}>
      <option value="metric">{t('units.metric')}</option>
      <option value="imperial">{t('units.imperial')}</option>
    </select>
  </label>
  <label class="field">{t('set.author')}
    <input bind:value={settings.authorName} maxlength="80" autocomplete="off" />
  </label>
  <button class="primary" onclick={start}>{t('welcome.start')}</button>
</div>
