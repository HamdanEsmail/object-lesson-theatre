import type { Cam } from './api';
import { TAU, clamp, mix } from './math';

/**
 * Framing. A shot says who has to be in the picture and how close; where the camera stands follows from the measures of
 * the actors and from the shape of the screen. So the same scene works on a wide laptop and on a phone held upright.
 */
export type ShotSize = 'wide' | 'full' | 'medium' | 'close' | 'tight';

/** The place that somebody takes up on stage, in world units. */
export interface Subject {
  x: number; z: number;
  /** Half of the width, with arms. */
  half: number;
  feet: number; top: number;
  /** Middle and radius of the face. */
  faceX: number; faceY: number; faceR: number;
  /** A card: it has no face, all of it has to be in the picture at any size. */
  whole?: boolean;
  /** Words hang above the head: a close shot shows them too. */
  sign?: boolean;
  /** Pixels of the photo for one world unit. */
  grain?: number;
}

export interface Framing {
  size: ShotSize;
  aspect: number;
  /** Radians around the actors: positive looks from the right. */
  yaw?: number;
  /** Radians: positive looks from above. */
  pitch?: number;
  /** 0 to 1: how far the slow push towards them has gone. */
  push?: number;
  /** Free space on one side, -1 left to 1 right: for a card, or for the look of somebody. */
  lead?: number;
  fov?: number;
  /** Height of the picture on the screen, in the pixels of a page. */
  tall?: number;
}

/** Room around the actors, as a share of the picture. Captions lie over the lower edge of wide pictures. */
const EDGE = 0.05;
const CAPTION = 0.13;
/** So many times larger than in the photo a thing may be shown. Closer than that a face is a blotch, so the camera keeps its distance. */
const BLOWN_UP = 3;

type Box = { left: number; right: number; low: number; high: number; z: number; near: number };

function boxOf(s: Subject, size: ShotSize): Box {
  const r = s.faceR, near = s.z + 0.5;
  const whole = { left: s.x - s.half, right: s.x + s.half, low: s.feet, high: s.top + 0.12, z: s.z, near };
  const around = (wide: number, down: number, up: number): Box => ({
    left: s.faceX - r * wide, right: s.faceX + r * wide, low: s.faceY - r * down, high: s.faceY + r * up, z: s.z, near,
  });
  if (s.whole) return whole;
  if (size === 'medium') {
    const waist = around(1.9, 1.9, 1.7);
    return { ...waist, left: Math.min(waist.left, s.x - s.half * 0.8), right: Math.max(waist.right, s.x + s.half * 0.8), high: Math.max(waist.high, s.top + 0.08), low: Math.max(waist.low, s.feet) };
  }
  if (size === 'close') {
    const head = around(1.65, 1.5, 1.6);
    return s.sign ? { ...head, high: Math.max(head.high, s.top + 0.08) } : head;
  }
  if (size === 'tight') return around(1.1, 0.85, 1.0);
  return whole;
}

/** Shows at least `need` world units from top to bottom, as long as there is more of somebody to be seen. */
function asFarAs(need: number, box: Box, whole: Box): Box {
  const has = box.high - box.low, all = whole.high - whole.low, k = all > has ? clamp((need - has) / (all - has)) : 0;
  return k ? { ...box, left: mix(box.left, Math.min(box.left, whole.left), k), right: mix(box.right, Math.max(box.right, whole.right), k), low: mix(box.low, whole.low, k), high: mix(box.high, whole.high, k) } : box;
}

