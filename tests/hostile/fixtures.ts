import { concat } from '../../src/crypto/suite.ts';
const be32 = (n: number) => new Uint8Array([n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255]);
const text = (s: string) => new TextEncoder().encode(s);
const chunk = (type: string, data: Uint8Array) => concat([be32(data.length), text(type), data, new Uint8Array(4)]);
export const pngBytes = (w: number, h: number): Uint8Array =>
  concat([
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', concat([be32(w), be32(h), new Uint8Array([8, 6, 0, 0, 0])])),
    chunk('tEXt', text('GPS')),
    chunk('IDAT', new Uint8Array([1, 2, 3])),
    chunk('IEND', new Uint8Array()),
  ]);
const seg = (marker: number, data: Uint8Array) =>
  concat([new Uint8Array([0xff, marker, (data.length + 2) >> 8, (data.length + 2) & 255]), data]);
export const jpegWithExif = (secret: string): Uint8Array =>
  concat([
    new Uint8Array([0xff, 0xd8]),
    seg(0xe1, text('Exif\0\0' + secret)),
    seg(0xc0, new Uint8Array([8, 0, 8, 0, 8, 1, 1, 0x11, 0])),
    seg(0xda, new Uint8Array([1, 1, 0, 0, 63, 0])),
    new Uint8Array([0x12, 0x34, 0xff, 0xd9]),
  ]);
