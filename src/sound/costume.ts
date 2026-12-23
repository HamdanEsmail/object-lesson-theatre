import type { Mood, Voice } from '@shared/words';

/**
 * Voices of a library read well and act badly. A costume makes them larger than life: their melody swings wider, a spoon
 * gets a small head and a kettle a big one. The length stays the same, so nothing on stage has to move.
 *
 * The way is PSOLA: speech is cut into single beats of the vocal cords, and the beats are laid down again closer
 * together (higher) or further apart (lower). Whispers and hisses are left as they are.
 */
export interface Costume {
  /** Higher or lower, in semitones. */
  pitch: number;
  /** How far the melody swings around its middle: 1 as spoken, 1.5 half as far again. */
  swing: number;
  /** Size of the head: under 1 a small one with bright vowels, over 1 a big, dark one. */
  head: number;
}

export const COSTUMES: Record<Voice, Costume> = {
  velvet: { pitch: -0.5, swing: 1.25, head: 1.03 },
  noir: { pitch: -1, swing: 1.1, head: 1.04 },
  brass: { pitch: -1.5, swing: 1.45, head: 1.1 },
  reed: { pitch: 2, swing: 1.5, head: 0.92 },
  honey: { pitch: 0, swing: 1.5, head: 1 },
  romeo: { pitch: 1, swing: 1.55, head: 1 },
  rust: { pitch: 1, swing: 1.4, head: 0.97 },
  dove: { pitch: 1.5, swing: 1.45, head: 0.96 },
  silk: { pitch: -1.5, swing: 1.5, head: 1.04 },
  matron: { pitch: -0.5, swing: 1.5, head: 1.06 },
  crisp: { pitch: 0.5, swing: 1.3, head: 0.98 },
  granny: { pitch: 2, swing: 1.4, head: 0.95 },
  chirp: { pitch: 2.5, swing: 1.45, head: 0.9 },
  squeak: { pitch: 7, swing: 1.4, head: 0.76 },
  hush: { pitch: -1, swing: 1, head: 1.03 },
};

/** Feelings pull at the melody too: pitch in semitones, and swing. */
const FEELING: Partial<Record<Mood, readonly [number, number]>> = {
  happy: [0.5, 1.1], loving: [0, 1.15], crying: [1, 1.15], scared: [1.5, 1.1], shocked: [1.5, 1.2], angry: [0, 1.15], proud: [0, 1.1],
  sad: [-0.5, 0.95], tired: [-1, 0.85], grumpy: [-0.5, 1], stern: [-0.5, 0.95],
};

const LOWEST = 65, HIGHEST = 460; // Hz
const HOP = 0.01;
/** A melody that swings over so many semitones needs no help. */
const LIVELY = 15;
const NOISE_BEAT = 0.005;

export function dress(x: Float32Array, rate: number, costume: Costume, mood?: Mood): Float32Array<ArrayBuffer> {
  const [lift, wider] = (mood && FEELING[mood]) ?? [0, 1];
  const melody = track(x, rate), middle = median(melody.filter((f) => f > 0));
  if (!middle) return x.slice();
  const shift = 2 ** ((costume.pitch + lift) / 12);
  // Who reads flatly gets all of it, who sings already only a little.
  const flat = Math.min(1, Math.max(0.2, (LIVELY - span(melody)) / 6)), swing = 1 + (Math.min(1.7, costume.swing * wider) - 1) * flat;
  /** How much faster the cords should beat at this place. Never more than a fifth beyond the shift: that would be yodelling. */
  const faster = (f: number) => shift * Math.min(1.5, Math.max(0.67, (f / middle) ** (swing - 1)));

  const beats = cut(x, rate, melody), out = new Float32Array(x.length);
  let at = beats[0]?.at ?? x.length, n = 0;
  while (at < x.length) {
    while (n + 1 < beats.length && Math.abs(beats[n + 1]!.at - at) <= Math.abs(beats[n]!.at - at)) n++;
    const { at: from, long, voiced } = beats[n]!;
    const step = voiced ? long / faster(rate / long) : long;
    // One beat, faded in and out over a step on either side, so that neighbours add up to one.
    for (let i = Math.max(0, Math.ceil(at - step)); i <= Math.min(x.length - 1, at + step); i++) {
      const k = i - at;
      out[i]! += read(x, from + k / costume.head) * 0.5 * (1 + Math.cos((Math.PI * k) / step));
    }
    at += step;
  }
  return out;
}

