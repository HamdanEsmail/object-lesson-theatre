import { media } from '../media';
import { EDITION } from './catalogue';

/** Turns mp3 into samples without waking the speakers. At the sample rate of the file: half the memory, half the work. */
export async function decode(bytes: ArrayBuffer, rate: number): Promise<AudioBuffer> {
  const at = (r: number) => new OfflineAudioContext(1, 1, r).decodeAudioData(bytes.slice(0));
  try {
    return await at(rate);
  } catch {
    return at(48_000); // old Safari knows only the rates of its speakers
  }
}

/** Fetches with a second try. Gives up when `signal` says so. */
export async function fetched(url: string, signal?: AbortSignal): Promise<ArrayBuffer> {
  for (let turn = 1; ; turn++) {
    try {
      const res = await fetch(url, signal ? { signal } : {});
      if (!res.ok) throw new Error(`${res.status} for a sound`);
      return await res.arrayBuffer();
    } catch (e) {
      if (turn === 2 || signal?.aborted) throw e;
      await new Promise((go) => setTimeout(go, 300));
    }
  }
}

const RATE = 32_000;
/** One of our own files. Loaded once, forgotten when it failed, so that the next one who asks tries again. */
export function library(base: string) {
  const shelf = new Map<string, Promise<AudioBuffer>>();
  const there = new Map<string, AudioBuffer>();
  return {
    get(name: string): Promise<AudioBuffer> {
      let found = shelf.get(name);
      if (!found) {
        found = fetched(`${media(`${base}${name}.mp3`)}?v=${EDITION}`).then((bytes) => decode(bytes, RATE));
        shelf.set(name, found);
        found.then((b) => there.set(name, b), () => shelf.delete(name));
      }
      return found;
    },
    now: (name: string): AudioBuffer | null => there.get(name) ?? null,
  };
}
export type Library = ReturnType<typeof library>;
