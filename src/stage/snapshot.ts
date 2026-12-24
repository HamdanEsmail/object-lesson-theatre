import type { Thing } from '@shared/types';
import { type Ink, inkOf, painted } from './canvas';
import { type PhotoSource, sizeOf } from './cut';
import { clamp } from './math';

/** So much of the table is seen around the thing, as a share of its longer side. */
const ROUND = 0.32;

/** The thing as it lay on the table, on a small print with a white edge: this is who plays here. Drawn around 0, 0. */
export function snapshot(g: Ink, photo: PhotoSource, { box }: Thing, side: number): void {
  const [pw, ph] = sizeOf(photo), w = box.w * pw, h = box.h * ph;
  const cut = Math.min(pw, ph, Math.max(w, h) * (1 + 2 * ROUND)), edge = side * 0.06, inner = side - 2 * edge;
  const x = clamp((box.x + box.w / 2) * pw - cut / 2, 0, pw - cut), y = clamp((box.y + box.h / 2) * ph - cut / 2, 0, ph - cut);
  g.save();
  g.shadowColor = 'rgba(0,0,0,.4)';
  g.shadowBlur = side * 0.07;
  g.shadowOffsetY = side * 0.03;
  g.fillStyle = '#fffdf6';
  g.fillRect(-side / 2, -side / 2, side, side * 1.1);
  g.shadowColor = 'transparent';
  g.imageSmoothingQuality = 'high';
  const print = () => g.drawImage(photo, x, y, cut, cut, -inner / 2, -inner / 2, inner, inner);
  print();
  // Photos taken in the evening are developed brighter: the same picture, laid over itself like light.
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = clamp((0.42 - brightness(photo, x, y, cut)) / 0.22);
  print();
  g.restore();
}

/** 0 black, 1 white. */
function brightness(photo: PhotoSource, x: number, y: number, cut: number): number {
  const { data } = inkOf(painted(8, 8, (g) => g.drawImage(photo, x, y, cut, cut, 0, 0, 8, 8))).getImageData(0, 0, 8, 8);
  return data.reduce((sum, v, i) => sum + (i % 4 === 3 ? 0 : v), 0) / (8 * 8 * 3 * 255);
}
