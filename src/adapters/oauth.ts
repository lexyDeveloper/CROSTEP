/** 12.4: OAuth 2.0 con PKCE (RFC 7636 y 8252). Nunca se piden contraseñas de tiendas. */
import { sha256, toBase64Url, randomBytes } from '../crypto/suite.ts';
import { openExternal } from './files.ts';
import { secrets } from './secrets.ts';

export interface Connector {
  id: string;
  name: string;
  authorizeUrl: string;
  tokenUrl: string;
  revokeUrl?: string;
  scopes: string[];
  /** Un conector de prueba responde en el propio dispositivo, sin red. */
  demo: boolean;
  /** Enlace de publicación para los niveles 0 y 1. */
  publishUrl: string;
}

export const CONNECTORS: Connector[] = [
  { id: 'demo', name: 'Tienda de prueba', authorizeUrl: '', tokenUrl: '', scopes: ['listings_w'], demo: true, publishUrl: '' },
  {
    id: 'etsy', name: 'Etsy', demo: false, scopes: ['listings_r', 'listings_w'],
    authorizeUrl: 'https://www.etsy.com/oauth/connect', tokenUrl: 'https://api.etsy.com/v3/public/oauth/token',
    publishUrl: 'https://www.etsy.com/your/shops/me/tools/listings',
  },
];

export interface Session {
  connector: string;
  scopes: string[];
  expiresAt: number;
  accessToken: string;
  refreshToken: string;
}

export async function pkce(): Promise<{ verifier: string; challenge: string; state: string }> {
  const verifier = toBase64Url(randomBytes(32));
  const challenge = toBase64Url(await sha256(new TextEncoder().encode(verifier)));
  return { verifier, challenge, state: toBase64Url(randomBytes(16)) };
}

export const REDIRECT_URI = 'crostep://oauth/callback';
let pending: { connector: Connector; clientId: string; verifier: string; state: string; at: number } | null = null;

export async function startAuthorization(connector: Connector, clientId: string): Promise<{ url: string; state: string }> {
  const { verifier, challenge, state } = await pkce();
  pending = { connector, clientId, verifier, state, at: Date.now() };
  const query = new URLSearchParams({
    response_type: 'code', client_id: clientId, redirect_uri: REDIRECT_URI, scope: connector.scopes.join(' '),
    state, code_challenge: challenge, code_challenge_method: 'S256',
  });
  const url = connector.demo ? `${REDIRECT_URI}?code=demo-code&state=${state}` : `${connector.authorizeUrl}?${query}`;
  if (!connector.demo) await openExternal(url);
  return { url, state };
}

export type OAuthError = 'cancelled' | 'state' | 'expired' | 'offline' | 'code';
export async function finishAuthorization(callback: string, fetcher: typeof fetch = fetch): Promise<Session> {
  const fail = (code: OAuthError) => Object.assign(new Error(code), { code });
  const p = pending;
  pending = null;
  if (!p) throw fail('expired');
  const params = new URL(callback).searchParams;
  if (params.get('state') !== p.state) throw fail('state');
  if (params.get('error')) throw fail('cancelled');
  if (Date.now() - p.at > 10 * 60_000) throw fail('expired');
  const code = params.get('code');
  if (!code) throw fail('code');
  let token: { access_token?: string; refresh_token?: string; expires_in?: number };
  if (p.connector.demo) {
    token = { access_token: toBase64Url(randomBytes(24)), refresh_token: toBase64Url(randomBytes(24)), expires_in: 3600 };
  } else {
    let res: Response;
    try {
      res = await fetcher(p.connector.tokenUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code', client_id: p.clientId, redirect_uri: REDIRECT_URI, code, code_verifier: p.verifier,
        }),
      });
    } catch {
      throw fail('offline');
    }
    if (!res.ok) throw fail('code');
    token = await res.json();
  }
  if (!token.access_token) throw fail('code');
  const session: Session = {
    connector: p.connector.id, scopes: p.connector.scopes, accessToken: token.access_token,
    refreshToken: token.refresh_token ?? '', expiresAt: Date.now() + (token.expires_in ?? 3600) * 1000,
  };
  await secrets.set(`oauth:${session.connector}`, new TextEncoder().encode(JSON.stringify(session)));
  return session;
}

export async function getSession(id: string): Promise<Session | null> {
  const b = await secrets.get(`oauth:${id}`);
  return b ? (JSON.parse(new TextDecoder().decode(b)) as Session) : null;
}
export async function disconnect(connector: Connector): Promise<void> {
  const s = await getSession(connector.id);
  if (s && connector.revokeUrl) await fetch(connector.revokeUrl, { method: 'POST', body: new URLSearchParams({ token: s.accessToken }) }).catch(() => undefined);
  await secrets.remove(`oauth:${connector.id}`);
}
