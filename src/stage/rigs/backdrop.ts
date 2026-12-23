import type { FilmKind } from '@shared/words';
import { halo, paintedLater, rimmed } from '../canvas';
import { TAU, hash } from '../math';
import { type Sheet, place, sheetOfPicture } from './cut';

const TONES = {
  soap: { middle: '#e58fb0', edge: '#7a2a66', ray: 'rgba(255,240,230,.10)', dot: 'rgba(255,235,220,.20)' },
  detective: { middle: '#5fb4b8', edge: '#173f5f', ray: 'rgba(235,255,250,.09)', dot: 'rgba(225,250,250,.16)' },
};

/** A big board of cardboard behind the model: rays of light from the middle, the edge cut in waves. */
export function backdrop(kind: FilmKind, x: number, y: number, w: number, h: number, z = -1.3, tone: Partial<(typeof TONES)['soap']> = {}): Sheet {
  const c = { ...TONES[kind], ...tone }, k = 96, W = Math.round(w * k), H = Math.round(h * k), inset = 16;
  const board = () => rimmed(W, H, (g) => {
    const waves = Math.round((w + h) * 1.5), round = Math.min(W, H) * 0.16;
    g.beginPath();
    for (let i = 0; i <= 480; i++) {
      const a = (i / 480) * TAU, cx = Math.cos(a), sy = Math.sin(a), p = 5; // a rectangle with very round corners
      const r = (Math.abs(cx) ** p + Math.abs(sy) ** p) ** (-1 / p), wave = 1 - (0.05 * round * Math.abs(Math.sin((a * waves) / 2))) / Math.min(W, H) * 4;
      g.lineTo(W / 2 + cx * r * (W / 2 - inset) * wave, H / 2 + sy * r * (H / 2 - inset) * wave);
    }
    g.closePath();
    g.clip();
    g.fillStyle = halo(g, W / 2, H * 0.48, 10, Math.max(W, H) * 0.6, [[0, c.middle], [1, c.edge]]);
    g.fillRect(0, 0, W, H);
    g.fillStyle = c.ray;
    for (let i = 0; i < 20; i++) {
      g.beginPath();
      g.moveTo(W / 2, H * 0.48);
      g.arc(W / 2, H * 0.48, W + H, (i / 20) * TAU, ((i + 0.5) / 20) * TAU);
      g.fill();
    }
    g.fillStyle = c.dot;
    for (let i = 0; i < 90; i++) {
      g.beginPath();
      g.arc(hash(i) * W, hash(i + 0.5) * H, 2 + hash(i + 0.2) * 6, 0, TAU);
      g.fill();
    }
  }, 7, '#fffaf0');
  const mesh = sheetOfPicture(paintedLater(W, H, (g) => g.drawImage(board(), 0, 0)), w);
  return place(mesh, x, y, z);
}
