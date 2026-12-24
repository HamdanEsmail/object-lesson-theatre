/** The demo film: what is seen from which second of which film, and what is drawn for it. `node tools/demo.mjs` makes it. */
import type { Noise, Tune } from '../../src/sound/names';

export const RATE = 24, WIDE = 1920, HIGH = 1080;

/** A piece of a real recorded film, with its own voices and noises. `ask` is the question, on a slip of paper; a `long` one stands in one line above the heads. */
export interface Piece { show: string; scene: string; from: number; to: number; ask?: string; long?: true }
/** Drawn for this film, over the still beginning of the first one or over the velvet of the house. */
export interface Drawn { card: 'photo' | 'ask' | 'cut' | 'wait' | 'vote' | 'learn' | 'answer' | 'any' | 'work' | 'last'; long: number; noises?: readonly (readonly [Noise, number])[] }
export type Shot = Piece | Drawn;

const FALL = 'the-fall-guy';
export const SHOTS: readonly Shot[] = [
  { card: 'photo', long: 2.2, noises: [['flashbulb', 0.05]] },
  { card: 'ask', long: 3.6, noises: [['pop', 0.1]] },
  { card: 'cut', long: 3.6, noises: [['pop', 0.3], ['pop', 0.6], ['pop', 0.9], ['pop', 1.2], ['pop', 1.5], ['pop', 1.8]] },
  { card: 'wait', long: 6, noises: [['whoosh', 0], ['pop', 0.6], ['pop', 1.2], ['pop', 1.8], ['pop', 2.4]] },
  { show: FALL, scene: 'wake', from: 0.4, to: 8.25 },
  { show: FALL, scene: 'title', from: 0.1, to: 4.9 },
  { show: FALL, scene: 'quarrel', from: 0.25, to: 5.2 },
  { card: 'vote', long: 5.6, noises: [['drumroll', 0.1], ['click', 1.7], ['pop', 1.95], ['click', 3.1], ['pop', 3.35]] },
  { show: FALL, scene: 'proof', from: 5.6, to: 11.6 },
  { show: FALL, scene: 'inside', from: 0.95, to: 16.9 },
  { card: 'learn', long: 2.8, noises: [['tada', 0.1]] },
  { card: 'answer', long: 5.4, noises: [['fold', 0]] },
  { card: 'any', long: 1.7, noises: [['tada', 0]] },
  { show: 'the-way-you-look-tonight', scene: 'inside', from: 8.6, to: 14.75, ask: 'Why does the moon change its shape?' },
  { show: 'is-this-seat-taken', scene: 'inside', from: 12.9, to: 18.3, ask: 'Why does coffee keep people awake?' },
  { show: 'made-from-scratch', scene: 'run', from: 0.3, to: 4.3, ask: 'Why do onions make us cry but not carrots?' },
  { show: 'the-songs-that-stay', scene: 'meet', from: 5.1, to: 10.9, ask: 'Why does Grandpa forget my name but still know all his old songs?', long: true },
  { card: 'work', long: 9.2 },
  { show: 'give-me-a-break', scene: 'proof', from: 4.4, to: 9.55, ask: 'Why does a glass break but a plastic cup doesn’t?' },
  { card: 'last', long: 6, noises: [['applause', 0.1], ['tada', 0.1]] },
];
export const longOf = (s: Shot): number => ('card' in s ? s.long : s.to - s.from);

/** The music below it, each tune until the next one. The second shot counts from 0. */
export const TUNES: readonly { shot: number; tune: Tune | null; gain?: number }[] = [
  { shot: 0, tune: 'morning' },
  { shot: 5, tune: 'noir-theme' },
  { shot: 6, tune: 'noir-tension' },
  { shot: 9, tune: 'inside' },
  { shot: 12, tune: 'soap-theme' },
  { shot: 16, tune: 'gentle' },
  { shot: 17, tune: 'noir-office' },
  { shot: 18, tune: 'noir-tension', gain: 0.7 },
  { shot: 19, tune: 'finale' },
];
