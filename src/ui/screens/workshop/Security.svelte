<script lang="ts">
  import { db } from '../../../adapters/db.ts';
  import { live } from '../../live.svelte.ts';
  import { identity, toast } from '../../../services/app.svelte.ts';
  import { isNative } from '../../../adapters/platform.ts';
  import { secrets } from '../../../adapters/secrets.ts';
  import { pickFile, saveFile } from '../../../adapters/files.ts';
  import { format } from '../../../services/format.ts';
  import { eraseAll } from '../../../services/projects.ts';
  import { checkPassword, passphrase } from '../../../crypto/password.ts';
  import { fingerprint, fromBase64Url } from '../../../crypto/suite.ts';
  import type { KnownAuthor } from '../../../format/crostep.ts';
  import { t, tx, type Key } from '../../i18n/index.svelte.ts';
  import { secureScreen } from '../../../adapters/platform.ts';
  import { onDestroy } from 'svelte';
  let fp = $state('');
  let pw = $state('');
  let confirm = $state('');
  let wiping = $state(false);
  const trusted = live(() => db.trusted.toArray(), [] as KnownAuthor[]);
  onDestroy(() => trusted.stop());
  $effect(() => { void identity().then(async (i) => (fp = await fingerprint(fromBase64Url(i.profile.publicKey)))).catch(() => undefined); });
  async function exportKey() {
    const bad = checkPassword(pw); if (bad) return toast(tx('pw', bad), { error: true });
    const id = await identity();
    await saveFile('identidad.crostid', await format('exportIdentity', id, pw), 'application/octet-stream');
  }
  async function importKey() {
    const f = await pickFile('.crostid'); if (!f) return;
    try {
      const r = await format('importIdentity', f.bytes, pw || undefined);
      if (r.secretKey) await secrets.set('identity', r.secretKey);
      await db.authors.put(r.profile); fp = r.fingerprint; toast(t('file.done'));
    } catch { toast(t('err.password'), { error: true }); }
  }
  /** Bloquear no borra nada y siempre se puede deshacer: el autor sigue en la lista con su estado. */
  async function setTrust(k: KnownAuthor, trust: KnownAuthor['trust']) {
    await db.trusted.put({ ...k, trust });
    toast(t(trust === 'blocked' ? 'sec.blockedDone' : 'sec.updated'), trust === 'blocked' ? { action: { label: t('undo'), run: () => void db.trusted.put(k) } } : undefined);
  }
  async function wipe() { await eraseAll(); toast(t('sec.wiped')); setTimeout(() => location.reload(), 1200); }
  $effect(() => { void secureScreen(true); return () => void secureScreen(false); });
</script>
<p>{t('sec.privacy')}</p>
<p class="muted">{t('sec.permissions')}</p>
<div class="card"><h3>{t('sec.keys')}</h3>
  <p>{t('file.fingerprint')}: <code>{fp || '…'}</code></p>
  <p class="muted">{t('sec.storage')}: {isNative() ? t('sec.storageNative') : t('sec.storageWeb')}</p>
  <label class="field">{t('file.password')}<input type="password" autocomplete="new-password" bind:value={pw} /></label>
  <button onclick={() => (pw = passphrase())}>{t('file.generate')}</button>
  <div class="row"><button onclick={exportKey}>{t('sec.exportKey')}</button><button onclick={importKey}>{t('sec.importKey')}</button></div></div>
<div class="card"><h3>{t('sec.trusted')}</h3>
  {#if trusted.value.length === 0}<p class="muted">{t('sec.noTrusted')}</p>{/if}
  {#each trusted.value as k (k.id)}
    <div class="card"><p><strong>{k.name}</strong> · <span class:errtext={k.trust === 'blocked'}>{t(`sec.state.${k.trust}` as Key)}</span><br /><code>{k.fingerprint}</code></p>
      <div class="row">
        {#if k.trust === 'blocked'}
          <button class="primary" onclick={() => setTrust(k, 'seen')}>{t('imp.unblock')}</button>
        {:else}
          {#if k.trust !== 'trusted'}<button onclick={() => setTrust(k, 'trusted')}>{t('imp.trust')}</button>{/if}
          {#if k.trust === 'trusted'}<button onclick={() => setTrust(k, 'seen')}>{t('sec.untrust')}</button>{/if}
          <button class="danger" onclick={() => setTrust(k, 'blocked')}>{t('imp.block')}</button>
        {/if}
        <button onclick={() => db.trusted.delete(k.id)}>{t('sec.remove')}</button>
      </div></div>
  {/each}</div>
<div class="card"><button class="danger" onclick={() => (wiping = !wiping)}>{t('sec.wipe')}</button>
  {#if wiping}<p role="alert">{t('sec.wipeAsk')}</p><input aria-label={t('sec.wipe')} bind:value={confirm} autocomplete="off" />
    <button class="danger" disabled={confirm.trim().toUpperCase() !== t('sec.wipeWord')} onclick={wipe}>{t('sec.wipe')}</button>{/if}</div>
