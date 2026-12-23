import type { SoundDesk } from '../stage/api';
import { devSwitch } from './route';

export interface Desk extends SoundDesk {
  /** Has to be called inside of a tap, or phones stay silent. */
  unlock(): Promise<void>;
  volume(v: number): void;
  state(): 'locked' | 'on' | 'broken';
}

/** A desk that only knows what time it is. At a `rate` of 8 the evening is over eight times sooner. */
function silentDesk(rate = 1): Desk {
  let state: 'locked' | 'on' = 'locked';
  return {
    now: () => (performance.now() / 1000) * rate,
    voice: () => Promise.reject(new Error('This desk has no voices.')),
    noise() {},
    tune() {},
    hush() {},
    unlock: async () => void (state = 'on'),
    volume() {},
    state: () => state,
  };
}

// The real desk (src/sound) goes here: `const createDesk = () => …`. One line.
const createDesk = (): Desk => silentDesk();

const rate = Number(devSwitch('rate')) || 1;
/** One for the whole visit: a phone allows sound once, with the first tap. */
export const desk: Desk = rate === 1 ? createDesk() : silentDesk(rate);
