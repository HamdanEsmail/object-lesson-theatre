import type { Thing } from '@shared/types';
import type { TablePhoto } from './api';
import type { Point } from './anatomy';
import { COPIES, blurred, canvas, inkOf, painted, type Ink } from './canvas';
import { type Rgb, parse } from './colour';
import { type Exposure, expose, exposed, exposureFor, lampOf, paleness } from './exposure';
import { type Flame, findFlame, mayBurn } from './flame';
import { TAU } from './math';
import { traced, upright } from './outline';

/** A picture cut from paper: the front with a white rim, the back for the thickness, and its outline. */
export interface Cutout {
  front: HTMLCanvasElement;
  back: HTMLCanvasElement;
  /** Width of the rim, and width and height of the picture inside of it, in pixels. */
  rim: number; w: number; h: number;
  /** See anatomy.ts: height 1, feet at 0, y up. */
  outline: Point[];
  /** So many times wider than in the photo. */
  chunk?: number;
  /** Height of the thing in the photo, in pixels: what is drawn larger than that shows nothing new. */
  grain?: number;
  colour: Rgb;
  /** The flame that burns on it in the photo. */
  flame?: Flame | null;
}

export type PhotoSource = TablePhoto['photo'];
export const sizeOf = (p: PhotoSource): [number, number] =>
  'naturalWidth' in p ? [p.naturalWidth, p.naturalHeight] : [p.width, p.height];

const PAPER = '#fffefa';

/** Cuts a thing out of the photo and stands it upright. `tall` is the height of the result in pixels. */
export function cutThing(photo: PhotoSource, thing: Thing, tall = 620): Cutout {
  const [pw, ph] = sizeOf(photo);
  const { points, frame, chunk } = upright(thing, pw / ph);
  const h = Math.round(Math.min(tall, tall * Math.sqrt(frame.h / (frame.w * chunk))));
  const k = h / frame.h; // canvas pixels per photo height
  const w = Math.round(frame.w * k * chunk);
  const rim = Math.round(Math.sqrt(w * h) * 0.02);
  const inside = canvas(w + 2 * rim, h + 2 * rim), g = inside.getContext('2d', { willReadFrequently: true })!;
  trace(g, points, w, h, rim);
  g.clip();
  g.translate(rim - frame.left * k * chunk, rim - frame.top * k);
  g.scale(chunk, 1);
  g.rotate(frame.turn);
  g.imageSmoothingQuality = 'high';
  g.drawImage(photo, -frame.cx * k, -frame.cy * k, (pw / ph) * k, k);
  g.resetTransform();
  const flame = mayBurn(thing) ? findFlame(pixelsOf(inside, 48, 96), 48, 96) : null;
  const fair = develop(inside, photo, thing);
  const front = painted(w + 2 * rim, h + 2 * rim, (f) => {
    rimAround(f, points, w, h, rim);
    f.drawImage(inside, 0, 0);
  });
  const back = painted(w + 2 * rim, h + 2 * rim, (f) => rimAround(f, points, w, h, rim));
  return { front, back, rim, w, h, outline: points, colour: exposed(parse(thing.colour), fair), chunk, flame, grain: Math.min(h, frame.h * ph) };
}

const lamps = new WeakMap<PhotoSource, Rgb>();
const pixelsOf = (picture: PhotoSource, w: number, h: number): Uint8ClampedArray => {
  const g = canvas(w, h).getContext('2d', { willReadFrequently: true })!;
  g.drawImage(picture, 0, 0, w, h);
  return g.getImageData(0, 0, w, h).data;
};
/** Gives a cut-out the exposure that it lacked in the photo: see exposure.ts. */
function develop(inside: HTMLCanvasElement, photo: PhotoSource, thing: Thing): Exposure {
  let lamp = lamps.get(photo);
  if (!lamp) lamps.set(photo, (lamp = lampOf(pixelsOf(photo, 48, 48))));
  const { width: w, height: h } = inside, fair = exposureFor(pixelsOf(inside, 40, 40), lamp, paleness(thing));
  const g = inkOf(inside), picture = g.getImageData(0, 0, w, h);
  expose(picture.data, pixelsOf(blurred(inside, Math.max(4, Math.min(w, h) / 9)), w, h), fair);
  g.putImageData(picture, 0, 0);
  return fair;
}

