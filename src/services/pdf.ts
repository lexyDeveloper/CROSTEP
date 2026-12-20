import type { PdfJob } from '../workers/pdf.worker.ts';
import { WorkerClient } from '../workers/rpc.ts';
import { db } from '../adapters/db.ts';
import { identity } from './app.svelte.ts';
import { fingerprint as fpOf, fromBase64Url } from '../crypto/suite.ts';
import type { Pattern, PdfDesign } from '../core/types.ts';
import { defaultOptions, type PdfOptions } from '../pdf/options.ts';
import type { PdfResult } from '../pdf/engine.ts';
import { deepClone } from '../core/clone.ts';

declare const __APP_VERSION__: string;
const client = new WorkerClient(() => new Worker(new URL('../workers/pdf.worker.ts', import.meta.url), { type: 'module' }), 60_000);
export const cancelPdf = () => client.cancel();
export { defaultOptions };

/** 11.6: congela una copia, reúne medios y compone el PDF en el worker. */
export async function buildPdf(pattern: Pattern, design: PdfDesign, options: PdfOptions): Promise<PdfResult> {
  const frozen = deepClone(pattern);
  const raw = async (type: 'image' | 'render') => {
    const out: PdfJob['photos'] = [];
    for (const m of frozen.media.filter((x) => x.type === type)) {
      const rec = await db.media.get(m.id);
      if (rec) out.push({ id: m.id, bytes: rec.bytes, alt: m.alt });
    }
    return out;
  };
  let fingerprint = '';
  try { fingerprint = await fpOf(fromBase64Url((await identity()).profile.publicKey)); } catch { /* sin identidad todavía */ }
  const job: PdfJob = {
    pattern: frozen, design: deepClone(design), options, fingerprint, appVersion: typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : 'dev',
    photos: await raw('image'), renders: await raw('render'),
  };
  return client.call<PdfResult>('generate', job);
}
