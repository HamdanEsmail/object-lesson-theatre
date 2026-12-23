import type { Colour, Effect, Mood } from '@shared/words';
import * as THREE from 'three';
import type { Bits } from './bits';
import { TAU, clamp, ease, hash, mix, pulse, ramp } from './math';
import type { Surface } from './paper-material';

/**
 * What `fx` does to a body. `k` is how far it has come: 0 before, 1 when it is done, and it stays that way. The same code
 * serves actors and papers; both offer a `Shape`. Everything is exaggerated: it has to be read on a phone, without sound.
 */
export interface Shape {
  x: number; y: number; z: number; ry: number; rz: number;
  scale: number; squash: number; bend: number; curl: number; puff: number; ripple: number; sag: number; gap: number;
  /** World size, for the things that fly around it, and the colour of the body, for what drops from it. */
  width: number; height: number; colour: string;
  surface: Surface;
}
/** `since`: seconds since the effect began. */
export interface Moment { k: number; u: number; since: number; colour: Colour | undefined }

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
  s.frost.value = s.wrinkle.value = s.crack.value = s.vanish.value = s.glow.value = s.half.value = s.gap.value = 0;
}

/** Little, half, full. */
export const AMOUNT: Record<string, number> = { little: 0.4, half: 0.7, full: 1 };

/** How it feels: the face shows it while it happens. */
export const FEELING: Partial<Record<Effect, Mood>> = {
  grow: 'proud', shrink: 'scared', swell: 'shocked', squash: 'shocked', stretch: 'shocked', wrinkle: 'shocked', smooth: 'happy', limp: 'tired', stiff: 'shocked',
  tilt: 'puzzled', fill: 'shocked', drain: 'sad', glow: 'happy', smoke: 'angry', freeze: 'scared', melt: 'crying', shiver: 'scared', drip: 'sad', crack: 'shocked',
  split: 'shocked', multiply: 'shocked', sink: 'scared', float: 'happy', spin: 'puzzled', sparkle: 'happy', vanish: 'scared', tint: 'shocked',
};
/** When a body that becomes many bursts, in seconds after the beginning. */
export const BURST = 0.55;

/** In three jerks, each a little too far: funnier than one smooth line, and one sees that it goes on and on. */
const jerks = (k: number) => {
  const n = clamp(k) * 3, i = Math.min(2, Math.floor(n));
  return (i + ease.pop(clamp((n - i) * 1.6))) / 3;
};
const HOT = '#ffb43a', SMOKE = '#8d8593';

