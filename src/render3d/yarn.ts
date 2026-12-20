/** 10.5: texturas de hilo procedurales de 256 px; sin archivos de imagen que descargar. */
import { CanvasTexture, RepeatWrapping, type Texture } from 'three';
import type { Fiber } from '../core/types.ts';

export const YARN_LOOKS: Record<Fiber, { rough: number; bump: number; sheen: number; fuzz: number; scale: number }> = {
  algodon: { rough: 0.95, bump: 1.0, sheen: 0, fuzz: 0.1, scale: 14 },
  acrilico: { rough: 0.8, bump: 0.8, sheen: 0.2, fuzz: 0.15, scale: 16 },
  lana: { rough: 1, bump: 1.3, sheen: 0, fuzz: 0.4, scale: 12 },
  chenille: { rough: 1, bump: 0.6, sheen: 0.4, fuzz: 0.8, scale: 22 },
  mohair: { rough: 1, bump: 0.4, sheen: 0, fuzz: 1, scale: 26 },
  cordon: { rough: 0.7, bump: 1.6, sheen: 0.1, fuzz: 0, scale: 10 },
  metalico: { rough: 0.35, bump: 0.7, sheen: 1, fuzz: 0, scale: 16 },
  jaspeado: { rough: 0.9, bump: 1.0, sheen: 0.05, fuzz: 0.2, scale: 14 },
};

const cache = new Map<string, Texture>();
/** Mapa de relieve con trenzado diagonal y fibras sueltas; determinista (sin Math.random). */
export function yarnTexture(fiber: Fiber): Texture {
  const hit = cache.get(fiber);
  if (hit) return hit;
  const look = YARN_LOOKS[fiber];
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  const step = 256 / look.scale;
  for (let i = -look.scale; i < look.scale * 2; i++) {
    const grad = g.createLinearGradient(i * step, 0, i * step + step, 0);
    grad.addColorStop(0, '#202020');
    grad.addColorStop(0.5, '#f0f0f0');
    grad.addColorStop(1, '#202020');
    g.fillStyle = grad;
    g.save();
    g.transform(1, 0.55, 0, 1, 0, 0);
    g.fillRect(i * step, -256, step, 768);
    g.restore();
  }
  let seed = fiber.length * 9301 + 49297;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 1;
  for (let i = 0; i < look.fuzz * 220; i++) {
    const x = rnd() * 256, y = rnd() * 256, a = rnd() * Math.PI * 2, l = 4 + rnd() * 10;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const tex = new CanvasTexture(c);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.repeat.set(6, 6);
  cache.set(fiber, tex);
  return tex;
}
export const disposeYarnTextures = (): void => { cache.forEach((t) => t.dispose()); cache.clear(); };