/** The value between samples, along a smooth curve. */
function read(x: Float32Array, at: number): number {
  const i = Math.floor(at), t = at - i;
  const a = x[i - 1] ?? 0, b = x[i] ?? 0, c = x[i + 1] ?? 0, d = x[i + 2] ?? 0;
  return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
}

/** From the low notes to the high ones, in semitones. */
function span(melody: number[]): number {
  const f = melody.filter((v) => v > 0).sort((a, b) => a - b);
  return 12 * Math.log2(f[Math.floor(f.length * 0.9)]! / f[Math.floor(f.length * 0.1)]!);
}

const median = (list: number[]) => [...list].sort((a, b) => a - b)[list.length >> 1] ?? 0;

/** The pitch every 10 ms in Hz, 0 where there is none. */
export function track(x: Float32Array, rate: number): number[] {
  // A quarter of the samples is plenty for the vocal cords.
  const every = Math.max(1, Math.round(rate / 6000)), low = rate / every, y = new Float32Array(Math.floor(x.length / every));
  for (let i = 0; i < y.length; i++) {
    let sum = 0;
    for (let j = 0; j < every; j++) sum += x[i * every + j]!;
    y[i] = sum / every;
  }
  const window = Math.round(low * 0.032), least = Math.floor(low / HIGHEST), most = Math.ceil(low / LOWEST), hop = low * HOP;
  // Air on both sides, so that nobody has to look where the voice ends; and running sums of the power.
  const air = window + most + 2, z = new Float32Array(y.length + 2 * air), power = new Float64Array(z.length + 1);
  z.set(y, air);
  for (let i = 0; i < z.length; i++) power[i + 1] = power[i]! + z[i]! * z[i]!;
  const within = (from: number) => power[from + window]! - power[from]!;
  const places = Array.from({ length: Math.ceil(y.length / hop) }, (_, i) => air + Math.round(i * hop) - (window >> 1));
  const loudest = Math.max(1e-9, ...places.map(within));
  const alike = new Float32Array(most + 2);
  const raw = places.map((middle) => {
    if (within(middle) < loudest * 0.0008) return 0;
    const a = middle - (most >> 1), one = within(a);
    let best = 0;
    for (let lag = least - 1; lag <= most + 1; lag++) {
      let both = 0;
      for (let j = a; j < a + window; j++) both += z[j]! * z[j + lag]!;
      alike[lag] = both / Math.sqrt(one * within(a + lag) + 1e-12);
      if (lag >= least && lag <= most) best = Math.max(best, alike[lag]!);
    }
    if (best < 0.55) return 0;
    for (let lag = least; lag <= most; lag++) {
      const [p, q, r] = [alike[lag - 1]!, alike[lag]!, alike[lag + 1]!];
      if (q > best * 0.88 && q >= p && q >= r) return low / (lag + (0.5 * (p - r)) / (p - 2 * q + r - 1e-9));
    }
    return 0;
  });
  // Single leaps by an octave are mistakes of the listener, not of the speaker.
  return raw.map((f, i) => (f ? median(raw.slice(Math.max(0, i - 2), i + 3).filter(Boolean)) : 0));
}

interface Beat {
  at: number;
  long: number;
  voiced: boolean;
}

/** Cuts the voice into its beats, each at the highest crest of its wave. */
function cut(x: Float32Array, rate: number, melody: number[]): Beat[] {
  const crest = x.reduce((m, v) => (Math.abs(v) > Math.abs(m) ? v : m), 0) < 0 ? -1 : 1;
  const top = (a: number, b: number) => {
    let best = Math.round(a);
    for (let i = best; i <= b && i < x.length; i++) if (x[i]! * crest > (x[best] ?? 0) * crest) best = i;
    return best;
  };
  const beats: Beat[] = [];
  let at = 0, before = false;
  while (at < x.length) {
    const f = melody[Math.round(at / rate / HOP)] ?? 0;
    if (!f) {
      beats.push({ at, long: rate * NOISE_BEAT, voiced: false });
      at += rate * NOISE_BEAT;
      before = false;
      continue;
    }
    const long = rate / f;
    const next = before ? top(at - long * 0.18, at + long * 0.18) : top(at, at + long);
    beats.push({ at: next, long, voiced: true });
    at = next + long;
    before = true;
  }
  return beats;
}
