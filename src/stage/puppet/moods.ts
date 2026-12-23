import type { Mood } from '@shared/words';
import { mix, pulse } from '../math';

/** Everything a face can do. All numbers, so that one face can melt into another. */
export interface FaceState {
  /** Upper lids: 0 shut, 1 open, 1.25 torn open. Lower lids: 0 to 1. */
  open: number; low: number;
  /** Where the eyes look, -1 to 1; y is down. */
  lookX: number; lookY: number;
  pupil: number; wide: number; red: number; love: number;
  /** Brows: 1 angry, -1 worried; their height; how much one is higher than the other. */
  brow: number; browY: number; skew: number;
  /** Mouth: open, smile (-1 to 1), width, roundness, shift to the side, trembling, clenched teeth. */
  mouth: number; smile: number; width: number; round: number; side: number; wobble: number; grit: number;
  blush: number; tear: number; sweat: number; vein: number;
  /** The face turns to the side, nods, tilts. */
  turn: number; nod: number; tilt: number;
  /** An enormous yawn: the mouth takes half of the face, the eyes are squeezed shut. */
  yawn: number;
}

const REST: FaceState = {
  open: 1, low: 0, lookX: 0, lookY: 0, pupil: 1, wide: 0, red: 0, love: 0, brow: 0, browY: 0, skew: 0,
  mouth: 0, smile: 0, width: 1, round: 0, side: 0, wobble: 0, grit: 0, blush: 0, tear: 0, sweat: 0, vein: 0,
  turn: 0, nod: 0, tilt: 0, yawn: 0,
};

const FACES: Record<Mood, Partial<FaceState>> = {
  calm: { open: 0.92, smile: 0.3, browY: 0.1 },
  happy: { open: 0.98, low: 0.3, smile: 1, mouth: 0.4, blush: 0.6, brow: -0.2, browY: 0.7, width: 1.15 },
  proud: { open: 0.6, smile: 0.75, brow: 0.12, browY: 0.75, nod: -0.5, width: 1.1, blush: 0.2 },
  smug: { open: 0.46, low: 0.14, smile: 0.8, brow: 0.2, browY: 0.25, skew: 0.4, side: 0.5, width: 0.95 },
  sly: { open: 0.58, low: 0.16, smile: 0.75, brow: 0.35, skew: 1, side: 0.7, lookX: 0.75 },
  loving: { open: 0.86, love: 1, pupil: 1.25, brow: -0.75, browY: 0.55, blush: 1, smile: 0.9, mouth: 0.14 },
  sad: { open: 0.7, brow: -1, browY: 0.15, smile: -0.85, wobble: 0.6, lookY: 0.45, tear: 0.24, nod: 0.3 },
  crying: { open: 0.62, low: 0.12, brow: -1, browY: 0.35, tear: 1, mouth: 0.6, smile: -0.7, wobble: 1, red: 0.8, blush: 0.5 },
  hurt: { open: 0.6, brow: -0.85, browY: 0.1, smile: -0.7, turn: 0.55, lookX: -0.5, lookY: 0.2, tear: 0.16, wobble: 0.3, width: 0.85 },
  scared: { open: 1.2, wide: 1, pupil: 0.5, brow: -1, browY: 0.7, smile: -0.8, mouth: 0.26, wobble: 1, sweat: 1 },
  shocked: { open: 1.25, wide: 1, pupil: 0.55, brow: -0.45, browY: 1.25, mouth: 0.95, round: 0.55, smile: -0.1 },
  angry: { open: 0.86, brow: 1.1, browY: -0.45, smile: -0.8, mouth: 0.34, grit: 0.7, vein: 1, red: 0.45, width: 1.2 },
  grumpy: { open: 0.5, brow: 0.7, browY: -0.3, smile: -1, nod: 0.2 },
  stern: { open: 0.74, low: 0.14, brow: 0.85, browY: -0.25, smile: -0.25, width: 0.8 },
  puzzled: { open: 1, brow: -0.25, skew: 1.1, browY: 0.35, smile: -0.35, side: 0.8, tilt: 0.8, lookX: 0.35, lookY: -0.55, width: 0.7 },
  tired: { open: 0.2, low: 0.12, brow: -0.35, browY: -0.1, smile: -0.25, lookY: 0.35, nod: 0.35, width: 0.85 },
};

const NAMES = Object.keys(REST) as (keyof FaceState)[];

/** The face of a mood. Pass a state to write into, so that nothing is allocated from picture to picture. */
export const moodFace = (mood: Mood, into: FaceState = { ...REST }): FaceState => Object.assign(into, REST, FACES[mood]);

export const mixFace = (a: FaceState, b: FaceState, k: number, into: FaceState): FaceState => {
  for (const name of NAMES) into[name] = mix(a[name], b[name], k);
  return into;
};

/** In a gentle film nobody shouts, and love is quiet: soft eyes and a small smile, no hearts, no red cheeks. */
export const tender = (face: FaceState): void => {
  const { love } = face;
  face.mouth *= 0.7;
  if (love <= 0) return;
  face.love = 0;
  face.blush *= 1 - love;
  face.open *= 1 - 0.36 * love;
  face.low += 0.16 * love;
  face.pupil += (1.1 - face.pupil) * love;
  face.brow *= 1 - 0.4 * love;
  face.browY *= 1 - 0.6 * love;
  face.smile *= 1 - 0.62 * love;
};

/** Eyelids fall now and then: 1 open, 0 shut. Everybody in their own rhythm. */
export const blink = (t: number, seed: number): number => {
  const every = 2.7 + ((seed * 0.37) % 1) * 1.8;
  return 1 - pulse((t + (seed % 9)) % every, 0, 0.15);
};
