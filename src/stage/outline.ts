import type { Thing } from '@shared/types';
import type { Point } from './anatomy';
import { TAU } from './math';

/** The outline of a thing, turned upright and scaled to a height of 1. */
export interface Upright {
  /** y up, the feet at 0, x around the middle. */
  points: Point[];
  /** Its box in the photo after turning, in photo heights. Needed to cut the picture in the same way. */
  frame: { cx: number; cy: number; turn: number; left: number; top: number; w: number; h: number };
}

/** @param aspect width / height of the photo */
export function upright(thing: Pick<Thing, 'outline' | 'box' | 'up'>, aspect: number): Upright {
  const turn = (thing.up / 360) * TAU;
  const cos = Math.cos(turn), sin = Math.sin(turn);
  const cx = (thing.box.x + thing.box.w / 2) * aspect, cy = thing.box.y + thing.box.h / 2;
  const turned: [number, number][] = [];
  for (let i = 0; i + 1 < thing.outline.length; i += 2) {
    const x = thing.outline[i]! * aspect - cx, y = thing.outline[i + 1]! - cy;
    turned.push([x * cos - y * sin, x * sin + y * cos]);
  }
  return fit(turned, { cx, cy, turn });
}

function fit(points: [number, number][], from: { cx: number; cy: number; turn: number }): Upright {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  const w = Math.max(...xs) - left, h = Math.max(...ys) - top;
  return {
    points: points.map(([x, y]) => [(x - left - w / 2) / h, 1 - (y - top) / h]),
    frame: { ...from, left, top, w, h },
  };
}

/** The outline of a drawing on a transparent ground: the outermost pixels of each row. Good enough for paper figures. */
export function traced(alpha: (x: number, y: number) => boolean, w: number, h: number): Point[] {
  const rows: [number, number, number][] = [];
  const step = Math.max(1, Math.floor(h / 60));
  for (let y = 0; y < h; y += step) {
    let a = 0, b = w - 1;
    while (a < w && !alpha(a, y)) a++;
    while (b > a && !alpha(b, y)) b--;
    if (a < b) rows.push([y, a, b]);
  }
  if (rows.length < 2) return [[-0.4, 0], [0.4, 0], [0.4, 1], [-0.4, 1]];
  const top = rows[0]![0], tall = rows.at(-1)![0] - top;
  const middle = (Math.min(...rows.map((r) => r[1])) + Math.max(...rows.map((r) => r[2]))) / 2;
  const at = (x: number, y: number): Point => [(x - middle) / tall, 1 - (y - top) / tall];
  return [...rows.map(([y, , b]) => at(b, y)), ...rows.toReversed().map(([y, a]) => at(a, y))];
}
