import * as THREE from 'three';
import { mix } from '../math';
import { roundish } from './cord';
import { Strip } from './cut';

export interface Shape { /** Length and height of one wave in world units. */ long: number; high: number; /** Second, for the way it runs. */ u: number; wide?: number; /** Dies away towards the end. */ damp?: number;
  /** Goes on where another wave ends: the angle at which that one arrived. */ phase?: number; /** Another one goes on from its end. */ goesOn?: boolean; /** Share of the height after so many units. */ height?(d: number): number }

/** One wave on its way along a straight line: a wavy strip of coloured paper that runs. */
export class Beam {
  readonly strip: Strip;
  readonly group: THREE.Group;
  constructor(tone: string, z: number, private readonly n = 110) {
    const light = new THREE.Color(tone).lerp(new THREE.Color('#ffffff'), 0.55), dark = new THREE.Color(tone).multiplyScalar(0.62);
    this.strip = new Strip(n, roundish(`#${dark.getHexString()}`, tone, `#${light.getHexString()}`), { rim: 0.035, thick: 0.02 });
    this.strip.material.surface.glow.value = 0.3;
    this.group = this.strip.group;
    this.group.position.z = z;
  }
  /** Lays the piece between `from` and `to` (0 to 1) of the line a → b. */
  lay(ax: number, ay: number, bx: number, by: number, from: number, to: number, s: Shape): void {
    const long = Math.hypot(bx - ax, by - ay);
    this.group.visible = to - from > 0.004 && long > 0.01 && (s.wide ?? 0.17) > 0.004;
    if (!this.group.visible) return;
    const dx = (bx - ax) / long, dy = (by - ay) / long, half = (s.wide ?? 0.17) / 2, turn = Math.PI * 2 / s.long;
    this.strip.lay((k, out) => {
      const d = mix(from, to, k) * long, fade = Math.exp(-(s.damp ?? 0) * (d / long)), ends = s.phase === undefined ? Math.min(1, d / 0.5) : 1, a = d * turn - s.u * 7 + (s.phase ?? 0), high = s.high * fade * ends * (s.height?.(d) ?? 1);
      const y = high * Math.sin(a), slope = high * turn * Math.cos(a), q = Math.hypot(1, slope), tip = Math.min(1, (Math.min(s.phase === undefined ? k : 1, s.goesOn ? 1 : 1 - k) * this.n) / 3);
      const nx = -slope / q, ny = 1 / q, w = half * (0.25 + 0.75 * tip) * (0.35 + 0.65 * fade);
      const px = ax + dx * d - dy * y, py = ay + dy * d + dx * y, ox = dx * nx - dy * ny, oy = dy * nx + dx * ny;
      out[0] = px + ox * w;
      out[1] = py + oy * w;
      out[2] = px - ox * w;
      out[3] = py - oy * w;
    });
  }
}