/** Makes a cut-out of a drawing on a transparent ground. */
export function cutPicture(picture: HTMLCanvasElement, colour?: string): Cutout {
  const { width, height } = picture;
  const small = canvas(Math.round((width / height) * 120), 120);
  const s = inkOf(small);
  s.drawImage(picture, 0, 0, small.width, small.height);
  const pixels = s.getImageData(0, 0, small.width, small.height).data;
  const filled = (x: number, y: number) => pixels[(y * small.width + x) * 4 + 3]! > 90;
  let [x0, y0, x1, y1] = [small.width, small.height, 0, 0];
  for (let y = 0; y < small.height; y++) {
    for (let x = 0; x < small.width; x++) {
      if (!filled(x, y)) continue;
      [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x + 1), Math.max(y1, y + 1)];
    }
  }
  if (x1 <= x0 || y1 <= y0) [x0, y0, x1, y1] = [0, 0, small.width, small.height];
  const k = height / 120;
  const w = Math.round((x1 - x0) * k), h = Math.round((y1 - y0) * k);
  const rim = Math.round(Math.sqrt(w * h) * 0.02);
  const inside = painted(w, h, (g) => g.drawImage(picture, -x0 * k, -y0 * k));
  const flat = painted(w, h, (g) => {
    g.drawImage(inside, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = PAPER;
    g.fillRect(0, 0, w, h);
  });
  const back = painted(w + 2 * rim, h + 2 * rim, (g) => {
    for (let i = 0; i < COPIES; i++) g.drawImage(flat, rim + Math.cos((i / COPIES) * TAU) * rim * 0.95, rim + Math.sin((i / COPIES) * TAU) * rim * 0.95);
  });
  const front = painted(w + 2 * rim, h + 2 * rim, (g) => {
    g.drawImage(back, 0, 0);
    g.drawImage(inside, rim, rim);
  });
  const outline = traced((x, y) => filled(x + x0, y + y0), x1 - x0, y1 - y0);
  return { front, back, rim, w, h, outline, colour: colour ? parse(colour) : averageOf(inside, 0.5, 0.45, 0.3) };
}

/** A prisoner's shirt: stripes over the lower part of the thing itself, so that they fit every shape. */
export function withStripes(cut: Cutout): HTMLCanvasElement {
  const { front, rim, w, h } = cut;
  const shirt = painted(front.width, front.height, (g) => {
    trace(g, cut.outline, w, h, rim);
    g.clip();
    const top = rim + h * 0.62, band = h * 0.075;
    for (let y = top, i = 0; y < front.height; y += band, i++) {
      g.fillStyle = i % 2 ? '#f4efe6' : '#1d1a24';
      g.beginPath();
      g.moveTo(0, y);
      g.quadraticCurveTo(front.width / 2, y + band * 0.8, front.width, y);
      g.lineTo(front.width, y + band * 2);
      g.lineTo(0, y + band * 2);
      g.fill();
    }
  });
  return painted(front.width, front.height, (g) => {
    g.drawImage(front, 0, 0);
    g.globalAlpha = 0.92;
    g.drawImage(shirt, 0, 0);
  });
}

/** Average colour of a round spot; positions in fractions of the picture. */
export function averageOf(picture: HTMLCanvasElement, x: number, y: number, r: number): Rgb {
  const small = canvas(8, 8);
  const g = small.getContext('2d', { willReadFrequently: true })!;
  const side = r * picture.height;
  g.drawImage(picture, x * picture.width - side, y * picture.height - side, 2 * side, 2 * side, 0, 0, 8, 8);
  const d = g.getImageData(0, 0, 8, 8).data;
  const sum: Rgb = [0, 0, 0];
  let n = 0;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3]! < 200) continue;
    sum[0] += d[i]!;
    sum[1] += d[i + 1]!;
    sum[2] += d[i + 2]!;
    n++;
  }
  return n ? [sum[0] / n, sum[1] / n, sum[2] / n] : [150, 110, 90];
}

/** Draws the outline as a soft line, the way scissors go round corners. */
export function trace(g: Ink, points: readonly Point[], w: number, h: number, inset: number): void {
  const x = (p: Point) => inset + w / 2 + p[0] * h, y = (p: Point) => inset + (1 - p[1]) * h;
  const last = points.at(-1)!, first = points[0]!;
  g.beginPath();
  g.moveTo((x(last) + x(first)) / 2, (y(last) + y(first)) / 2);
  points.forEach((p, i) => {
    const q = points[(i + 1) % points.length]!;
    g.quadraticCurveTo(x(p), y(p), (x(p) + x(q)) / 2, (y(p) + y(q)) / 2);
  });
  g.closePath();
}

function rimAround(g: Ink, points: readonly Point[], w: number, h: number, rim: number) {
  trace(g, points, w, h, rim);
  g.lineJoin = 'round';
  g.lineWidth = rim * 1.95;
  g.strokeStyle = g.fillStyle = PAPER;
  g.stroke();
  g.fill();
}
