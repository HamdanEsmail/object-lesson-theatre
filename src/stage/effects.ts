import type { Colour, Effect } from '@shared/words';
import * as THREE from 'three';
import type { Bits } from './bits';
import { TAU, hash, mix } from './math';
import type { Surface } from './paper-material';

/**
 * What `fx` does to a body. `k` is how far it has come: 0 before, 1 when it is done, and it stays that way. The same code
 * serves actors and papers; both offer a `Shape`.
 */
export interface Shape {
  x: number; y: number; z: number; ry: number; rz: number;
  scale: number; squash: number; bend: number; curl: number; puff: number; ripple: number;
  /** World size, for the things that fly around it. */
  width: number; height: number;
  surface: Surface;
}

export const PAINTS: Record<Colour, string> = {
  red: '#e0263c', orange: '#f5862a', yellow: '#ffd23f', green: '#4caf50', blue: '#2a86dd', violet: '#8a4fd0', brown: '#8a5a34', grey: '#8f929c',
  white: '#ffffff', gold: '#f0b429',
};
const colour = new THREE.Color();
const paint = (v: THREE.Vector4, name: Colour, much: number) => {
  colour.set(PAINTS[name]);
  v.set(colour.r, colour.g, colour.b, much);
};

export function clean(s: Surface): void {
  s.tint.value.w = s.fill.value.w = 0;
  s.frost.value = s.wrinkle.value = s.crack.value = s.vanish.value = s.glow.value = s.half.value = 0;
}

/** Little, half, full. */
export const AMOUNT: Record<string, number> = { little: 0.4, half: 0.7, full: 1 };

export function affect(effect: Effect, s: Shape, k: number, u: number, bits: Bits, paintName: Colour | undefined, since: number): void {
  const { surface: f } = s;
  const around = (i: number, spread = 1) => s.x + (hash(i) - 0.5) * s.width * spread;
  switch (effect) {
    case 'grow': s.scale *= mix(1, 1.55, k); break;
    case 'shrink': s.scale *= mix(1, 0.45, k); break;
    case 'swell': s.puff += 3.2 * k; s.squash += 0.1 * k; s.scale *= mix(1, 1.12, k); break;
    case 'squash': s.squash += 0.5 * k; break;
    case 'stretch': s.squash -= 0.55 * k; break;
    case 'wrinkle': f.wrinkle.value = Math.max(f.wrinkle.value, k); s.squash += 0.1 * k; s.ripple += 0.6 * k; break;
    case 'smooth': f.wrinkle.value *= 1 - k; s.squash -= 0.03 * k; break;
    case 'limp': s.curl += 1.1 * k; s.bend += 0.5 * k; s.squash += 0.16 * k; break;
    case 'stiff': s.bend *= 1 - k; s.curl *= 1 - k; s.squash -= 0.16 * k; break;
    case 'tilt': s.rz -= 0.42 * k; break;
    case 'fill': paint(f.fill.value, paintName ?? 'blue', k * 0.94); break;
    case 'drain': f.fill.value.w *= 1 - k; f.tint.value.w = Math.max(f.tint.value.w, 0); break;
    case 'tint': paint(f.tint.value, paintName ?? 'red', 0.72 * k); break;
    case 'glow': f.glow.value = Math.max(f.glow.value, (0.65 + 0.12 * Math.sin(u * 5)) * k); if (paintName) paint(f.tint.value, paintName, 0.4 * k); break;
    case 'smoke':
      for (let i = 0; i < 9; i++) {
        const v = (u * 0.35 + i / 9) % 1;
        bits.add('puff', s.x + (hash(i) - 0.5) * s.width * 0.5 + Math.sin(v * 5 + i) * 0.25, s.y + s.height * 0.85 + v * 2, s.z + 0.1, (0.5 + v * 1.1) * k * Math.sin(Math.PI * v));
      }
      break;
    case 'freeze': f.frost.value = Math.max(f.frost.value, k); s.bend *= 1 - k; break;
    case 'melt':
      s.squash += 0.52 * k;
      s.curl += 0.2 * k;
      s.ripple += 0.5 * k;
      drips(s, k, u, bits, 5);
      break;
    case 'shiver': s.x += 0.035 * Math.sin(u * 41) * k; s.rz += 0.03 * Math.sin(u * 37) * k; break;
    case 'drip': drips(s, k, u, bits, 6); break;
    case 'crack': f.crack.value = Math.max(f.crack.value, k); break;
    case 'split': f.crack.value = Math.max(f.crack.value, k); f.vanish.value = Math.max(f.vanish.value, 0.15 * k); s.squash += 0.12 * k; break;
    case 'multiply': {
      // it swells, bursts, and is everywhere
      const gone = Math.max(0, since - 0.55);
      s.scale *= 1 + 0.3 * Math.min(1, since / 0.55) ** 2;
      f.vanish.value = Math.max(f.vanish.value, Math.min(1, gone * 12));
      if (!gone) break;
      for (let i = 0; i < 34; i++) {
        const angle = Math.PI * (0.08 + 0.84 * hash(i + 3)), v = 1 - Math.exp(-gone * (2 + hash(i) * 2.4));
        const far = 1.4 + 2.8 * hash(i + 7), fall = 1.9 * gone ** 2 * (0.4 + hash(i + 11));
        bits.add('drop', s.x + Math.cos(angle) * far * v * 1.4, Math.max(0.12, s.y + s.height * 0.5 + Math.sin(angle) * far * v - fall), s.z + 0.2 + hash(i + 5) * 0.8, 0.3 + 0.25 * hash(i + 13), (hash(i) - 0.5) * 0.8);
      }
      break;
    }
    case 'sink': s.y -= s.height * 0.75 * k; break;
    case 'float': s.y += (1.3 + 0.12 * Math.sin(u * 2)) * k; s.rz += 0.06 * Math.sin(u * 1.4) * k; break;
    case 'spin': s.ry += TAU * k; break;
    case 'sparkle':
      for (let i = 0; i < 10; i++) {
        const v = (u * 0.8 + hash(i)) % 1;
        bits.add('spark', around(i + 1, 1.1), s.y + hash(i + 20) * s.height, s.z + 0.3, 0.55 * k * Math.sin(Math.PI * v), v);
      }
      f.glow.value = Math.max(f.glow.value, 0.12 * k);
      break;
    case 'vanish': f.vanish.value = Math.max(f.vanish.value, k * 1.02); s.scale *= mix(1, 1.08, k); break;
  }
}

function drips(s: Shape, k: number, u: number, bits: Bits, n: number) {
  for (let i = 0; i < n; i++) {
    const v = (u * 0.75 + i / n + hash(i)) % 1;
    bits.add('drop', s.x + (hash(i + 2) - 0.5) * s.width * 0.8, s.y + s.height * 0.35 * (1 - v * v) + 0.1, s.z + 0.25, 0.3 * k * Math.min(1, (1 - v) * 5));
  }
}
