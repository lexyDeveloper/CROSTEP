<script lang="ts">
  import { toast, settings } from '../../../services/app.svelte.ts';
  import { copyText, openExternal } from '../../../adapters/files.ts';
  import { isNative } from '../../../adapters/platform.ts';
  import { LICENSES } from '../../../licenses.ts';
  import { t } from '../../i18n/index.svelte.ts';
  import { APP_VERSION as v } from '../../../version.ts';
  const diag = () => `CROSTEP ${v}\nformat .crostep 1.0\nplatform ${isNative() ? 'android' : 'web'}\nlang ${settings.lang}\nua ${navigator.userAgent}\ncpu ${navigator.hardwareConcurrency}\nmem ${(navigator as unknown as { deviceMemory?: number }).deviceMemory ?? '?'}`;
</script>
<p>{t('ab.version', { v, f: '1.0' })}</p>
<div class="card"><h3>{t('ab.developer')}</h3>
  <p><strong>{t('ab.dev.name')}</strong></p><p>{t('ab.dev.place')}</p><p>{t('ab.dev.study')}</p><p>{t('ab.dev.profile')}</p><p>{t('ab.dev.langs')}</p><p>{t('ab.dev.contact')}</p><p>{t('ab.dev.repo')}</p><p class="muted">{t('ab.fpNote')}</p></div>
<p>{t('ab.code')}</p>
<details class="card"><summary>{t('ab.licenses')}</summary><ul>{#each LICENSES as l (l.name)}<li>{l.name} — {l.license}</li>{/each}</ul></details>
<details class="card"><summary>{t('ab.privacy')}</summary><p>{t('sec.privacy')}</p><p class="muted">{t('sec.permissions')}</p></details>
<button onclick={async () => { await copyText(diag()); toast(t('ab.diagDone')); }}>{t('ab.diag')}</button>
<button class="link" onclick={() => openExternal('https://www.gnu.org/licenses/gpl-3.0.html')}>GPL-3.0</button>