export function frame(who: readonly Subject[], o: Framing): Cam {
  const fov = o.fov ?? { wide: 34, full: 31, medium: 28, close: 25, tight: 22 }[o.size];
  const boxes = who.map((s) => asFarAs(o.tall ? o.tall / ((s.grain ?? Infinity) * BLOWN_UP) : 0, boxOf(s, o.size), boxOf(s, 'full')));
  const extra = o.size === 'wide' ? 1.3 : 0;
  const left = Math.min(...boxes.map((b) => b.left)) - extra, right = Math.max(...boxes.map((b) => b.right)) + extra;
  const low = Math.min(...boxes.map((b) => b.low)), high = Math.max(...boxes.map((b) => b.high)) + extra * 0.8;
  const front = Math.max(...boxes.map((b) => b.near));

  const slope = Math.tan((fov / 720) * TAU);
  const caption = o.aspect > 1.2 && o.size !== 'tight' ? CAPTION : 0.03;
  const usedH = 1 - 2 * EDGE - caption, lead = o.lead ?? 0;
  const usedW = 1 - 2 * EDGE - Math.abs(lead) * (o.aspect > 1.2 ? 0.42 : 0);
  const far = Math.max((high - low) / 2 / slope / usedH, (right - left) / 2 / (slope * o.aspect) / usedW);
  const push = 1 - 0.12 * clamp(o.push ?? 0);
  const yaw = o.yaw ?? 0, pitch = o.pitch ?? { wide: 0.05, full: 0.04, medium: 0.03, close: 0.01, tight: 0 }[o.size];

  let distance = far;
  for (let tries = 0; ; tries++) {
    const tall = 2 * slope * distance, wide = tall * o.aspect;
    // the middle of the used part of the picture lies a little above its real middle, because of the captions
    const x = (left + right) / 2 + (o.aspect > 1.2 ? lead * wide * 0.21 : 0);
    // an upright picture has height to spare: more wall and less floor
    const y = (low + high) / 2 - (tall * caption) / 2 + (o.aspect < 1 ? Math.max(0, tall - (high - low)) * 0.13 : 0);
    const d = distance * (o.size === 'tight' || tries < 14 ? push : 1);
    const cam: Cam = {
      p: [x + Math.sin(yaw) * d, Math.max(0.35, y + Math.sin(pitch) * d), front + Math.cos(yaw) * Math.cos(pitch) * d],
      l: [x, y, front - 0.5], f: fov,
    };
    if (tries >= 14 || boxes.every((b) => holds(cam, o.aspect, b))) return cam;
    distance *= 1.06;
  }
}

const inPicture = (cam: Cam, aspect: number, x: number, y: number, z: number): boolean => {
  locate(cam, aspect, x, y, z);
  return seen[0]! > 0.005 && seen[0]! < 0.995 && seen[1]! > 0.005 && seen[1]! < 0.995;
};
const holds = (cam: Cam, aspect: number, b: Box) =>
  inPicture(cam, aspect, b.left, b.low, b.z) && inPicture(cam, aspect, b.left, b.high, b.z) && inPicture(cam, aspect, b.right, b.low, b.z) && inPicture(cam, aspect, b.right, b.high, b.z);

/** Where a point of the world is in the picture: 0..1, y down. */
export function project(cam: Cam, aspect: number, [x, y, z]: readonly [number, number, number]): [number, number] {
  locate(cam, aspect, x, y, z);
  return [seen[0]!, seen[1]!];
}
const seen = new Float64Array(2);
/** Hundreds of times in every picture, so it is written out in numbers and leaves its answer in `seen`. */
function locate({ p, l, f }: Cam, aspect: number, x: number, y: number, z: number): void {
  let ax = l[0] - p[0], ay = l[1] - p[1], az = l[2] - p[2];
  const far = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
  ax /= far;
  ay /= far;
  az /= far;
  // to the side: ahead x (0, 1, 0); up: side x ahead
  const flat = Math.sqrt(ax * ax + az * az) || 1, sx = -az / flat, sz = ax / flat;
  const ux = -sz * ay, uy = sz * ax - sx * az, uz = sx * ay;
  const vx = x - p[0], vy = y - p[1], vz = z - p[2], depth = Math.max(1e-3, vx * ax + vy * ay + vz * az), slope = Math.tan((f / 720) * TAU);
  seen[0] = 0.5 + (vx * sx + vz * sz) / depth / slope / aspect / 2;
  seen[1] = 0.5 - (vx * ux + vy * uy + vz * uz) / depth / slope / 2;
}

/** From one framing to another. */
export function between(a: Cam, b: Cam, k: number): Cam {
  const each = (p: Cam['p'], q: Cam['p']): Cam['p'] => [mix(p[0], q[0], k), mix(p[1], q[1], k), mix(p[2], q[2], k)];
  return { p: each(a.p, b.p), l: each(a.l, b.l), f: mix(a.f, b.f, k), roll: mix(a.roll ?? 0, b.roll ?? 0, k) };
}

/** The camera trembles: thunder, a stamp, a slap. */
export function shaken(cam: Cam, much: number, t: number): Cam {
  if (much < 0.002) return cam;
  const x = (Math.sin(t * 71) + Math.sin(t * 43 + 1)) * 0.5 * much, y = (Math.sin(t * 63 + 2) + Math.sin(t * 37)) * 0.5 * much;
  return { ...cam, p: [cam.p[0] + x, cam.p[1] + y, cam.p[2]], l: [cam.l[0] + x * 0.7, cam.l[1] + y * 0.7, cam.l[2]], roll: (cam.roll ?? 0) + x * 0.04 };
}
