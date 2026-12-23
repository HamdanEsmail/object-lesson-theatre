import { clamp } from './math';

/**
 * Where the parts of an actor go, measured from the outline of a thing.
 *
 * Input: the outline as it stands upright, with y up, the lowest point at 0 and the highest at 1, x around the middle of
 * the thing. Everything that comes out uses the same units: heights of the thing.
 */
export type Point = readonly [number, number];

export interface Anatomy {
  /** Width of the thing when its height is 1. */
  width: number;
  /** The circle in which the face sits, and how much of the thing is above its middle where the brows are (in radii). */
  face: { x: number; y: number; r: number; room: number };
  /** How high the thing is left and right of the face, where curlers and flowers sit. 0 where there is nothing. */
  temples: [number, number];
  /** Where the arms begin, left and right. */
  shoulders: [Point, Point];
  /** Where the legs begin: height, middle and distance from the middle. */
  legs: { y: number; x: number; apart: number };
  /** The edge on which a hat rests, and how wide the head is there. */
  crown: { x: number; y: number; w: number };
  /** Right under the face: how wide a coat has to be there. */
  neck: { x: number; y: number; w: number };
  /** Clearly under the open mouth, on round things at their lower edge: where a necklace, a scarf or a tie goes round. */
  collar: { x: number; y: number; w: number };
  /** The widest place of the lower half: the size of a coat. */
  waist: { x: number; y: number; w: number };
}

/** The part of a horizontal line inside of the outline that is closest to `near`. */
export function slice(outline: readonly Point[], y: number, near: number): [number, number] | null {
  const cuts: number[] = [];
  for (let i = 0; i < outline.length; i++) {
    const [ax, ay] = outline[i]!, [bx, by] = outline[(i + 1) % outline.length]!;
    if (ay > y !== by > y) cuts.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
  }
  cuts.sort((a, b) => a - b);
  let best: [number, number] | null = null;
  let distance = Infinity;
  for (let i = 0; i + 1 < cuts.length; i += 2) {
    const a = cuts[i]!, b = cuts[i + 1]!;
    const d = near < a ? a - near : near > b ? near - b : 0;
    if (d < distance || (d === distance && best && b - a > best[1] - best[0])) [best, distance] = [[a, b], d];
  }
  return best;
}

/** Distance to the outline, positive inside. */
export function depth(outline: readonly Point[], x: number, y: number): number {
  let inside = false;
  let nearest = Infinity;
  for (let i = 0; i < outline.length; i++) {
    const [ax, ay] = outline[i]!, [bx, by] = outline[(i + 1) % outline.length]!;
    if (ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax)) inside = !inside;
    const dx = bx - ax, dy = by - ay;
    const k = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1));
    nearest = Math.min(nearest, Math.hypot(x - ax - k * dx, y - ay - k * dy));
  }
  return inside ? nearest : -nearest;
}

/** A face needs this much of the height of a thin thing, even if the eyes reach over its edge. */
const SMALLEST_FACE = 0.185;
const LARGEST_FACE = 0.34;

export function measure(outline: readonly Point[]): Anatomy {
  const xs = outline.map((p) => p[0]);
  const left = Math.min(...xs), right = Math.max(...xs);
  const found = findFace(outline, left, right);
  const above = (x: number) => {
    for (let y = 1; y > 0; y -= 0.02) if (depth(outline, x, y) >= 0) return y;
    return 0;
  };
  const face = { ...found, room: (Math.min(...[-0.5, 0.5].map((s) => above(found.x + s * found.r) || 1)) - found.y) / found.r };

  const at = (y: number): [number, number] => slice(outline, clamp(y, 0.02, 0.98), face.x) ?? [face.x - face.r, face.x + face.r];
  const armsY = clamp(face.y - face.r * 0.55, 0.12, 0.9);
  const arms = at(armsY);
  const foot = at(0.05);
  const footWidth = foot[1] - foot[0];
  const neckY = clamp(face.y - face.r * 1.05, 0.06, 0.9);
  const neck = at(neckY);
  // As low as the body goes on under the face: what hangs at one leg of a toy is no necklace.
  let collarY = clamp(face.y - face.r * 1.4, 0.1, 0.9);
  const under = ([a, b]: [number, number]) => a <= face.x && b >= face.x;
  while (collarY < neckY && !under(at(collarY))) collarY += 0.02;
  const [from, to] = at(collarY), beside = Math.min((to - from) / 2, face.r * 0.8);
  const collarX = clamp(clamp((from + to) / 2, face.x - face.r * 0.4, face.x + face.r * 0.4), from + beside, to - beside);
  const waistY = clamp((face.y - face.r) * 0.55, 0.1, 0.5);
  const waist = at(waistY);

  // The highest point above the face carries the hat, not the spout of a teapot next to it.
  let top = 0;
  for (let i = -4; i <= 4; i++) {
    const y = above(face.x + (i / 4) * face.r * 0.7);
    if (y > face.y) top = Math.max(top, y);
  }
  const head = at(Math.min(top - 0.06, face.y + face.r * 0.8));
  return {
    width: right - left,
    face,
    temples: [above(face.x - face.r * 0.95), above(face.x + face.r * 0.95)],
    shoulders: [[arms[0], armsY], [arms[1], armsY]],
    legs: { y: 0, x: (foot[0] + foot[1]) / 2, apart: clamp(footWidth * 0.27, 0.055, 0.3) },
    crown: { x: face.x, y: top, w: Math.min(head[1] - head[0], face.r * 3.2) },
    neck: { x: (neck[0] + neck[1]) / 2, y: neckY, w: neck[1] - neck[0] },
    collar: { x: collarX, y: collarY, w: 2 * Math.min(collarX - from, to - collarX) },
    waist: { x: (waist[0] + waist[1]) / 2, y: waistY, w: waist[1] - waist[0] },
  };
}

/** The largest circle inside; a little more space is given up for a place in the upper middle. */
function findFace(outline: readonly Point[], left: number, right: number): Omit<Anatomy['face'], 'room'> {
  const middle = (left + right) / 2, width = right - left;
  let best = { x: middle, y: 0.6, r: 0 };
  let bestScore = -Infinity;
  const look = (x: number, y: number) => {
    const r = Math.min(depth(outline, x, y), LARGEST_FACE);
    const score = r - (y < 0.62 ? 0.24 : 0.16) * Math.abs(y - 0.62) - 0.05 * (Math.abs(x - middle) / width);
    if (score > bestScore) [best, bestScore] = [{ x, y, r }, score];
  };
  const steps = 22;
  for (let i = 1; i < steps; i++) for (let j = 1; j < steps; j++) look(left + (i / steps) * width, j / steps);
  const { x, y } = best;
  for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) look(x + (i / 3) * (width / steps), y + j / 3 / steps);
  // Flat things get a face that is a little too large for them: that is what makes them funny, and readable.
  const flat = clamp((width - 1) * 0.5) * 0.24;
  return { ...best, r: Math.max(best.r * (1.04 + flat), SMALLEST_FACE) };
}

/** How tall a thing is on stage. Real sizes, pressed together, so that a teapot is taller than a salt shaker. */
export function stageHeight(cm: number, width: number): number {
  const longest = 2.5 * (clamp(cm, 4, 60) / 13) ** 0.3;
  return width <= 1 ? clamp(longest, 1.6, 3.5) : clamp((longest * 1.12) / width, 1.3, 2.6);
}
