import type { Gesture } from '@shared/words';
import { clamp, mix, pulse, ramp } from '../math';
import { YAWN_SECONDS } from '../timing';
import { type Build, type Pose, type Side, both, hold } from './pose';

/**
 * One movement of the hands during a line. `q` counts seconds from its first word, `long` is how long the line lasts and
 * `to` the side on which the listener stands: -1 left, 1 right, 0 the audience.
 */
type Move = (p: Pose, b: Build, q: number, long: number, to: number, k: number) => void;

/** The fist comes down so long after the first word. */
export const SLAM_HIT = 0.5;

const near = (to: number): Side => (to < 0 ? 0 : 1);
const far = (to: number): Side => (to < 0 ? 1 : 0);

const MOVES: Record<Gesture, Move> = {
  point: (p, b, q, _, to, k) => {
    const side = near(to || 1);
    const jab = 0.12 * b.reach * (pulse(q, 0.45, 0.25) + pulse(q, 0.8, 0.25));
    if (to === 0) hold(p, b, side, 'front', 'point', k, 0.2, 0.5, 0, jab);
    else hold(p, b, side, 'out', 'point', k, 0, 0.12, to * jab, 0.05);
    p.bend += 0.1 * (to || 0.4) * k;
  },
  shrug: (p, b, q, _, _to, k) => {
    const up = ramp(q, 0.1, 0.25) * (1 - ramp(q, 1.1, 0.4));
    p.squash += 0.06 * up * k;
    p.bend += 0.08 * up * k;
    both(p, b, 'half', 'up', k, 0.7, 0.5, 0.12 * b.reach, 0.22 * b.reach * up);
  },
  cross: (p, b, q, _, to, k) => {
    // one hand lies on the other arm, the other one is tucked in behind it
    const huff = pulse(q, 0.25, 0.4);
    p.curl -= 0.12 * k;
    p.squash -= 0.05 * huff * k;
    p.rz -= 0.03 * (to || 1) * k;
    hold(p, b, 0, 'crossed', 'fist', k, 0.3, 0.75, 0.3 * b.face.r);
    hold(p, b, 1, 'crossed', 'flat', k, 0.3, 0.75, -0.36 * b.face.r, 0.12 * b.face.r);
  },
  hips: (p, b, q, _, _to, k) => {
    p.bend += 0.05 * Math.sin(q * 5) * k;
    both(p, b, 'hip', 'fist', k, 1.1, 0.95);
  },
  heart: (p, b, q, _, to, k) => {
    p.curl += 0.1 * k;
    p.squash -= 0.04 * pulse(q, 0.2, 0.5) * k;
    hold(p, b, far(to || 1), 'heart', 'open', k, 0.7 * (to < 0 ? -1 : 1), 0.65);
  },
  beg: (p, b, q, _, to, k) => {
    p.curl += 0.2 * k;
    p.bend += 0.1 * to * k;
    both(p, b, 'clasped', 'fist', k, 0.25, 0.6, 0, 0.09 * Math.sin(q * 9));
  },
  wave: (p, b, q, _, to, k) => {
    hold(p, b, near(to || 1), 'high', 'open', k, 0.38 * Math.sin(q * 10), 0.25);
    p.rz += 0.03 * Math.sin(q * 5) * k;
  },
  slam: (p, b, q, _, to, k) => {
    const side = near(to || 1), lift = ramp(q, 0, 0.3) * (1 - ramp(q, SLAM_HIT - 0.07, 0.07)), down = ramp(q, SLAM_HIT - 0.07, 0.07);
    const hit = pulse(q, SLAM_HIT, 0.4);
    hold(p, b, side, 'front', 'fist', k, 0.3, 0.5, 0, b.reach * (1.15 * lift - 0.55 * down));
    p.hands[side].scale += (0.25 * lift + 0.45 * down) * k; // it comes down in front of us
    p.y += 0.16 * hit * k;
    p.squash += (0.16 * hit - 0.12 * lift) * k;
    p.curl += (0.35 * down - 0.3 * lift) * k;
    p.bend += 0.1 * (to || 1) * (down - lift) * k;
  },
  swoon: (p, b, q, long, to, k) => {
    const lean = ramp(q, 0.1, Math.min(1, long * 0.5));
    p.bend -= 0.34 * (to || 1) * lean * k;
    p.curl -= 0.16 * lean * k;
    p.mask.open *= 1 - 0.65 * lean * k;
    hold(p, b, near(to || 1), 'brow', 'flat', k, 0.8 * (to < 0 ? -1 : 1), 0.6);
    hold(p, b, far(to || 1), 'out', 'hang', k * 0.8, 0, 0.1, 0, -0.2);
  },
  whisper: (p, b, _q, _, to, k) => {
    p.bend += 0.22 * (to || 1) * k;
    p.curl += 0.14 * k;
    hold(p, b, near(to || 1), 'mouth', 'flat', k, 0.5 * (to < 0 ? 1 : -1), 0.55, 0.18 * (to || 1) * b.face.r, 0.1 * b.face.r);
  },
  think: (p, b, q, _, to, k) => {
    p.rz += 0.04 * k;
    p.mask.lookY -= 0.35 * k;
    // the finger taps against the chin, slanted: straight up it would be a rude sign
    hold(p, b, near(to || 1), 'chin', 'point', k, (0.5 + 0.16 * Math.sin(q * 6)) * (to < 0 ? 1 : -1), 0.7, 0.36 * b.face.r * (to < 0 ? -1 : 1));
    hold(p, b, far(to || 1), 'crossed', 'fist', k, 0.8, 0.5);
  },
  reach: (p, b, q, _, to, k) => {
    p.bend += 0.2 * to * k;
    p.curl += to ? 0 : 0.2 * k;
    hold(p, b, near(to || 1), 'out', 'open', k, 0, 0.1, to * 0.12 * b.reach, 0.08 * Math.sin(q * 5));
    hold(p, b, far(to || 1), 'heart', 'open', k, 0.6 * (to < 0 ? -1 : 1), 0.6);
  },
  hide: (p, b, q, _, _to, k) => {
    const peep = ramp(q, 1.0, 0.2) * (1 - ramp(q, 2.1, 0.2));
    p.curl += 0.22 * k;
    p.squash += 0.08 * k;
    hold(p, b, 0, 'eyes', 'open', k, 0.15, 0.6);
    hold(p, b, 1, 'eyes', 'open', k, -0.15, 0.6, 0.28 * b.face.r * peep, -0.75 * b.face.r * peep);
  },
  show: (p, b, _q, _, to, k) => {
    p.bend -= 0.07 * (to || 1) * k;
    hold(p, b, near(to || 1), 'out', 'up', k, 0.15 * (to < 0 ? -1 : 1), 0.2, 0, 0.04);
  },
  fists: (p, b, q, _, _to, k) => {
    p.y += 0.05 * Math.abs(Math.sin(q * 11)) * k;
    hold(p, b, 0, 'wide', 'fist', k, 0.1, 0.5, 0, 0.16 * Math.sin(q * 22));
    hold(p, b, 1, 'wide', 'fist', k, -0.1, 0.5, 0, 0.16 * Math.sin(q * 22 + 2));
  },
  stop: (p, b, q, _, to, k) => {
    const snap = ramp(q, 0, 0.16), side = near(to || 1);
    p.bend -= 0.12 * to * k;
    p.curl -= 0.1 * k;
    hold(p, b, side, to ? 'out' : 'front', 'flat', k * snap, to ? 1.35 * to : 0, 0.15, to * -0.15 * b.reach, 0.25 * b.reach);
    p.hands[side].scale += 0.45 * k * snap; // it comes towards us
  },
  yawn: (p, b, q, _, _to, k) => {
    // breathe in, and in, and in; then everything falls down, and nobody is at home for a moment
    const wide = ramp(q, 0.05, 0.6) * (1 - ramp(q, 1.45, 0.3)), gone = ramp(q, 1.45, 0.3) * (1 - ramp(q, 2.7, 0.5));
    const quiver = 0.02 * Math.sin(q * 46) * ramp(q, 0.6, 0.2) * wide, { mask } = p;
    p.squash += (-0.2 * wide + 0.13 * pulse(q, 1.5, 0.5) + 0.05 * gone) * k;
    p.curl += (-0.62 * wide + 0.22 * gone) * k;
    p.puff += 0.9 * wide * k;
    p.rz += (0.05 * Math.sin(q * 3.2) * wide + quiver) * k;
    p.bend += 0.1 * Math.sin(q * 2.2) * gone * k;
    mask.yawn = Math.max(mask.yawn, wide * k);
    mask.nod -= 0.7 * wide * k;
    mask.browY += 1 * wide * k;
    mask.brow -= 0.5 * wide * k;
    mask.tear = Math.max(mask.tear, 0.28 * gone * k);
    // two slow blinks into nowhere
    mask.open = mix(mask.open, 0.62 * (1 - pulse(q, 1.95, 0.3)) * (1 - pulse(q, 2.4, 0.26)), gone * k);
    mask.lookX = mix(mask.lookX, 0, gone * k);
    mask.lookY = mix(mask.lookY, 0.1, gone * k);
    mask.mouth *= 1 - gone * k;
    both(p, b, 'high', 'fist', wide * k, 0.25, 0.42, 0.34 * b.reach, (0.2 + quiver * 3) * b.reach);
    both(p, b, 'side', 'hang', gone * k, 0, 0.05, -0.05 * b.reach, -0.12 * b.reach);
  },
};
/** Some movements take their time, however short the line is. */
const LASTS: Partial<Record<Gesture, number>> = { yawn: YAWN_SECONDS };

/** Lays a gesture over the pose. It comes quickly and goes when the line is over. */
export function gesticulate(g: Gesture, p: Pose, b: Build, q: number, long: number, to: number): void {
  const k = clamp(ramp(q, -0.12, 0.26) * (1 - ramp(q, Math.max(LASTS[g] ?? 0.9, long + 0.1), 0.35)));
  if (k > 0.001) MOVES[g](p, b, q, long, to, k);
}
