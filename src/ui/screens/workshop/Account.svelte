<script lang="ts">
  import { db } from '../../../adapters/db.ts';
  import { profile, settings, saveSettings, toast } from '../../../services/app.svelte.ts';
  import { CONNECTORS, getSession, startAuthorization, finishAuthorization, disconnect, type Connector } from '../../../adapters/oauth.ts';
  import { secrets } from '../../../adapters/secrets.ts';
  import { openExternal } from '../../../adapters/files.ts';
  import { cleanText, safeUrl } from '../../../core/text.ts';
  import type { AuthorProfile } from '../../../core/types.ts';
  import { t } from '../../i18n/index.svelte.ts';
  let me = $state<AuthorProfile | null>(null);
  let connected = $state<Record<string, boolean>>({});
  let callback = $state('');
  let pending = $state('');
  const refresh = async () => { for (const c of CONNECTORS) connected[c.id] = !!(await getSession(c.id)); };
  $effect(() => { void profile().then((p) => (me = p)); void refresh(); });
  const save = async () => { if (!me) return; me.displayName = cleanText(me.displayName).slice(0, 60); me.contact = cleanText(me.contact).slice(0, 80); me.website = safeUrl(me.website) ?? ''; me.bio = cleanText(me.bio).slice(0, 300); await db.authors.put($state.snapshot(me) as AuthorProfile); settings.authorName = me.displayName; await saveSettings(); };
  async function connect(c: Connector) {
    if (c.demo) { await secrets.set(`oauth:${c.id}`, new TextEncoder().encode(JSON.stringify({ connector: c.id, scopes: c.scopes, expiresAt: Date.now() + 36e5, accessToken: 'demo', refreshToken: '' }))); return refresh(); }
    const id = (settings.clientIds[c.id] ?? '').trim();
    if (!id) return toast(t('ac.needId'), { error: true });
    const r = await startAuthorization(c, id); pending = c.id; await openExternal(r.url);
  }
  async function finish() { try { await finishAuthorization(callback); callback = ''; pending = ''; await refresh(); } catch { toast(t('err.corrupt'), { error: true }); } }
</script>
{#if me}
<div class="card"><h3>{t('ac.profile')}</h3>
  <label class="field">{t('name')}<input maxlength="60" bind:value={me.displayName} onchange={save} /></label>
  <label class="field">{t('ac.contact')}<input maxlength="80" bind:value={me.contact} onchange={save} /></label>
  <label class="field">{t('ac.website')}<input type="url" bind:value={me.website} onchange={save} /></label>
  <label class="field">{t('ac.bio')}<textarea rows="3" maxlength="300" bind:value={me.bio} onchange={save}></textarea></label></div>
{/if}
<div class="card"><h3>{t('ac.sessions')}</h3><p class="muted">{t('ac.levels')}</p>
  {#each CONNECTORS as c (c.id)}
    <div class="row"><strong class="grow">{c.demo ? t('ac.demo') : c.name}</strong>
      {#if connected[c.id]}<span>{t('ac.connected')}</span><button class="danger" onclick={async () => { await disconnect(c); await refresh(); }}>{t('ac.disconnect')}</button>
      {:else}<button onclick={() => connect(c)}>{t('ac.connect')}</button>{/if}</div>
    {#if !c.demo && !connected[c.id]}
      <label class="field">{t('ac.clientId')}<input value={settings.clientIds[c.id] ?? ''} onchange={(e) => { settings.clientIds[c.id] = e.currentTarget.value.trim(); void saveSettings(); }} /></label>
      <p class="muted">{t('ac.needId')}</p>
    {/if}
  {/each}
  {#if pending}<label class="field">URL<input value={callback} oninput={(e) => (callback = e.currentTarget.value)} /></label><button onclick={finish}>{t('accept')}</button>{/if}
</div>
