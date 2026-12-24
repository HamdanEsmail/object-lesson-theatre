import type { TimedMove } from '../api';
import { hash } from '../math';

/** What one piece of the stuff looks like at a moment. */
export interface Drop {
  /** Place along the channel, 0 to 1 is what one sees of it. */
  k: number;
  /** Seconds since it fell through the hole; under 0 it is still in the channel. */
  out: number;
  /** Seconds since it took something along; under 0 it carries nothing. */
  load: number;
}
export interface Channel {
  length: number;
  /** Length of the channel and size of a piece in world units. */
  long: number;
  size: number;
  n: number;
  lanes: number;
  speed(t: number): number;
  /** How much of the usual width there is: where it is tight, everything has to hurry. */
  width(k: number, t: number): number;
  /** Closed places: nothing gets past them, in all lanes or only in some. */
  walls: { k: number; shut(t: number, lane: number): boolean }[];
  hole: { k: number; open(t: number): boolean };
  drained(t: number): boolean;
  loads: TimedMove[];
  unloads: TimedMove[];
}

const RATE = 30, FIELDS = 3;

/**
 * The traffic in the channel. Every piece follows the one in front of it in its lane, so a plug makes a real jam. It is
 * worked out once from beginning to end; after that any second can be read, in any order.
 */
export class Stream {
  private readonly frames: Float32Array;
  private readonly steps: number;
  /** When and in which lane carried things were dropped at the end. */
  readonly dropped: { t: number; lane: number }[] = [];
  private readonly drop: Drop = { k: 0, out: -1, load: -1 };

  constructor(private readonly c: Channel) {
    const { n, lanes, long, size } = c, gap = size / long, dt = 1 / RATE, over = 0.06;
    this.steps = Math.ceil(c.length * RATE) + 2;
    this.frames = new Float32Array(this.steps * n * FIELDS);
    const k = new Float32Array(n), out = new Float32Array(n).fill(-1), load = new Float32Array(n).fill(-1);
    const rows = Array.from({ length: lanes }, (_, lane) => Array.from({ length: Math.ceil((n - lane) / lanes) }, (_, j) => lane + j * lanes));
    for (const row of rows) row.forEach((i, j) => (k[i] = 1 + over - ((1 + 2 * over) * (j + 0.3 + 0.4 * hash(i))) / row.length));
    for (let s = 0; s < this.steps; s++) {
      const t = s * dt, speed = c.speed(t), way = speed < 0 ? -1 : 1, empty = c.drained(t), loading = c.loads.findLast((m) => t >= m.a), unloading = c.unloads.findLast((m) => t >= m.a);
      for (const [lane, row] of rows.entries()) {
        // whoever is furthest along goes first
        row.sort((a, b) => (k[b]! - k[a]!) * way);
        let front = Infinity;
        for (const i of row) {
          if (out[i]! >= 0) {
            out[i] = out[i]! + dt;
            if (out[i]! > 1.5) [out[i], k[i], load[i]] = [-1, way > 0 ? 2 : -1, -1];
            continue;
          }
          const before = k[i]! * way;
          let next = before + (Math.abs(speed) / long) * dt * Math.min(2.4, 1 / Math.max(0.2, c.width(k[i]!, t)));
          for (const w of c.walls) if (w.shut(t, lane) && before <= w.k * way - gap * 0.55) next = Math.min(next, w.k * way - gap * 0.62);
          next = Math.max(before, Math.min(next, front - gap * (0.98 + 0.12 * hash(i))));
          front = next;
          k[i] = next * way;
          if (c.hole.open(t) && (i * 7) % 10 < 6 && Math.abs(k[i]! - c.hole.k) < 0.012 + Math.abs(speed) * dt / long) out[i] = 0;
        }
        // the first ones come in again at the other end, if there is room and if anything is left
        const end = way > 0 ? 1 + over : -over, start = way > 0 ? -over : 1 + over;
        let last = start * way;
        for (const i of row) if (out[i]! < 0) last = Math.min(last, k[i]! * way);
        for (const i of row) {
          if (empty || out[i]! >= 0 || k[i]! * way < end * way) continue;
          last = Math.min(start * way, last - gap * (1.15 + 0.9 * hash(i + s)));
          k[i] = last * way;
          load[i] = -1;
        }
        for (const i of row) {
          const loaded = loading && !(unloading && unloading.a > loading.a) && t > loading.a + (loading.b - loading.a) * 0.75 * Math.max(0, k[i]!);
          if (loaded && load[i]! < 0) load[i] = 0;
          else if (load[i]! >= 0) load[i] = load[i]! + dt;
          if (unloading && !loaded && load[i]! >= 0 && k[i]! > 0.76 && out[i]! < 0) {
            load[i] = -1;
            this.dropped.push({ t, lane });
          }
        }
      }
      for (let i = 0; i < n; i++) {
        const v = (s * n + i) * FIELDS;
        this.frames[v] = k[i]!;
        this.frames[v + 1] = out[i]!;
        this.frames[v + 2] = load[i]!;
      }
    }
  }
  /** The same object is used again and again. */
  at(i: number, t: number): Drop {
    const s = Math.min(this.steps - 2, Math.max(0, Math.floor(t * RATE))), q = Math.min(1, Math.max(0, t * RATE - s)), a = (s * this.c.n + i) * FIELDS, b = a + this.c.n * FIELDS, f = this.frames, d = this.drop;
    // somebody who starts again at the other end does not fly through the picture
    d.k = Math.abs(f[b]! - f[a]!) > 0.3 ? f[a]! : f[a]! + (f[b]! - f[a]!) * q;
    d.out = f[a + 1]!;
    if (d.out >= 0) d.out += q / RATE;
    d.load = f[a + 2]!;
    if (d.load >= 0) d.load += q / RATE;
    return d;
  }
}
