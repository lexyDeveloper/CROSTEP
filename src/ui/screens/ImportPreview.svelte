<script lang="ts">
  import { adopt, toast } from '../../services/app.svelte.ts';
  import { format } from '../../services/format.ts';
  import { db } from '../../adapters/db.ts';
  import { classifyAuthor, knownFrom, type ImportedProject, type TrustStatus } from '../../format/crostep.ts';
  import { deepClone } from '../../core/clone.ts';
  import { hasMixedScripts } from '../../core/text.ts';
  import { t, type Key } from '../i18n/index.svelte.ts';
  import Sheet from '../components/Sheet.svelte';
  import type { Pattern } from '../../core/types.ts';
  import { FormatError } from '../../format/errors.ts';

  let { file, onclose }: { file: { name: string; bytes: Uint8Array }; onclose: () => void } = $props();
  type State =
    | { k: 'reading' }
    | { k: 'password'; wrong: boolean }
    | { k: 'error'; msg: Key }
    | { k: 'ready'; data: ImportedProject; trust: TrustStatus; legacy: boolean };
  let view = $state<State>({ k: 'reading' });
  let password = $state('');

  const msgFor = (code: string): Key => {
    if (code === 'password' || code === 'passwordRequired') return 'err.password';
    if (code === 'notCrostep' || code === 'extension' || code === 'header') return 'err.type';
    if (code === 'version') return 'err.version';
    if (code === 'tooLarge' || code === 'bomb' || code === 'limit') return 'err.size';
    return 'err.corrupt';
  };

  async function read(pw?: string) {
    view = { k: 'reading' };
    try {
      const legacy = /\.json$/i.test(file.name);
      let data: ImportedProject;
      if (legacy) {
        const r = await format('importLegacy', new TextDecoder().decode(file.bytes));
        data = { pattern: r.pattern, media: {}, signature: null, sealed: false, buyer: '', dropped: [] };
      } else {
        data = await format('importProject', file.bytes, pw);
      }
      const known = await db.trusted.toArray();
      const trust = classifyAuthor(data.signature, data.pattern.author.displayName, known, data.rotation);
      view = { k: 'ready', data, trust, legacy };
    } catch (e) {
      const code = (e as FormatError).code ?? (e as Error).message;
      if (code === 'passwordRequired' || code === 'password') view = { k: 'password', wrong: code === 'password' && pw !== undefined };
      else view = { k: 'error', msg: msgFor(code) };
    }
  }
  $effect(() => { void read(); });

  async function accept() {
    if (view.k !== 'ready') return;
    const { data, trust } = view;
    if (trust === 'blocked') return;
    // `view` es un proxy reactivo: IndexedDB no puede clonarlo (DataCloneError), así que se entrega una copia simple.
    const p: Pattern = deepClone($state.snapshot(data.pattern) as Pattern);
    const media: Record<string, Uint8Array> = {};
    for (const [k, v] of Object.entries(data.media)) media[k] = new Uint8Array(v);
    p.adaptedFrom = p.adaptedFrom || p.author.displayName;
    await adopt(p, media, { signed: !!data.signature?.valid, sealed: data.sealed });
    if (data.signature?.valid && trust === 'unknown') await db.trusted.put(knownFrom(p.author.displayName, data.signature, 'seen'));
    toast(t('imp.done'));
    onclose();
  }
  let confirmBlock = $state(false);
  async function mark(trust: 'trusted' | 'seen' | 'blocked') {
    if (view.k !== 'ready' || !view.data.signature) return;
    const sig = view.data.signature;
    const existing = (await db.trusted.where('publicKey').equals(sig.publicKey).first()) ?? knownFrom(view.data.pattern.author.displayName, sig, trust);
    await db.trusted.put({ ...existing, trust });
    confirmBlock = false;
    await read(password || undefined);
  }
  const kb = (n: number) => `${(n / 1024).toFixed(n > 10240 ? 0 : 1)} KB`;
</script>

<Sheet title={t('imp.title')} {onclose}>
  {#if view.k === 'reading'}
    <p role="status">{t('imp.reading')}</p>
  {:else if view.k === 'password'}
    <p>{t('imp.password')}</p>
    {#if view.wrong}<p class="errtext">{t('err.password')}</p>{/if}
    <label class="field">{t('imp.open')}<input type="password" bind:value={password} autocomplete="off" /></label>
    <button class="primary" onclick={() => read(password)}>{t('imp.open')}</button>
  {:else if view.k === 'error'}
    <p class="notice" role="alert">{t(view.msg)}</p>
    <button onclick={onclose}>{t('close')}</button>
  {:else}
    {@const p = view.data.pattern}
    <div class="card">
      <h3>{p.title}</h3>
      <p>{t('imp.author')}: <strong>{p.author.displayName || '—'}</strong></p>
      <p>{t('imp.size')}: {kb(file.bytes.length)} · {t('imp.pieces')}: {p.pieces.length}</p>
      <p>{t('imp.signature')}: <strong class:errtext={view.trust === 'invalid' || view.trust === 'changed' || view.trust === 'blocked'}>{t(`trust.${view.trust}` as Key)}</strong></p>
      {#if view.data.signature?.valid}<p>{t('imp.fingerprint')}: <code>{view.data.signature.fingerprint}</code></p>{/if}
      {#if hasMixedScripts(p.author.displayName)}<p class="notice">{t('imp.homoglyph')}</p>{/if}
      {#if view.data.dropped.length}<p class="muted">{t('imp.dropped', { list: view.data.dropped.slice(0, 5).join(', ') })}</p>{/if}
      {#if view.legacy}<p class="muted">{t('imp.legacyWarn')}</p>{/if}
    </div>
    <p class="muted">{t('imp.permissions')}</p>
    {#if view.data.signature?.valid && view.trust === 'blocked'}
      <p class="notice" role="status">{t('imp.blockedHint')}</p>
      <div class="row"><button class="primary grow" onclick={() => mark('seen')}>{t('imp.unblock')}</button></div>
    {:else if view.data.signature?.valid}
      <div class="row">
        <button onclick={() => mark('trusted')}>{t('imp.trust')}</button>
        {#if confirmBlock}
          <button class="danger" onclick={() => mark('blocked')}>{t('imp.blockSure')}</button>
          <button onclick={() => (confirmBlock = false)}>{t('cancel')}</button>
        {:else}
          <button class="danger" onclick={() => (confirmBlock = true)}>{t('imp.block')}</button>
        {/if}
      </div>
    {/if}
    <div class="row">
      <button class="primary grow" disabled={view.trust === 'blocked' || view.trust === 'invalid'} onclick={accept}>{t('import')}</button>
      <button onclick={onclose}>{t('cancel')}</button>
    </div>
  {/if}
</Sheet>
