<script lang="ts">
  import { pickFile } from '../../../adapters/files.ts';
  import { format } from '../../../services/format.ts';
  import { db } from '../../../adapters/db.ts';
  import { classifyAuthor, knownFrom } from '../../../format/crostep.ts';
  import { toast } from '../../../services/app.svelte.ts';
  import { t, tx } from '../../i18n/index.svelte.ts';
  let password = $state('');
  let res = $state<{ title: string; author: string; valid: boolean | null; fp: string; trust: string; key: string } | null>(null);
  async function check() {
    const f = await pickFile('.crostep'); if (!f) return;
    try {
      const r = await format('importProject', f.bytes, password || undefined);
      const sig = r.signature;
      const trust = classifyAuthor(sig, r.pattern.author.displayName, await db.trusted.toArray());
      res = { title: r.pattern.title, author: r.pattern.author.displayName, valid: sig ? sig.valid : null, fp: sig?.fingerprint ?? '', trust, key: sig?.publicKey ?? '' };
    } catch { res = null; toast(t('err.password'), { error: true }); }
  }
  async function trustIt() { if (res?.key) { await db.trusted.put(knownFrom(res.author, { publicKey: res.key, fingerprint: res.fp }, 'trusted')); res.trust = 'trusted'; } }
</script>
<label class="field">{t('vf.password')}<input type="password" autocomplete="off" bind:value={password} /></label>
<button class="primary" onclick={check}>{t('vf.pick')}</button>
{#if res}
  <div class="card" role="status"><strong>{res.title}</strong> — {res.author}
    <p class:errtext={res.valid === false}>{res.valid === null ? t('vf.unsigned') : res.valid ? t('vf.valid') : t('vf.invalid')}</p>
    {#if res.fp}<p><code>{res.fp}</code></p>{/if}
    <p>{tx('vf.trust', res.trust)}</p>
    {#if res.key && res.valid && res.trust !== 'trusted'}<button onclick={trustIt}>{t('vf.trustBtn')}</button>{/if}</div>
{/if}