export function affect(effect: Effect, s: Shape, m: Moment, bits: Bits): void {
  const { surface: f } = s, { k, u, since } = m;
  const at = (i: number, spread = 1) => s.x + (hash(i) - 0.5) * s.width * spread, front = s.z + 0.35, top = s.y + s.height * s.scale;
  switch (effect) {
    case 'grow':
      s.scale *= mix(1, 1.7, jerks(k));
      s.squash -= 0.1 * Math.sin(k * TAU * 3) * (1 - k);
      dust(s, bits, since, 1.2);
      break;
    case 'shrink':
      s.scale *= mix(1, 0.36, jerks(k));
      s.squash += 0.12 * Math.sin(k * TAU * 3) * (1 - k);
      break;
    case 'swell': s.puff += 4.6 * jerks(k); s.squash += 0.12 * k; s.scale *= mix(1, 1.18, k); s.rz += 0.05 * Math.sin(u * 5) * k; break;
    case 'squash':
      s.squash += 0.62 * ease.bounce(k);
      ring(s, bits, since - 0.25);
      dust(s, bits, since - 0.2, 1.4);
      break;
    case 'stretch': s.squash -= 0.72 * jerks(k); s.bend += 0.1 * Math.sin(u * 3) * k; break;
    case 'wrinkle': f.wrinkle.value = Math.max(f.wrinkle.value, k); s.squash += 0.16 * k; s.ripple += 0.7 * k; s.sag = Math.max(s.sag, 0.14 * k); break;
    case 'smooth': f.wrinkle.value *= 1 - k; s.squash -= 0.05 * k; sparks(s, bits, u, pulse(k, 0.2, 0.9)); break;
    case 'limp': s.curl += 1.3 * k; s.bend += 0.75 * k; s.squash += 0.2 * k; break;
    case 'stiff': s.bend *= 1 - k; s.curl *= 1 - k; 
      // straight as a ruler, and it hums like one
      s.squash -= 0.3 * ease.pop(k);
      s.rz += 0.07 * Math.sin(u * 58) * Math.exp(-Math.max(0, since - 0.3) * 2.2) * k;
      if (f.tint.value.w < 0.01) paint(f.tint.value, 'grey', 0.4 * k);
      for (const side of [-1, 1]) for (let i = 0; i < 2; i++) bits.add('dash', s.x + side * s.width * (0.62 + 0.14 * i), s.y + s.height * 0.62, s.z, 0.1 * k * Math.exp(-Math.max(0, since - 0.3) * 1.2), Math.PI / 2, { wide: 17 - 5 * i });
      break;
    case 'tilt': s.rz -= 0.5 * ease.back(k); break;
    case 'fill':
      paint(f.fill.value, m.colour ?? 'blue', k * 0.94);
      for (let i = 0; i < 8 && k > 0.1; i++) {
        const v = (u * 0.6 + hash(i)) % 1;
        bits.add('halo', at(i, 0.7), s.y + v * s.height * k * 0.9, front, 0.26 * Math.sin(Math.PI * v), 0, { colour: PAINTS[m.colour ?? 'blue'] });
      }
      break;
    case 'drain': {
      f.fill.value.w *= 1 - k;
      if (f.tint.value.w < 0.01) paint(f.tint.value, 'grey', 0.5 * k); // empty things are pale
      pool(s, bits, k, 1.1, m.colour ? PAINTS[m.colour] : '#4aa3e8');
      break;
    }
    case 'tint': paint(f.tint.value, m.colour ?? 'red', 0.78 * k); s.squash += 0.08 * pulse(k, 0, 1); break;
    case 'glow': {
      const tone = m.colour ? PAINTS[m.colour] : HOT, beat = 1 + 0.06 * Math.sin(u * 5), size = Math.max(s.width, s.height) * s.scale;
      f.glow.value = Math.max(f.glow.value, (0.6 + 0.1 * Math.sin(u * 5)) * k);
      if (m.colour) paint(f.tint.value, m.colour, 0.4 * k);
      for (const [far, wide] of [[3.4, 1], [2.1, 1]] as const) bits.add('halo', s.x, s.y + s.height * 0.5 * s.scale, s.z - 0.5, size * far * k * beat, 0, { colour: tone, wide });
      for (let i = 0; i < 10; i++) {
        const turn = (i / 10) * TAU + u * 0.25, far = size * (0.95 + 0.12 * Math.sin(u * 3 + i * 2));
        bits.add('halo', s.x + Math.cos(turn) * far, s.y + s.height * 0.5 * s.scale + Math.sin(turn) * far, s.z - 0.45, size * 0.16 * k, turn, { wide: 7, colour: tone });
      }
      break;
    }
    case 'smoke':
      // steam from both ears, like an old engine
      for (let i = 0; i < 14; i++) {
        const v = (u * 0.8 + i / 14) % 1, side = i % 2 ? 1 : -1;
        bits.add('cloud', s.x + side * s.width * (0.36 + 0.42 * v), s.y + s.height * (0.72 + 0.42 * v * v) + 0.1 * Math.sin(i * 3), s.z + 0.25 - 0.02 * i, (0.34 + v * 0.85) * k * Math.min(1, v * 6, (1 - v) * 4), 0.4 * Math.sin(i * 5) + side * v, { wide: 1.25, colour: i % 5 ? '#ffffff' : SMOKE });
      }
      s.x += 0.02 * Math.sin(u * 47) * k;
      break;
    case 'freeze':
      f.frost.value = Math.max(f.frost.value, k);
      s.bend *= 1 - k;
      s.curl *= 1 - k;
      s.x += 0.035 * Math.sin(u * 53) * pulse(k, 0, 0.9);
      // first it shivers, then it stands in a block of ice
      bits.add('ice', s.x, s.y + s.height * 0.5 * s.scale + 0.05, s.z + 0.6, (s.height * s.scale + 0.5) * ramp(k, 0.55, 0.35, ease.back), 0, { wide: ((s.width + 0.7) / (s.height + 0.5)) });
      for (let i = 0; i < 14; i++) {
        const v = (u * 0.3 + hash(i)) % 1;
        bits.add('flake', at(i + 2, 1.9) + 0.2 * Math.sin(u + i), top + 0.7 - v * (s.height + 0.9), front + 0.4 * hash(i + 9), 0.34 * k * Math.sin(Math.PI * v), u * 0.6 + i);
      }
      break;
    case 'melt':
      s.sag = Math.max(s.sag, 0.95 * k);
      s.ripple += 0.25 * k;
      pool(s, bits, k, 2.1, s.colour);
      drips(s, k * (1 - 0.6 * ramp(since, 2.4, 1.5)), u, bits, 8, s.colour);
      break;
    case 'shiver': s.x += 0.06 * Math.sin(u * 41) * k; s.rz += 0.045 * Math.sin(u * 37) * k; s.squash += 0.03 * Math.sin(u * 53) * k; break;
    case 'drip': drips(s, k, u, bits, 9); pool(s, bits, k * 0.7, 1, '#4aa3e8'); break;
    case 'crack':
      f.crack.value = Math.max(f.crack.value, k);
      s.x += 0.05 * Math.sin(u * 61) * pulse(k, 0, 1);
      shards(s, bits, since - 0.2, 14);
      break;
    case 'split': {
      const open = ease.back(clamp(k * 1.7 - 0.7));
      f.crack.value = Math.max(f.crack.value, Math.min(1, k * 2.4) * (open > 0.02 ? 0 : 1));
      s.gap = Math.max(s.gap, 0.42 * open);
      s.x += 0.05 * Math.sin(u * 61) * pulse(k, 0, 0.45);
      shards(s, bits, since - 0.65, 20);
      break;
    }
    case 'multiply': {
      // it swells, bursts, and is everywhere: the copies are made by acts.ts, which knows the picture
      const gone = Math.max(0, since - BURST);
      s.scale *= 1 + 0.5 * Math.min(1, since / BURST) ** 2;
      s.x += 0.06 * Math.sin(u * 60) * Math.min(1, since / BURST) * (gone ? 0 : 1);
      f.vanish.value = Math.max(f.vanish.value, Math.min(1, gone * 14));
      ring(s, bits, gone);
      break;
    }
    case 'sink': s.y -= s.height * 0.8 * k; s.rz += 0.05 * Math.sin(u * 7) * (1 - k); dust({ ...s, y: Math.max(0, s.y) }, bits, since, 1.3); break;
    case 'float':
      s.y += (1.4 + 0.16 * Math.sin(u * 2)) * ease.back(k);
      s.rz += 0.09 * Math.sin(u * 1.4) * k;
      for (let i = 0; i < 5; i++) bits.add('cloud', s.x + (i - 2) * s.width * 0.22, s.y - 0.1 - 0.08 * Math.sin(u * 3 + i), s.z + 0.1 + 0.03 * i, (i % 2 ? 0.75 : 0.95) * k, 0.1 * Math.sin(u * 2 + i), { wide: 1.25 });
      break;
    case 'spin':
      s.ry += TAU * 3 * ease.soft(k);
      for (let i = 0; i < 5 && k < 1; i++) bits.add('dash', s.x, s.y + (0.15 + i * 0.18) * s.height, front, 0.16 * pulse(k, 0, 1), 0, { wide: 22 * s.width * (0.6 + 0.4 * hash(i)) });
      break;
    case 'sparkle': sparks(s, bits, u, k); f.glow.value = Math.max(f.glow.value, 0.16 * k); break;
    case 'vanish':
      f.vanish.value = Math.max(f.vanish.value, k * 1.02);
      s.scale *= mix(1, 1.14, k);
      for (let i = 0; i < 16; i++) bits.add('spark', at(i, 1.1), s.y + hash(i + 20) * s.height + 1.3 * k, front, 0.55 * pulse(k, 0.1 + 0.3 * hash(i), 0.6), i);
      break;
  }
}

