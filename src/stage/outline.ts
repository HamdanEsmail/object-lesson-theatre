import type { Thing } from '@shared/types';
import type { Point } from './anatomy';
import { TAU, clamp } from './math';

/** The outline of a thing, turned upright and scaled to a height of 1. */
export interface Upright {
  /** So much wider than in the photo is the actor, because a face needs room. `points` have it, the frame has not. */
  chunk: number;
  /** y up, the feet at 0, x around the middle. */
  points: Point[];
  /** Its box in the photo after turning, in photo heights. Needed to cut the picture in the same way. */
  frame: { cx: number; cy: number; turn: number; left: number; top: number; w: number; h: number };
}

/** @param aspect width / height of the photo */
export function upright(thing: Pick<Thing, 'outline' | 'box' | 'up'>, aspect: number): Upright {
  const cx = (thing.box.x + thing.box.w / 2) * aspect, cy = thing.box.y + thing.box.h / 2;
  const flat: [number, number][] = [];
  for (let i = 0; i + 1 < thing.outline.length; i += 2) flat.push([thing.outline[i]! * aspect - cx, thing.outline[i + 1]! - cy]);
  const turn = straightened(flat, (thing.up / 360) * TAU);
  return fit(turnedBy(flat, turn), { cx, cy, turn });
}

const turnedBy = (points: readonly [number, number][], turn: number): [number, number][] => {
  const cos = Math.cos(turn), sin = Math.sin(turn);
  return points.map(([x, y]) => [x * cos - y * sin, x * sin + y * cos]);
};

/** From this ratio of length to width on, a thing is a stick, and a stick stands straight. */
const STICK = 2.1;
/** Sticks that would lie like a plank across the whole stage get up. */
const PLANK = 2.7;

/**
 * Claude says roughly which way is up, and a fork that leans by thirty degrees carries its hat in the air. So long things
 * are turned until their own axis is upright: by as little as possible, and with the heavier end on top if they lay flat.
 */
export function straightened(points: readonly [number, number][], turn: number): number {
  const { angle, ratio, heavy } = axis(turnedBy(points, turn));
  if (ratio < STICK) return turn;
  // how far it still has to go: the axis has no direction, so never more than a quarter
  let more = -TAU / 4 - angle;
  while (more > TAU / 4) more -= TAU / 2;
  while (more < -TAU / 4) more += TAU / 2;
  if (Math.abs(more) <= TAU / 8) return turn + more;
  if (ratio < PLANK) return turn;
  // `heavy` looks along the axis to the thicker end, and that becomes the head
  const up = -TAU / 4 - heavy;
  return turn + Math.atan2(Math.sin(up), Math.cos(up));
}

/** The long axis of a shape (y down): its angle, how much longer than wide it is, and the direction of the thicker end. */
function axis(points: readonly [number, number][]) {
  let area = 0, mx = 0, my = 0, xx = 0, yy = 0, xy = 0;
  points.forEach(([ax, ay], i) => {
    const [bx, by] = points[(i + 1) % points.length]!, c = ax * by - bx * ay;
    area += c / 2;
    mx += ((ax + bx) * c) / 6;
    my += ((ay + by) * c) / 6;
    xx += ((ax * ax + ax * bx + bx * bx) * c) / 12;
    yy += ((ay * ay + ay * by + by * by) * c) / 12;
    xy += ((ax * by + 2 * ax * ay + 2 * bx * by + bx * ay) * c) / 24;
  });
  area ||= 1e-9;
  mx /= area;
  my /= area;
  xx = xx / area - mx * mx;
  yy = yy / area - my * my;
  xy = xy / area - mx * my;
  const angle = Math.atan2(2 * xy, xx - yy) / 2, middle = (xx + yy) / 2, wide = Math.hypot((xx - yy) / 2, xy);
  // the centre of mass lies nearer to the thick end than the middle between both ends
  const cos = Math.cos(angle), sin = Math.sin(angle), along = points.map(([x, y]) => x * cos + y * sin);
  const heavier = mx * cos + my * sin > (Math.max(...along) + Math.min(...along)) / 2;
  return { angle, ratio: Math.sqrt((middle + wide) / Math.max(1e-9, middle - wide)), heavy: heavier ? angle : angle + TAU / 2 };
}

/** As slim as this (width / height) an actor may be. Thinner things are cut wider, as in a caricature, or their face is a dot. */
const SLIM = 0.36;
const MOST = 2.4;

function fit(points: [number, number][], from: { cx: number; cy: number; turn: number }): Upright {
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  const left = Math.min(...xs), top = Math.min(...ys);
  const w = Math.max(...xs) - left, h = Math.max(...ys) - top;
  const chunk = clamp((SLIM / (w / h)) ** 0.85, 1, MOST);
  return {
    chunk,
    points: points.map(([x, y]) => [((x - left - w / 2) / h) * chunk, 1 - (y - top) / h]),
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
