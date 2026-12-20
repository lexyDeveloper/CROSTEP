<script lang="ts">
  import { reward } from '../../services/reward.svelte.ts';
  import { Icon } from '../icons/index.ts';
  import { project, toast, identity } from '../../services/app.svelte.ts';
  import { format } from '../../services/format.ts';
  import { mediaOf } from '../../services/projects.ts';
  import { saveFile } from '../../adapters/files.ts';
  import { checkPassword, passphrase } from '../../crypto/password.ts';
  import { fingerprint, fromBase64Url } from '../../crypto/suite.ts';
  import { paletteCsv, plainText, readableJson } from '../../format/exports.ts';
  import { safeFileName } from '../../core/text.ts';
  import { t, tx } from '../i18n/index.svelte.ts';
  import { secureScreen } from '../../adapters/platform.ts';

  const p = $derived(project.current!);
  let mode = $state<'open' | 'sealed'>('open');
  let password = $state('');
  let showMeta = $state(false);
  let buyer = $state('');
  let busy = $state(false);
  let fp = $state('');
  let reveal = $state(false);
  const problem = $derived(mode === 'sealed' && password ? checkPassword(password) : null);
  $effect(() => { void identity().then(async (i) => (fp = await fingerprint(fromBase64Url(i.profile.publicKey)))).catch(() => (fp = '')); });

  async function go() {
    if (mode === 'sealed' && checkPassword(password)) return toast(tx('pw', checkPassword(password)!), { error: true });
    busy = true;
    try {
      const id = await identity();
      const media = await mediaOf(p);
      const snap = $state.snapshot(p) as typeof p;
      const bytes = await format('exportProject', snap, media, { secretKey: id.secretKey, password: mode === 'sealed' ? password : undefined, showMeta: mode === 'sealed' ? showMeta : undefined, buyer: buyer.trim() || undefined });
      // 8.12: se verifica leyendo de vuelta el archivo recién creado antes de entregarlo.
      const back = await format('importProject', bytes, mode === 'sealed' ? password : undefined);
      if (back.pattern.id !== p.id || back.pattern.pieces.length !== p.pieces.length) throw new Error('verify');
      await saveFile(`${safeFileName(p.title) || 'patron'}.crostep`, bytes, 'application/octet-stream');
      reward('file');
      toast(t('file.done'));
    } catch { toast(t('err.corrupt'), { error: true }); }
    finally { busy = false; }
  }
  const out = (name: string, text: string, mime: string) => saveFile(`${safeFileName(p.title) || 'patron'}${name}`, new TextEncoder().encode(text), mime);
  $effect(() => { void secureScreen(true); return () => void secureScreen(false); });
</script>

<div class="page" style="display:grid;gap:12px">
  <div class="card">
    <h3>{t('file.title')}</h3>
    <fieldset><legend>{t('file.mode')}</legend>
      <label class="row"><input type="radio" name="fm" value="open" bind:group={mode} />{t('file.open')}</label>
      <label class="row"><input type="radio" name="fm" value="sealed" bind:group={mode} />{t('file.sealed')}</label>
    </fieldset>
    {#if mode === 'sealed'}
      <label class="field">{t('file.password')}
        <input type={reveal ? 'text' : 'password'} autocomplete="new-password" maxlength="128" bind:value={password} aria-invalid={!!problem} /></label>
      <div class="row">
        <label class="row"><input type="checkbox" bind:checked={reveal} /><Icon name="eye" /></label>
        <button onclick={() => { password = passphrase(); reveal = true; }}>{t('file.generate')}</button>
      </div>
      {#if problem}<p class="errtext" role="alert">{tx('pw', problem)}</p>{/if}
      <label class="row"><input type="checkbox" bind:checked={showMeta} />{t('file.showMeta')}</label>
      <p class="muted">{t('file.noPassword')}</p>
    {/if}
    <label class="field">{t('file.buyer')}<input maxlength="40" bind:value={buyer} /></label>
    <button class="primary" disabled={busy} onclick={go}>{busy ? t('file.working') : t('file.go')}</button>
  </div>

  <div class="card">
    <h3>{t('file.key')}</h3>
    <p>{t('file.fingerprint')}: <code>{fp || '…'}</code></p>
    <p class="muted">{t('file.share')}</p>
  </div>

  <div class="card">
    <button onclick={() => out('-paleta.csv', paletteCsv(p), 'text/csv')}>{t('file.csv')}</button>
    <button onclick={() => out('.txt', plainText(p), 'text/plain')}>{t('file.txt')}</button>
    <button onclick={() => out('.json', readableJson(p), 'application/json')}>{t('file.json')}</button>
  </div>
</div>
