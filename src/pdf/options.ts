import type { ColorMode } from './page.ts';
import type { PdfLang } from './labels.ts';

export interface PdfOptions {
  scope: 'all' | 'pieces' | 'materials' | 'counter' | 'assembly';
  pieceIds: string[];
  quality: 'screen' | 'print';
  color: ColorMode;
  images: 'photos' | 'renders' | 'both' | 'none';
  watermark: string;
  labels: PdfLang;
  attach: Uint8Array | null;
}
export const defaultOptions = (): PdfOptions => ({ scope: 'all', pieceIds: [], quality: 'screen', color: 'color', images: 'both', watermark: '', labels: 'es', attach: null });
