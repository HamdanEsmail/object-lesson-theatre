import { createDesk, type Desk } from '../sound';
import { devSwitch } from './route';

/** A desk that only knows what time it is. At a `rate` of 8 the evening is over eight times sooner. */
function silentDesk(rate = 1): Desk {
  let state: 'locked' | 'on' = 'locked';
  return {
    now: () => (performance.now() / 1000) * rate,
    voice: () => Promise.reject(new Error('This desk has no voices.')),
    noise() {},
    tune() {},
    hush() {},
    expect() {},
    unlock: async () => void (state = 'on'),
    volume() {},
    state: () => state,
  };
}

const rate = Number(devSwitch('rate')) || 1;
/** One for the whole visit: a phone allows sound once, with the first tap. */
export const desk: Desk = rate === 1 ? createDesk() : silentDesk(rate);
