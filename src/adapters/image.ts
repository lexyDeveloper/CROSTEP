/** 6.9 y 14.2: reducción a 1 600 px y reencodificado (elimina metadatos) al importar fotos. */
import { sanitizeImage, type ImageInfo } from '../format/media.ts';

const toBytes = async (canvas: OffscreenCanvas, type: string, quality: number): Promise<Uint8Array> =>
  new Uint8Array(await (await canvas.convertToBlob({ type, quality })).arrayBuffer());

export async function processPhoto(input: Uint8Array, maxSide = 1600): Promise<{ bytes: Uint8Array; info: ImageInfo }> {
  // Comprueba tipo y dimensiones declaradas antes de decodificar.
  const { clean, info } = sanitizeImage(input, 30 * 1024 * 1024);
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(clean)], { type: `image/${info.format}` }), {
    imageOrientation: 'from-image',
  });
  // La orientación Exif se aplica sobre el original, antes de quitar metadatos.
  const oriented = await createImageBitmap(new Blob([new Uint8Array(input)], { type: `image/${info.format}` }), {
    imageOrientation: 'from-image',
  }).catch(() => bitmap);
  const scale = Math.min(1, maxSide / Math.max(oriented.width, oriented.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(oriented.width * scale)), Math.max(1, Math.round(oriented.height * scale)));
  canvas.getContext('2d')!.drawImage(oriented, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const out = sanitizeImage(await toBytes(canvas, 'image/webp', 0.84));
  return { bytes: out.clean, info: out.info };
}

/** El PDF solo admite JPEG y PNG (11.6.6). */
export async function toJpeg(input: Uint8Array, maxSide: number, gray = false): Promise<Uint8Array> {
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(input)]));
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)));
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (gray) ctx.filter = 'grayscale(1)';
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return toBytes(canvas, 'image/jpeg', 0.85);
}

/** Píxeles de una imagen reducida (paleta desde foto, imagen a gráfico). */
export async function pixels(input: Uint8Array, width: number, crisp = false): Promise<{ data: Uint8ClampedArray; width: number; height: number }> {
  sanitizeImage(input, 30 * 1024 * 1024);
  const bitmap = await createImageBitmap(new Blob([new Uint8Array(input)]));
  const height = Math.max(1, Math.min(200, Math.round((bitmap.height / bitmap.width) * width)));
  const ctx = new OffscreenCanvas(width, height).getContext('2d')!;
  // `crisp`: sin suavizado, para logotipos y códigos QR (cada módulo cae en una celda exacta).
  ctx.imageSmoothingEnabled = !crisp;
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  return { data: ctx.getImageData(0, 0, width, height).data, width, height };
}
