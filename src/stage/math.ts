/** Small helpers for motion. Everything on stage is a function of time, so nothing here keeps a state. */

export const TAU = Math.PI * 2;
export const clamp = (v: number, a = 0, b = 1): number => (v < a ? a : v > b ? b : v);
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** Always the same "random" number between 0 and 1 for the same seed. */
export const hash = (n: number): number => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
/** A seed from a word, for example the id of a role. */
export const seedOf = (word: string): number => {
  let h = 7;
  for (let i = 0; i < word.length; i++) h = (h * 31 + word.charCodeAt(i)) % 9973;
  return h;
};

export type Ease = (p: number) => number;
const overshoot = (c: number): Ease => (p) => 1 + (c + 1) * (p - 1) ** 3 + c * (p - 1) ** 2;
export const ease = {
  line: (p: number) => p,
  soft: (p: number) => 0.5 - 0.5 * Math.cos(Math.PI * p),
  both: (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2),
  out: (p: number) => 1 - (1 - p) ** 3,
  in: (p: number) => p ** 3,
  back: overshoot(1.7),
  pop: overshoot(2.9),
  bounce: (p: number) => {
    const n = 7.5625, d = 2.75;
    if (p < 1 / d) return n * p * p;
    if (p < 2 / d) return n * (p - 1.5 / d) ** 2 + 0.75;
    if (p < 2.5 / d) return n * (p - 2.25 / d) ** 2 + 0.9375;
    return n * (p - 2.625 / d) ** 2 + 0.984375;
  },
} satisfies Record<string, Ease>;

/** 0 before `from`, 1 after `from + long`. */
export const ramp = (t: number, from: number, long = 0.4, e: Ease = ease.both): number =>
  e(clamp((t - from) / Math.max(1e-4, long)));

/** Rises from 0 to 1 and falls back within `long` seconds. */
export const pulse = (t: number, from: number, long: number): number =>
  t <= from || t >= from + long ? 0 : Math.sin(((t - from) / long) * Math.PI);

/** Values at given times, eased in between: keys(t, [0, 1], [2, 5]). */
export const keys = (t: number, ...marks: [time: number, value: number, e?: Ease][]): number => {
  const first = marks[0]!;
  if (t <= first[0]) return first[1];
  for (let i = 1; i < marks.length; i++) {
    const b = marks[i]!;
    if (t >= b[0]) continue;
    const a = marks[i - 1]!;
    return mix(a[1], b[1], (b[2] ?? ease.both)((t - a[0]) / (b[0] - a[0])));
  }
  return marks.at(-1)![1];
};
