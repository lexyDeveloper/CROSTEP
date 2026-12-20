/** 11.6.5: el PDF se compone en un worker. Las imágenes se reencodifican aquí (nada del archivo original llega al PDF). */
import regularUrl from '../../assets/fonts/atkinson-Regular.ttf?url';
import boldUrl from '../../assets/fonts/atkinson-Bold.ttf?url';
import italicUrl from '../../assets/fonts/atkinson-Italic.ttf?url';
import { generatePdf, type PdfOptions, type PreparedImage } from '../pdf/engine.ts';
import type { Pattern, PdfDesign } from '../core/types.ts';
import { serve } from './rpc.ts';

interface RawImage { id: string; bytes: Uint8Array; alt: string }
export interface PdfJob {
  pattern: Pattern; design: PdfDesign; options: PdfOptions; fingerprint: string; appVersion: string;
  photos: RawImage[]; renders: RawImage[];
}
let fontCache: { regular: Uint8Array; bold: Uint8Array; italic: Uint8Array } | null = null;
async function fonts() {
  if (fontCache) return fontCache;
  const get = async (u: string) => new Uint8Array(await (await fetch(u)).arrayBuffer());
  fontCache = { regular: await get(regularUrl), bold: await get(boldUrl), italic: await get(italicUrl) };
  return fontCache;
}
/** WebP/PNG/JPEG → JPEG sobre fondo blanco, al tamaño que pide la calidad (150 o 300 ppp sobre ~7,5 in). */
async function prepare(im: RawImage, maxSide: number): Promise<PreparedImage> {
  const bmp = await createImageBitmap(new Blob([new Uint8Array(im.bytes)]));
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * k)), h = Math.max(1, Math.round(bmp.height * k));
  const c = new OffscreenCanvas(w, h);
  const g = c.getContext('2d')!;
  g.fillStyle = '#fff';
  g.fillRect(0, 0, w, h);
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  const blob = await c.convertToBlob({ type: 'image/jpeg', quality: maxSide > 1500 ? 0.9 : 0.8 });
  return { id: im.id, bytes: new Uint8Array(await blob.arrayBuffer()), kind: 'jpg', width: w, height: h, alt: im.alt };
}

const api = {
  async generate(job: PdfJob) {
    const side = job.options.quality === 'print' ? 2250 : 1125;
    const photos = await Promise.all(job.photos.map((x) => prepare(x, side)));
    const renders = await Promise.all(job.renders.map((x) => prepare(x, side)));
    return generatePdf({ ...job, photos, renders, fonts: await fonts() });
  },
};
export type PdfApi = typeof api;
serve(api as never, (r) => [(r as { bytes: Uint8Array }).bytes.buffer]);
