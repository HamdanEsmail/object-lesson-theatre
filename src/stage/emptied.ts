import type { TablePhoto } from './api';
import { averageAround, blurred, canvas, inkOf, painted } from './canvas';
import { sizeOf } from './cut';

/**
 * The visitor's table without its things. Where something stood, the emptied photo is a guess and often smeary. Nobody
 * minds a table that is out of focus there, so the guessed places are laid soft over the sharp ones.
 */
const known = new WeakMap<TablePhoto['photo'], HTMLCanvasElement>();
export function emptied(table: TablePhoto): HTMLCanvasElement {
  let picture = known.get(table.photo);
  if (!picture) known.set(table.photo, (picture = calmed(table)));
  return picture;
}

/** Nobody sees more than this, and phones refuse pictures that are too large. */
const WIDEST = 1600;

function calmed({ photo, empty, things }: TablePhoto): HTMLCanvasElement {
  const [w, h] = sizeOf(empty ?? photo), k = Math.min(1, WIDEST / Math.max(w, h));
  const sharp = painted(w * k, h * k, (g) => g.drawImage(empty ?? photo, 0, 0, Math.round(w * k), Math.round(h * k)));
  const { width, height } = sharp;
  const round = (g: CanvasRenderingContext2D, outline: readonly number[], kx: number, ky: number) => {
    g.beginPath();
    for (let i = 0; i + 1 < outline.length; i += 2) g.lineTo(outline[i]! * kx, outline[i + 1]! * ky);
    g.closePath();
  };
  if (!empty) {
    // without an emptied photo the places are painted over with what is around them
    const around = blurred(sharp, 40), g = inkOf(sharp);
    for (const { outline, box } of things) {
      round(g, outline, width, height);
      g.fillStyle = averageAround(around, box);
      g.fill();
    }
  }
  const small = { w: Math.round(width / 10), h: Math.round(height / 10) };
  const mask = painted(small.w, small.h, (g) => {
    g.lineJoin = 'round';
    g.lineWidth = Math.max(small.w, small.h) * 0.045;
    for (const { outline } of things) {
      round(g, outline, small.w, small.h);
      g.fill();
      g.stroke();
    }
  });
  const soft = softened(sharp, Math.max(width, height) / 70);
  const laid = painted(width, height, (g) => {
    g.drawImage(softened(mask, 3), 0, 0, width, height);
    g.globalCompositeOperation = 'source-in';
    g.drawImage(soft, 0, 0, width, height);
  });
  inkOf(sharp).drawImage(laid, 0, 0);
  return sharp;
}

/** Out of focus. Step by step upwards again, because one large step leaves squares. */
export function softened(picture: HTMLCanvasElement, by: number): HTMLCanvasElement {
  let soft = blurred(picture, by);
  while (soft.width * 2 < picture.width) {
    const from = soft;
    soft = painted(from.width * 2, from.height * 2, (g) => g.drawImage(from, 0, 0, from.width * 2, from.height * 2));
  }
  return soft;
}

/** The picture runs out softly at its edges, so that it goes over into the blurred table around it. */
export const faded = (picture: HTMLCanvasElement, edge: number): HTMLCanvasElement => {
  const { width, height } = picture, wide = Math.round(edge * width);
  return painted(width, height, (g) => {
    g.drawImage(picture, 0, 0);
    g.globalCompositeOperation = 'destination-out';
    for (const [x, y] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x0 = x < 0 ? width : 0, y0 = y < 0 ? height : 0;
      const out = g.createLinearGradient(x0, y0, x0 + x * wide, y0 + y * wide);
      out.addColorStop(0, 'rgba(0,0,0,1)');
      out.addColorStop(0.5, 'rgba(0,0,0,.45)');
      out.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = out;
      g.fillRect(0, 0, width, height);
    }
  });
};

/** What lies around the photo: so far out of focus that the mirror images do not show, and darker. */
export const surroundings = (picture: HTMLCanvasElement): HTMLCanvasElement => {
  const base = canvas(256, Math.round((256 * picture.height) / picture.width)), g = inkOf(base);
  g.drawImage(softened(picture, Math.max(picture.width, picture.height) / 14), 0, 0, base.width, base.height);
  // half way to one single colour, or a repeated blob looks like wallpaper
  g.globalAlpha = 0.45;
  g.drawImage(blurred(picture, Math.max(picture.width, picture.height)), 0, 0, 1, 1, 0, 0, base.width, base.height);
  g.globalAlpha = 1;
  g.fillStyle = 'rgba(20,6,14,.38)';
  g.fillRect(0, 0, base.width, base.height);
  return base;
};
