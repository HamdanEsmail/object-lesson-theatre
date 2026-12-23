import type { Mood } from '@shared/words';
import { ramp } from '../math';
import { type Build, type Pose, both, hold } from './pose';

/**
 * The body of a mood. It has to be read from the last row, where nobody sees a mouth: happy ones bounce, scared ones
 * make themselves small, proud ones grow. `since` is how long the mood has lasted, `k` how strongly it shows.
 */
type Posture = (p: Pose, b: Build, t: number, since: number, k: number) => void;

const POSTURES: Record<Mood, Posture> = {
  calm: (p, b, t, _, k) => {
    p.bend += 0.02 * Math.sin(t * 1.3) * k;
    both(p, b, 'side', 'hang', k, 0, 0.3, 0.02 * Math.sin(t * 1.3));
  },
  happy: (p, b, t, _, k) => {
    const beat = Math.abs(Math.sin(t * 5.2));
    p.y += beat * 0.16 * k;
    p.squash += (0.05 - beat * 0.12) * k;
    p.rz += 0.05 * Math.sin(t * 5.2) * k;
    both(p, b, 'wide', 'open', k, 0.1, 0.3, 0, 0.12 * Math.sin(t * 10.4));
  },
  proud: (p, b, t, _, k) => {
    p.squash -= 0.1 * k;
    p.curl -= 0.42 * k;
    p.puff += 0.35 * k;
    p.bend += 0.03 * Math.sin(t * 1.1) * k;
    both(p, b, 'hip', 'fist', k, 1.1, 0.95);
  },
  smug: (p, b, t, _, k) => {
    p.bend += (0.13 + 0.03 * Math.sin(t * 1.4)) * k;
    p.curl -= 0.2 * k;
    hold(p, b, 0, 'hip', 'fist', k, 1.1, 0.95);
    hold(p, b, 1, 'half', 'up', k, -0.4 + 0.1 * Math.sin(t * 2), 0.3);
  },
  sly: (p, b, t, _, k) => {
    p.bend -= 0.16 * k;
    p.curl += 0.22 * k;
    p.rz += 0.04 * k;
    const rub = 0.07 * Math.sin(t * 8);
    hold(p, b, 0, 'clasped', 'claw', k, 0.5, 0.5, 0, rub);
    hold(p, b, 1, 'clasped', 'claw', k, -0.5, 0.5, 0.06, -rub);
  },
  loving: (p, b, t, _, k) => {
    p.bend += 0.14 * Math.sin(t * 1.9) * k;
    p.squash -= 0.05 * k;
    p.curl += 0.12 * k;
    p.swing += 0.4 * Math.sin(t * 1.9) * k;
    both(p, b, 'clasped', 'fist', k, 0.3, 0.7);
  },
  sad: (p, b, t, _, k) => {
    p.curl += 0.55 * k;
    p.squash += 0.09 * k;
    p.bend += (0.1 + 0.02 * Math.sin(t)) * k;
    both(p, b, 'side', 'hang', k, 0, 0.1, -0.12 * b.reach, -0.12 * b.reach);
  },
  crying: (p, b, t, _, k) => {
    p.curl += 0.36 * k;
    p.squash += (0.07 + 0.05 * Math.sin(t * 9)) * k;
    p.y += 0.03 * Math.max(0, Math.sin(t * 9)) * k;
    both(p, b, 'cheek', 'open', k, 0.35, 0.6, 0.04, 0.03 * Math.sin(t * 9));
  },
  hurt: (p, b, t, _, k) => {
    p.ry += 0.5 * k;
    p.bend += 0.16 * k;
    p.curl += 0.16 * k;
    p.squash += 0.03 * Math.sin(t * 2) * k;
    hold(p, b, 0, 'heart', 'open', k, 0.7, 0.6);
    hold(p, b, 1, 'side', 'fist', k, 0, 0.2);
  },
  scared: (p, b, t, _, k) => {
    p.squash += 0.15 * k;
    p.scale *= 1 - 0.07 * k;
    p.x += 0.022 * Math.sin(t * 38) * k;
    p.rz += 0.02 * Math.sin(t * 34) * k;
    p.curl -= 0.16 * k;
    both(p, b, 'mouth', 'claw', k, 0.3, 0.75, 0.05, -0.1 * b.face.r + 0.03 * Math.sin(t * 36));
  },
  shocked: (p, b, t, since, k) => {
    const jump = since < 0.42 ? Math.sin((since / 0.42) * Math.PI) : 0;
    p.y += 0.5 * jump * k;
    p.squash -= (0.13 + 0.12 * jump) * k;
    p.curl -= 0.32 * k;
    p.rz += 0.012 * Math.sin(t * 30) * (1 - ramp(since, 0.4, 0.8)) * k;
    p.stride = 1 + jump;
    both(p, b, 'wide', 'open', k, -0.15, 0.2);
  },
  angry: (p, b, t, _, k) => {
    p.puff += (1.15 + 0.15 * Math.sin(t * 7)) * k;
    p.squash += 0.05 * k;
    p.curl += 0.26 * k;
    p.scale *= 1 + 0.05 * k;
    p.rz += 0.012 * Math.sin(t * 33) * k;
    both(p, b, 'half', 'fist', k, 0.3, 0.7, 0, 0.05 * Math.sin(t * 7));
  },
  grumpy: (p, b, t, _, k) => {
    p.squash += (0.1 + 0.015 * Math.sin(t * 1.6)) * k;
    p.curl += 0.14 * k;
    p.bend -= 0.05 * k;
    both(p, b, 'crossed', 'fist', k, 1.2, 0.55);
  },
  stern: (p, b, _t, _, k) => {
    p.squash -= 0.05 * k;
    p.curl += 0.2 * k;
    hold(p, b, 0, 'hip', 'fist', k, 1.1, 0.95);
    hold(p, b, 1, 'side', 'fist', k, 0, 0.3);
  },
  puzzled: (p, b, t, _, k) => {
    p.bend += 0.2 * k;
    p.rz -= 0.07 * k;
    hold(p, b, 0, 'side', 'hang', k, 0, 0.3);
    hold(p, b, 1, 'head', 'point', k, 0.7 + 0.18 * Math.sin(t * 9), 0.8);
  },
  tired: (p, b, t, _, k) => {
    const nod = Math.max(0, Math.sin(t * 1.5)) ** 3;
    p.curl += (0.42 + 0.3 * nod) * k;
    p.squash += (0.12 + 0.05 * nod) * k;
    p.bend += 0.2 * k;
    both(p, b, 'side', 'hang', k, 0, 0.05, -0.1 * b.reach, -0.16 * b.reach);
  },
};

export const strike = (mood: Mood, p: Pose, b: Build, t: number, since: number, k = 1): void =>
  POSTURES[mood](p, b, t, since, k);
