import { clamp, mix } from '../math';
import { type FaceState, moodFace } from './moods';
import type { Glove } from './hands';

/**
 * How an actor stands at one moment. The pose is built anew for every picture, layer upon layer: the mood, then the
 * gesture of the line, then what the script makes them do. Each layer writes into the same object, so nothing is
 * allocated while the film runs.
 */
export interface Hand {
  /** Place of the glove, in the space of the body before it bends. */
  x: number; y: number; z: number;
  shape: Glove;
  /** Turned against the direction of the arm, in radians. */
  turn: number;
  /** How far the elbow sticks out. */
  elbow: number;
  scale: number;
}
export interface Pose {
  x: number; y: number; z: number;
  rx: number; ry: number; rz: number;
  scale: number;
  hidden: boolean;
  /** Flat and wide (+) or tall and thin (-). */
  squash: number;
  /** Leans to the side in a curve, rolls forward, twists, bulges, ripples. */
  bend: number; curl: number; twist: number; puff: number; ripple: number;
  /** Runs down like wax (0 to 1), torn in two halves (width of the gap in shares of the body). */
  sag: number; gap: number;
  /** How far hanging things swing. */
  swing: number;
  /** 1 has the true width of a thin thing, as it lies in the photo; 0 is as chunky as an actor has to be. */
  slim: number;
  /** Length of the legs (0 to 1), phase of walking (0 stands still) and how high the feet go. */
  legs: number; step: number; stride: number;
  /** 0 to 1: face, costume and arms can appear one after the other. */
  face: number; kit: number; arms: number;
  /** 1 is a black shape against the light; the face stays. */
  shade: number;
  mask: FaceState;
  hands: [Hand, Hand];
}

/** Sizes of a body in world units, from its anatomy. */
export interface Build {
  height: number;
  width: number;
  legs: number;
  face: { x: number; y: number; r: number };
  shoulders: [{ x: number; y: number }, { x: number; y: number }];
  crown: number;
  /** Length of an arm, and size of a glove. */
  reach: number;
  glove: number;
}

export type Side = 0 | 1; // left and right as the audience sees it
const newHand = (): Hand => ({ x: 0, y: 0, z: 0, shape: 'hang', turn: 0, elbow: 0.3, scale: 1 });

export const newPose = (): Pose => ({
  x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, scale: 1, hidden: false, squash: 0, bend: 0, curl: 0, twist: 0, puff: 0, ripple: 0, sag: 0, gap: 0,
  swing: 0, slim: 0, legs: 1, step: 0, stride: 1, face: 1, kit: 1, arms: 1, shade: 0, mask: moodFace('calm'), hands: [newHand(), newHand()],
});

export function rest(p: Pose, body: Build): Pose {
  p.x = p.y = p.z = p.rx = p.ry = p.rz = 0;
  p.squash = p.bend = p.curl = p.twist = p.puff = p.ripple = p.sag = p.gap = p.swing = p.slim = p.step = p.shade = 0;
  p.scale = p.legs = p.stride = p.face = p.kit = p.arms = 1;
  p.hidden = false;
  moodFace('calm', p.mask);
  for (const side of [0, 1] as const) {
    hold(p, body, side, 'side', 'hang', 1);
    p.hands[side].scale = 1;
  }
  return p;
}

/** Places a glove can go to. They follow the measured body, so a teapot and a napkin both find their heart. */
export type Spot =
  | 'side' | 'hip' | 'heart' | 'crossed' | 'chin' | 'mouth' | 'cheek' | 'eyes' | 'brow' | 'head'
  | 'front' | 'half' | 'out' | 'high' | 'wide' | 'clasped';

const at = { x: 0, y: 0, z: 0 };
function find(body: Build, side: Side, spot: Spot): typeof at {
  const s = side === 0 ? -1 : 1;
  const { face, glove } = body, shoulder = body.shoulders[side], A = body.reach, r = face.r;
  const set = (x: number, y: number, z: number) => {
    at.x = x;
    at.y = y;
    at.z = z;
    return at;
  };
  // Under the chin, but never over the mouth: on small faces the glove needs more room than the chin has.
  const low = Math.max(Math.min(face.y - r * 1.15, face.y - r * 0.84 - glove * 0.42), Math.min(0.12, face.y - r * 1.05));
  const beside = r * 0.6 + glove * 0.42; // so far out a glove leaves the eye free
  switch (spot) {
    case 'side': return set(shoulder.x + s * 0.3 * A, Math.max(shoulder.y - 0.72 * A, -body.legs * 0.6), 0.16);
    case 'hip': return set(shoulder.x + s * 0.06 * A, Math.max(shoulder.y - 0.55 * A, 0), 0.24);
    case 'heart': return set(face.x + s * r * 0.3, low, 0.34);
    case 'clasped': return set(face.x + s * r * 0.17, low + r * 0.1, 0.36);
    case 'crossed': return set(face.x - s * r * 0.42, low + s * r * 0.08, 0.34 + (side ? 0.05 : 0));
    case 'chin': return set(face.x + s * r * 0.34, face.y - Math.max(r * 0.92, r * 0.62 + glove * 0.4), 0.4);
    case 'mouth': return set(face.x + s * Math.max(r * 0.72, glove * 0.5), face.y - r * 0.5, 0.42);
    case 'cheek': return set(face.x + s * Math.max(r * 1.02, beside), face.y - r * 0.22, 0.4);
    case 'eyes': return set(face.x + s * r * 0.46, face.y + r * 0.24, 0.42);
    case 'brow': return set(face.x + s * r * 0.4, face.y + r * 0.95, 0.42);
    case 'head': return set(face.x + s * Math.max(r * 1.12, beside + r * 0.1), face.y + r * 1.0, 0.3);
    case 'front': return set(shoulder.x + s * 0.2 * A, shoulder.y - 0.1 * A, 0.62);
    case 'half': return set(shoulder.x + s * 0.46 * A, shoulder.y + 0.12 * A, 0.3);
    case 'out': return set(shoulder.x + s * 0.92 * A, shoulder.y + 0.2 * A, 0.3);
    case 'high': return set(shoulder.x + s * 0.44 * A, shoulder.y + 0.92 * A, 0.24);
    case 'wide': return set(shoulder.x + s * 0.8 * A, shoulder.y + 0.66 * A, 0.24);
  }
}

/** Moves a hand towards a spot; `k` is how much of the way. */
export function hold(
  p: Pose, body: Build, side: Side, spot: Spot, shape: Glove, k = 1, turn = 0, elbow = 0.32, dx = 0, dy = 0,
): void {
  if (k <= 0.001) return;
  const hand = p.hands[side];
  const to = find(body, side, spot);
  hand.x = mix(hand.x, to.x + dx, k);
  hand.y = mix(hand.y, to.y + dy, k);
  hand.z = mix(hand.z, to.z, k) + 0.18 * Math.sin(Math.PI * clamp(k)); // on its way it stays in front of the body
  hand.turn = mix(hand.turn, turn, k);
  hand.elbow = mix(hand.elbow, elbow, k);
  if (k > 0.5) hand.shape = shape;
}
export const both = (
  p: Pose, body: Build, spot: Spot, shape: Glove, k = 1, turn = 0, elbow = 0.32, dx = 0, dy = 0,
): void => {
  hold(p, body, 0, spot, shape, k, turn, elbow, -dx, dy);
  hold(p, body, 1, spot, shape, k, -turn, elbow, dx, dy);
};
