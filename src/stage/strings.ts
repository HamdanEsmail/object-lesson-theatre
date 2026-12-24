import * as THREE from 'three';
import { PAINTS } from './effects';
import { hash, mix } from './math';
import type { Colour } from '@shared/words';
import { Strip } from './rigs/cut';
import { fibre } from './rigs/fibre';

const N = 7, PIECES = 24;
/** Where strings hold on to somebody: the inner side of a body, from its lowest to its highest point. */
export interface Hold { x: number; low: number; high: number }

/** Long strings between two who stick together and draw apart: melted cheese, honey, glue, chewing gum. */
export class Strings {
  readonly group = new THREE.Group();
  private readonly strips: Strip[];
  constructor(colour: Colour = 'yellow') {
    const picture = fibre(colour === 'yellow' ? '#ffc94d' : PAINTS[colour]);
    this.strips = Array.from({ length: N }, (_, i) => {
      const strip = new Strip(PIECES, picture, { rim: 0 });
      strip.group.position.z = 0.02 * ((i * 3) % N);
      this.group.add(strip.group);
      return strip;
    });
  }
  /** `far`: how far they have drawn apart, 0 to 1. The longer the strings, the thinner their middle and the deeper they hang. */
  draw(a: Hold, b: Hold, far: number, u: number): void {
    const long = Math.abs(b.x - a.x);
    this.strips.forEach((strip, i) => {
      const from = mix(a.low, a.high, (i + 0.5) / N), to = mix(b.low, b.high, (((i * 2) % N) * 0.35 + i * 0.65 + 0.5) / N);
      const sag = (0.1 + 0.4 * hash(i + 3)) * Math.min(1.4, long * 0.4) * far, thick = 0.21 * (0.7 + 0.6 * hash(i));
      const sway = 0.025 * Math.sin(u * 2.4 + i * 1.7) * far;
      strip.lay((k, out) => {
        const x = mix(a.x, b.x, k), y = mix(from, to, k) - (sag + sway) * 4 * k * (1 - k);
        const middle = 1 - (2 * k - 1) ** 2, half = thick * mix(1, mix(0.62, 0.2, Math.min(1, long / 4)), middle) * 0.5;
        out[0] = out[2] = x;
        out[1] = y + half;
        out[3] = y - half;
      });
    });
  }
}
