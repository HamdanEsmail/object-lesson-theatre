import type { SoundDesk } from '../api';

/** A sound desk without sound: it only knows what time it is. With a `rate` above 1 the evening is over sooner. */
export function silentDesk(log?: (what: string) => void, rate = 1): SoundDesk {
  return {
    now: () => (performance.now() / 1000) * rate,
    voice: () => Promise.reject(new Error('silent')),
    noise: (name) => log?.(name),
    tune: (name) => log?.(`music: ${name ?? 'none'}`),
    hush() {},
  };
}
