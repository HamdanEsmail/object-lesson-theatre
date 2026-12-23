/** The moments at which one scene showed a new picture, in milliseconds. */
export interface Take { name: string; at: number[] }

export interface Pace {
  name: string;
  /** Pictures a second: over everything, and in the second with the fewest. */
  middle: number;
  slowest: number;
  /** The longest time without a new picture, in milliseconds. */
  gap: number;
}

/** Pictures that follow faster than this come from a screen with 120 a second; the theatre draws only every other one. */
const FASTEST = 10;

export function paceOf(takes: readonly Take[], name: string): Pace {
  let pictures = 0, time = 0, slowest = Infinity, gap = 0;
  for (const { at } of takes) {
    const seen: number[] = [];
    for (const t of at) if (!seen.length || t - seen.at(-1)! >= FASTEST) seen.push(t);
    if (seen.length < 2) continue;
    pictures += seen.length - 1;
    time += seen.at(-1)! - seen[0]!;
    for (let i = 1; i < seen.length; i++) gap = Math.max(gap, seen[i]! - seen[i - 1]!);
    // Every second of the scene, beginning with each of its pictures.
    for (let from = 0, to = 0; to < seen.length; to++) {
      if (seen[to]! - seen[from]! < 1000) continue;
      while (seen[to]! - seen[from + 1]! >= 1000) from++;
      slowest = Math.min(slowest, ((to - from) * 1000) / (seen[to]! - seen[from]!));
    }
  }
  const middle = time ? (pictures * 1000) / time : 0;
  return { name, middle, slowest: Math.min(slowest, middle), gap };
}