function drips(s: Shape, k: number, u: number, bits: Bits, n: number, tone?: string) {
  for (let i = 0; i < n; i++) {
    const v = (u * 0.8 + i / n + hash(i)) % 1, from = s.y + s.height * (1 - 0.5 * s.sag) * (0.45 + 0.3 * hash(i + 4));
    const look = tone ? { colour: tone } : {};
    bits.add('drop', s.x + (hash(i + 2) - 0.5) * s.width * 0.95, Math.max(0.05, from * (1 - v * v)) + 0.05, s.z + 0.4, 0.42 * k * Math.min(1, (1 - v) * 5) * Math.min(1, v * 6), 0, look);
  }
}
/** What ran down lies on the floor. */
const pool = (s: Shape, bits: Bits, k: number, wide: number, tone: string) =>
  bits.add('pool', s.x, 0.035, s.z + 0.25, s.width * wide * 0.62 * k, 0.4, { colour: tone, flat: true, wide: 1.7 });
const sparks = (s: Shape, bits: Bits, u: number, k: number) => {
  for (let i = 0; i < 16; i++) {
    const v = (u * 0.8 + hash(i)) % 1;
    bits.add('spark', s.x + (hash(i + 1) - 0.5) * s.width * 1.3, s.y + hash(i + 20) * s.height * 1.1, s.z + 0.4, (0.55 + 0.5 * hash(i + 6)) * k * Math.sin(Math.PI * v), v * 0.8);
  }
};
/** Pieces of the body fly off and fall. */
function shards(s: Shape, bits: Bits, q: number, n: number) {
  if (q <= 0 || q > 1.6) return;
  for (let i = 0; i < n; i++) {
    const a = Math.PI * hash(i + 3), far = (1 + 1.6 * hash(i + 8)) * (1 - Math.exp(-q * 3));
    bits.add('shard', s.x + Math.cos(a) * far, Math.max(0.08, s.y + s.height * 0.5 + Math.sin(a) * far - 3.2 * q * q), s.z + 0.4, 0.2 + 0.2 * hash(i), i + q * 6, { colour: i % 3 ? s.colour : '#fffdf6' });
  }
}
/** A cloud of dust along the floor. */
function dust(s: Shape, bits: Bits, q: number, wide: number) {
  if (q <= 0 || q > 1.1) return;
  for (let i = 0; i < 10; i++) {
    const side = i % 2 ? 1 : -1, far = (0.3 + 0.5 * hash(i)) * s.width * wide * (0.6 + ease.out(q / 1.1));
    bits.add('puff', s.x + side * far, 0.25 + 0.3 * hash(i + 4) + q * 0.3, s.z + 0.3, 1.1 * Math.sin(Math.PI * clamp(q / 1.1)), i);
  }
}
/** Stars burst away in a ring: something has hit. */
export function ring(s: Pick<Shape, 'x' | 'y' | 'z' | 'height'>, bits: Bits, q: number, n = 14, reach = 3.4): void {
  if (q <= 0 || q > 0.9) return;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + 0.2, far = 0.6 + reach * (1 - Math.exp(-q * 4));
    bits.add('star', s.x + Math.cos(a) * far, s.y + s.height * 0.5 + Math.sin(a) * far * 0.8, s.z + 0.5, 0.55 * (1 - ramp(q, 0.45, 0.45)), a + q * 5);
  }
}

/** Where copy number `i` of a body is, `q` seconds after it burst: up, out, some of them right at the audience, and down. */
export function flyOff(i: number, q: number, s: Pick<Shape, 'x' | 'y' | 'z' | 'height' | 'width'>, into: { x: number; y: number; z: number; turn: number; size: number }): void {
  const a = Math.PI * (0.06 + 0.88 * hash(i + 3)), far = 2.2 + 3.6 * hash(i + 7), v = 1 - Math.exp(-q * 2.1), low = 0.16;
  const high = s.y + s.height * 0.45 + Math.sin(a) * far * v * 1.05 - 2.1 * q * q * (0.35 + hash(i + 11));
  into.x = s.x + Math.cos(a) * far * v * 1.25;
  into.y = high > low ? high : low + 0.12 * Math.abs(Math.sin(q * 9 + i)) * Math.exp(-q * 0.5);
  into.z = s.z + (hash(i + 5) - 0.25) * 3.4 * v;
  into.turn = high > low ? (hash(i) - 0.5) * 7 * q : (hash(i) - 0.5) * 0.6;
  into.size = 0.2 + 0.2 * hash(i + 13);
}
