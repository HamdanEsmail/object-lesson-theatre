import { type Ease, ease, mix } from '../math';

/**
 * One number of a paper model over time. The moves of the scene are known before it begins, so a rig writes down where each
 * number goes and when, and reads it for any second afterwards. What a move has changed stays until another move changes it.
 */
export class Track {
  private readonly keys: { a: number; b: number; from: number; to: number; e: Ease }[] = [];
  constructor(private readonly rest: number) {}

  /** Goes to `value` between the seconds a and b. Moves have to be written down in their order. */
  to(a: number, b: number, value: number, e: Ease = ease.both): this {
    this.keys.push({ a, b: Math.max(b, a + 1e-3), from: this.at(a), to: value, e });
    return this;
  }
  /** Out and back again, for example a hop. */
  there(a: number, b: number, value: number, e: Ease = ease.soft): this {
    const before = this.at(a), middle = a + (b - a) * 0.45;
    return this.to(a, middle, value, e).to(middle, b, before, e);
  }
  at(u: number): number {
    let v = this.rest;
    for (const k of this.keys) {
      if (u < k.a) break;
      v = u >= k.b ? k.to : mix(k.from, k.to, k.e((u - k.a) / (k.b - k.a)));
    }
    return v;
  }
  /** Where it will be in the end. */
  get end(): number {
    return this.keys.at(-1)?.to ?? this.rest;
  }
}

/** Trembles between a and b, strongest in the middle: -1 to 1. */
export const tremble = (u: number, a: number, b: number, speed = 38): number =>
  u <= a || u >= b ? 0 : Math.sin((u - a) * speed) * Math.sin(((u - a) / (b - a)) * Math.PI);

/** Leans back, shoots over the goal, settles: how something with weight moves. */
export const heavy: Ease = (p) => {
  const c = 1.45;
  return p < 0.5 ? ((2 * p) ** 2 * ((c + 1) * 2 * p - c)) / 2 : ((2 * p - 2) ** 2 * ((c + 1) * (2 * p - 2) + c) + 2) / 2;
};
/** Falls into place and springs a little. */
export const springy: Ease = (p) => 1 - Math.exp(-6.2 * p) * Math.cos(11 * p) * (1 - p);
