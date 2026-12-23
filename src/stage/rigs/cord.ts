import * as THREE from 'three';
import { painted } from '../canvas';
import { ease, mix } from '../math';
import { Strip } from './cut';

export type Spot = readonly [x: number, y: number];

/** A soft line through points, walked at an even pace. */
export class Path {
  private readonly at_: Float32Array;
  private readonly steps = 96;
  readonly long: number;
  constructor(points: readonly Spot[]) {
    const p = points.length > 1 ? points : [points[0]!, points[0]!], fine: Spot[] = [];
    for (let i = 0; i + 1 < p.length; i++) {
      const [a, b, c, d] = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!];
      for (let j = 0; j < 24; j++) {
        const t = j / 24, bow = (n: 0 | 1) => 0.5 * (2 * b[n] + (c[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * t * t + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * t ** 3);
        fine.push([bow(0), bow(1)]);
      }
    }
    fine.push(p.at(-1)!);
    const far = [0];
    for (let i = 1; i < fine.length; i++) far.push(far[i - 1]! + Math.hypot(fine[i]![0] - fine[i - 1]![0], fine[i]![1] - fine[i - 1]![1]));
    this.long = far.at(-1)!;
    this.at_ = new Float32Array((this.steps + 1) * 2);
    for (let i = 0, j = 0; i <= this.steps; i++) {
      const want = (i / this.steps) * this.long;
      while (j < fine.length - 2 && far[j + 1]! < want) j++;
      const k = (want - far[j]!) / Math.max(1e-6, far[j + 1]! - far[j]!);
      this.at_[i * 2] = mix(fine[j]![0], fine[j + 1]![0], Math.min(1, k));
      this.at_[i * 2 + 1] = mix(fine[j]![1], fine[j + 1]![1], Math.min(1, k));
    }
  }
  x(k: number): number { return this.read(k, 0); }
  y(k: number): number { return this.read(k, 1); }
  /** Direction as an angle. */
  turn(k: number): number {
    return Math.atan2(this.y(k + 0.01) - this.y(k - 0.01), this.x(k + 0.01) - this.x(k - 0.01));
  }
  private read(k: number, n: 0 | 1): number {
    const v = Math.min(1, Math.max(0, k)) * this.steps, i = Math.min(this.steps - 1, Math.floor(v));
    return mix(this.at_[i * 2 + n]!, this.at_[i * 2 + 2 + n]!, v - i);
  }
}

/** Round looking cardboard for tubes and cords: dark at the edges, light along the upper side. */
export const roundish = (dark: string, middle: string, light: string): HTMLCanvasElement => painted(64, 64, (g) => {
  const s = g.createLinearGradient(0, 0, 0, 64);
  s.addColorStop(0, dark);
  s.addColorStop(0.16, middle);
  s.addColorStop(0.34, light);
  s.addColorStop(0.52, middle);
  s.addColorStop(1, dark);
  g.fillStyle = s;
  g.fillRect(0, 0, 64, 64);
});

/** A cord or a tube along a path. Its width may change from place to place and from picture to picture. */
export class Cord {
  readonly strip: Strip;
  readonly group: THREE.Group;
  constructor(readonly path: Path, private readonly width: number, picture: HTMLCanvasElement, n = 48, rim = 0.035) {
    this.strip = new Strip(n, picture, { rim });
    this.group = this.strip.group;
    this.lay();
  }
  /** `wide` gives the share of the usual width at a place, `sway` moves the cord sideways. */
  lay(wide: (k: number) => number = one, sway: (k: number) => number = none): void {
    const { path } = this;
    this.strip.lay((k, out) => {
      const turn = path.turn(k), nx = -Math.sin(turn), ny = Math.cos(turn), half = (this.width / 2) * wide(k), aside = sway(k);
      const x = path.x(k) + nx * aside, y = path.y(k) + ny * aside;
      out[0] = x + nx * half;
      out[1] = y + ny * half;
      out[2] = x - nx * half;
      out[3] = y - ny * half;
    });
  }
}
const one = () => 1, none = () => 0;
/** Thinner towards the end. */
export const pointed = (k: number): number => 1 - 0.55 * ease.in(k);
