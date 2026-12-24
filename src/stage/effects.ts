import type { Colour, Effect, Mood } from '@shared/words';
import * as THREE from 'three';
import type { Bits } from './bits';
import { TAU, clamp, ease, hash, mix, pulse, ramp } from './math';
import type { Flame } from './flame';
import type { Lasting } from './lasting';
import { type Surface, WHOLE } from './paper-material';

/**
 * What `fx` does to a body. `k` is how far it has come: 0 before, 1 when it is done, and it stays that way. The same code
 * serves actors and papers; both offer a `Shape`. Everything is exaggerated: it has to be read on a phone, without sound.
 */
export interface Shape {
  x: number; y: number; z: number; ry: number; rz: number;
  scale: number; squash: number; bend: number; curl: number; puff: number; ripple: number; sag: number; gap: number;
  /** World size, for the things that fly around it, and the colour of the body, for what drops from it. */
  width: number; height: number; colour: string;
  /** The colour of what runs out of it or splashes. */
  wet: string;
  /** How much of the height are legs, which nobody can squash, and how far a hat stands above it. */
  stand: number; hat: number;
  surface: Surface;
  /** Where its highest point is now, hat included, and where the flame in its picture sits, if it has one. */
  top(): Place;
  flame: (Pick<Flame, 'base'> & { at(): Place }) | null;
}
interface Place { x: number; y: number; z: number }
/** `k` ends at `amount`. `since`: seconds since the effect began. */
export interface Moment { k: number; amount: number; u: number; since: number; colour: Colour | undefined; fire: Fire }
/** What `out` and `lit` have made of a flame: how high it burns, and since when it is out. Drawn by `burn` when all moves are done. */
export interface Fire { burns: number; out: number }

export const PAINTS: Record<Colour, string> = {
  red: '#e0263c', orange: '#f5862a', yellow: '#ffd23f', green: '#4caf50', blue: '#2a86dd', violet: '#8a4fd0', brown: '#8a5a34', grey: '#8f929c',
  white: '#ffffff', gold: '#f0b429', cream: '#fff0c4', pink: '#ff8fb4',
};
const colour = new THREE.Color();
const paint = (v: THREE.Vector4, name: Colour, much: number) => {
  colour.set(PAINTS[name]);
  v.set(colour.r, colour.g, colour.b, much);
};

/** The same over a colour that is there already: the one turns into the other. */
const repaint = (v: THREE.Vector4, name: Colour, much: number, k: number) => {
  if (v.w < 0.01) return paint(v, name, much * k);
  const { x, y, z, w } = v;
  paint(v, name, mix(w, much, k));
  v.set(mix(x, v.x, k), mix(y, v.y, k), mix(z, v.z, k), v.w);
};

export function clean(s: Surface): void {
  s.tint.value.w = s.fill.value.w = s.empty.value = 0;
  s.inside.value.w = s.turn.value.w = 0;
  s.crop.value = WHOLE;
  s.bite.value.z = 0;
  s.frost.value = s.wrinkle.value = s.crack.value = s.vanish.value = s.glow.value = s.half.value = s.gap.value = 0;
}

/** What stays with a body from the scenes before, on its bare picture: also where nothing else happens to it. */
export function stay(s: Surface, { effect, colour: name, amount }: Lasting, flame: { base: number } | null): void {
  if (effect === 'out' && flame) s.crop.value = flame.base;
  if (effect === 'lit') s.crop.value = WHOLE;
  if (effect === 'fill') paint(s.fill.value, name ?? 'blue', amount * 0.94);
  if (effect === 'drain') s.empty.value = 0.6 * amount;
  if (effect === 'tint') paint(s.tint.value, name ?? 'red', 0.78 * amount);
  if (effect === 'wrinkle') s.wrinkle.value = amount;
  if (effect === 'bitten') s.bite.value.z = amount;
  if (effect === 'crack' || (effect === 'split' && !halves(amount))) s.crack.value = amount;
  if (effect !== 'open') return;
  if (s.inside.value.w < 0.01) return paint(s.inside.value, name ?? 'cream', 1);
  settled(s);
  paint(s.turn.value, name ?? 'brown', amount);
}
/** How big somebody stays who has grown or shrunk: one still sees it, and the face can still be read. */
const sizeAfter = ({ effect, amount }: Pick<Lasting, 'effect' | 'amount'>): number => (effect === 'grow' ? 1 + 0.22 * amount : effect === 'shrink' ? 1 - 0.36 * amount : 1);
/** How far the two halves of somebody are apart who breaks in the middle. With little force it is only a crack. */
const halves = (k: number): number => 0.42 * Math.max(0, ease.back(clamp(k * 1.7 - 0.7)));
/** The shape they keep: in two halves, or a little melted, so that the face can still be read. */
export function shapeAfter(s: Shape, { effect, amount }: Lasting): void {
  s.scale *= sizeAfter({ effect, amount });
  if (effect === 'split') s.gap = Math.max(s.gap, halves(amount));
  if (effect === 'melt') s.sag = Math.max(s.sag, 0.4 * amount);
}
/** The colour that crept over the flesh is the colour of the flesh now. */
const settled = (s: Surface) => {
  if (s.turn.value.w > 0) s.inside.value.lerp(s.turn.value, s.turn.value.w).setW(1);
};

/** Little, half, full. */
export const AMOUNT: Record<string, number> = { little: 0.4, half: 0.7, full: 1 };

/** How it feels: the face shows it while it happens. */
export const FEELING: Partial<Record<Effect, Mood>> = {
  grow: 'proud', shrink: 'scared', swell: 'shocked', squash: 'shocked', stretch: 'shocked', wrinkle: 'shocked', smooth: 'happy', limp: 'tired', stiff: 'shocked',
  tilt: 'puzzled', fill: 'shocked', drain: 'sad', glow: 'happy', smoke: 'angry', freeze: 'scared', melt: 'crying', shiver: 'scared', drip: 'sad', crack: 'shocked',
  split: 'shocked', multiply: 'shocked', sink: 'scared', float: 'happy', spin: 'puzzled', sparkle: 'happy', vanish: 'scared', tint: 'shocked',
  open: 'shocked', out: 'shocked', lit: 'happy', foam: 'shocked', bag: 'puzzled', bitten: 'hurt', splash: 'shocked',
};
/** When a body that becomes many bursts, in seconds after the beginning. */
export const BURST = 0.55;
/** What splashes ducks for so long. */
const DUCK = 0.4;

/** In three jerks, each a little too far: funnier than one smooth line, and one sees that it goes on and on. */
const jerks = (k: number) => {
  const n = clamp(k) * 3, i = Math.min(2, Math.floor(n));
  return (i + ease.pop(clamp((n - i) * 1.6))) / 3;
};
const HOT = '#ffb43a', SMOKE = '#8d8593';

export function affect(effect: Effect, s: Shape, m: Moment, bits: Bits): void {
  const { surface: f } = s, { k, amount, u, since } = m;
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
      s.squash += 0.62 * amount * ease.bounce(k / amount);
      // whoever stands on their head sinks from above
      if (Math.cos(s.rz) < 0) s.y -= 0.62 * amount * ease.bounce(k / amount) * (s.height + s.hat - s.stand) * s.scale;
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
      repaint(f.fill.value, m.colour ?? 'blue', 0.94, k);
      f.empty.value *= 1 - k;
      for (let i = 0; i < 8 && k > 0.1; i++) {
        const v = (u * 0.6 + hash(i)) % 1;
        bits.add('halo', at(i, 0.7), s.y + v * s.height * k * 0.9, front, 0.26 * Math.sin(Math.PI * v), 0, { colour: PAINTS[m.colour ?? 'blue'] });
      }
      break;
    case 'drain': {
      // what was poured in sinks; otherwise it is the picture itself that runs out, and a pale shell stays
      if (f.fill.value.w > 0.01) f.fill.value.w *= 1 - k;
      else f.empty.value = Math.max(f.empty.value, 0.9 * k);
      pool(s, bits, k, 1.1, m.colour ? PAINTS[m.colour] : s.wet);
      break;
    }
    case 'tint': repaint(f.tint.value, m.colour ?? 'red', 0.78, k); s.squash += 0.08 * pulse(k, 0, 1); break;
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
    case 'smoke': {
      // out of the top like out of a chimney, behind the body, and so never before the eyes
      const from = s.top();
      for (let i = 0; i < 11; i++) {
        const v = (u * 0.42 + i / 11) % 1, sway = Math.sin(v * 5 + i * 1.9 - u);
        bits.add('smoke', from.x + (0.08 + 0.5 * v) * sway, from.y - 0.22 + 2.3 * v, from.z - 0.28 - 0.012 * i, (0.3 + 0.62 * v) * k * Math.min(1, v * 7, (1 - v) * 3.5), 0.4 * Math.sin(i * 5) + v * sway * 0.4, { wide: 1.25, ...(m.colour ? { colour: PAINTS[m.colour] } : {}) });
      }
      break;
    }
    case 'open': {
      const { inside, turn } = f;
      if (inside.value.w < 0.01) {
        paint(inside.value, m.colour ?? 'cream', Math.min(1, k * 1.15));
        // the knife goes down, and it feels it
        s.squash += 0.1 * pulse(k, 0, 0.9);
        s.x += 0.035 * Math.sin(u * 57) * pulse(k, 0.05, 0.85);
        const edge = s.y + s.height * s.scale * (1.02 - 1.05 * Math.min(1, k * 1.15));
        for (let i = 0; i < 10 && k > 0.02 && k < 0.9; i++) {
          const v = (u * 1.9 + hash(i)) % 1, side = i % 2 ? 1 : -1;
          bits.add('drop', s.x + side * s.width * (0.3 + 0.5 * v), edge + 0.5 * v - 1.5 * v * v, front, 0.24 * (1 - v), side * 0.8, { colour: PAINTS[m.colour ?? 'cream'] });
        }
        break;
      }
      // cut already: the new colour creeps over the flesh, slower than the move itself
      settled(f);
      paint(turn.value, m.colour ?? 'brown', k * ramp(since, 0.4, 2.4, ease.soft));
      break;
    }
    case 'out':
      m.fire.burns *= 1 - ramp(k, 0.22, 0.3);
      m.fire.out = Math.max(0, since - BURST);
      s.squash += 0.08 * pulse(k, 0.15, 0.5);
      break;
    case 'lit':
      m.fire.burns = mix(m.fire.burns, 1, ramp(k, 0.15, 0.6, ease.back));
      if (k > 0.3) m.fire.out = 0;
      s.squash -= 0.07 * pulse(k, 0.1, 0.8);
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
    case 'foam': {
      // it wells up over the brim and runs down on both sides, and never over the face
      const from = s.top(), brim = Math.min(s.width * s.scale, 2.6), tone = m.colour ? PAINTS[m.colour] : '#ffffff';
      for (let i = 0; i < 46; i++) {
        const due = i / 46, there = ramp(k * 1.15, due, 0.14, ease.back), size = (0.3 + 0.24 * hash(i + 5)) * there;
        if (there <= 0) continue;
        const wobble = 0.03 * Math.sin(u * 3 + i * 1.3);
        if (i < 22) {
          const across = hash(i * 1.7) - 0.5, high = 0.62 * Math.sqrt(Math.max(0, 1 - 4 * across * across)) * hash(i + 11);
          bits.add('foam', from.x + across * brim * 0.92, from.y - 0.22 + high * ramp(k, 0, 0.6) + wobble, from.z + 0.12 + 0.012 * i, size * 1.15, i, { colour: tone });
        } else {
          const side = i % 2 ? 1 : -1, down = (i - 22) / 24;
          bits.add('foam', from.x + side * brim * (0.4 + 0.07 * hash(i)) + wobble, from.y - 0.2 - down * 0.72 * s.height * s.scale, from.z + 0.2 + 0.01 * i, size * (1.05 - 0.45 * down), i, { colour: tone });
        }
      }
      for (let i = 0; i < 7; i++) {
        const v = (u * 0.5 + hash(i + 2)) % 1;
        bits.add('foam', from.x + (hash(i + 7) - 0.5) * brim * 1.3, from.y + 0.35 + 1.1 * v, from.z + 0.1, 0.19 * k * Math.sin(Math.PI * v), i, { colour: tone });
      }
      break;
    }
    case 'bag': {
      // the bag is pulled up over it, and the zip shuts it
      const tall = Math.max(s.height * s.scale, s.top().y - s.y) + 0.55, up = ramp(k, 0, 0.75, ease.back);
      s.squash += 0.05 * pulse(k, 0.5, 0.4);
      bits.add('bag', s.x, s.y - 0.12 + (tall * up) / 2, s.z + 0.62, tall * up, 0.012 * Math.sin(u * 1.6), { wide: (s.width * s.scale + 0.75) / tall / Math.max(0.2, up) });
      break;
    }
    case 'bitten': {
      // three mouthfuls, each with its crumbs
      const n = Math.min(3, Math.ceil(clamp(k / amount) * 3));
      f.bite.value.z = Math.max(f.bite.value.z, (amount * n) / 3);
      s.squash += 0.1 * Math.abs(Math.sin(clamp(k / amount) * TAU * 1.5)) * (k < amount ? 1 : 0);
      crumbs(s, bits, since);
      break;
    }
    case 'splash': {
      // it ducks, and then it goes in all directions
      const q = since - DUCK, tone = m.colour ? PAINTS[m.colour] : s.wet, from = s.y + s.height * s.scale * 0.45;
      s.squash += 0.22 * pulse(since, 0, DUCK * 1.6) - 0.12 * pulse(q, 0, 0.35);
      for (let i = 0; i < 34; i++) {
        const v = q - 0.3 * hash(i + 5), a = Math.PI * (0.06 + 0.88 * hash(i + 3)), fast = 3.4 + 4 * hash(i + 8);
        const y = from + Math.sin(a) * fast * v * 1.3 - 5.5 * v * v;
        if (v <= 0 || y < 0.05) continue;
        bits.add('blob', s.x + Math.cos(a) * (0.35 * s.width + fast * v * 0.85), y, front + 0.2 * hash(i), (0.3 + 0.36 * hash(i + 13)) * amount, -Math.cos(a) * (1.2 - v), { colour: tone });
      }
      pool(s, bits, amount * ramp(q, 0.35, 0.7, ease.out), 1.8, tone);
      break;
    }
    case 'shiver': s.x += 0.06 * Math.sin(u * 41) * k; s.rz += 0.045 * Math.sin(u * 37) * k; s.squash += 0.03 * Math.sin(u * 53) * k; break;
    case 'drip': drips(s, k, u, bits, 9, s.wet); pool(s, bits, k * 0.7, 1, s.wet); break;
    case 'crack':
      f.crack.value = Math.max(f.crack.value, k);
      s.x += 0.05 * Math.sin(u * 61) * pulse(k, 0, 1);
      shards(s, bits, since - 0.2, 14);
      break;
    case 'split': {
      const apart = halves(k);
      f.crack.value = Math.max(f.crack.value, Math.min(1, k * 2.4) * (apart > 0.01 ? 0 : 1));
      s.gap = Math.max(s.gap, apart);
      s.x += 0.05 * Math.sin(u * 61) * pulse(k, 0, 0.45);
      shards(s, bits, since - 0.65, 20);
      break;
    }
    case 'multiply': {
      // it swells, bursts, and is everywhere: the copies are in swarm.ts, which knows the picture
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
      if (amount === AMOUNT.half) {
        // around its own middle, and it comes down on its head
        const e = ease.soft(clamp(k / amount)), half = ((s.height + s.hat) * s.scale) / 2;
        s.rz = mix(s.rz, -Math.PI, e);
        s.x += Math.sin(s.rz) * half * e;
        s.y += (1 - Math.cos(s.rz)) * half * e + 0.9 * Math.sin(Math.PI * e);
        break;
      }
      s.ry += TAU * 3 * ease.soft(clamp(k / amount));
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

/** The flame of a thing: the one in its photo, or one of paper on its top. When it is out, a thread of smoke rises from the wick. */
export function burn(s: Shape, { burns, out }: Fire, u: number, bits: Bits): void {
  const { surface: f, flame } = s, { x, y, z } = flame ? flame.at() : s.top(), high = 0.8 * burns * (1 + 0.05 * Math.sin(u * 9) + 0.03 * Math.sin(u * 23));
  if (flame && burns < 0.99) f.crop.value = mix(flame.base, 1.02, clamp(burns));
  if (burns > 0.02) {
    if (!flame) bits.add('flame', x, y + high * 0.46, z + 0.02, high, 0.05 * Math.sin(u * 5), { wide: 0.67 });
    bits.add('halo', x, y + 0.3, z - 0.4, 3 * burns * (1 + 0.04 * Math.sin(u * 6)), 0, { colour: HOT });
    f.glow.value = Math.max(f.glow.value, 0.12 * burns);
  }
  if (out <= 0 || burns > 0.5) return;
  // the wick, glowing for a moment longer
  bits.add('dash', x, y + 0.05, z + 0.03, 0.05, TAU / 4, { wide: 6, colour: '#2a1a16' });
  bits.add('halo', x, y + 0.12, z + 0.04, 0.5 * Math.exp(-out * 1.1), 0, { colour: '#ff5a1e' });
  const drawn = ramp(out, 0, 1.6, ease.out);
  for (let i = 0; i < 30; i++) {
    const v = i / 30;
    if (v > drawn) break;
    bits.add('puff', x + 0.26 * v * Math.sin(v * 8 - u * 1.7) + 0.05 * Math.sin(v * 19 - u * 3), y + 0.1 + 2.4 * v, z + 0.05 - 0.4 * v, (0.2 + 0.42 * v) * (1 - v * v * 0.6), 0, { colour: '#f4f1f7' });
  }
}

function drips(s: Shape, k: number, u: number, bits: Bits, n: number, tone?: string) {
  for (let i = 0; i < n; i++) {
    const v = (u * 0.8 + i / n + hash(i)) % 1, from = s.y + s.height * (1 - 0.5 * s.sag) * (0.45 + 0.3 * hash(i + 4));
    const look = tone ? { colour: tone } : {};
    bits.add(tone ? 'blob' : 'drop', s.x + (hash(i + 2) - 0.5) * s.width * 0.95, Math.max(0.05, from * (1 - v * v)) + 0.05, s.z + 0.4, 0.42 * k * Math.min(1, (1 - v) * 5) * Math.min(1, v * 6), 0, look);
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
/** What falls down while somebody is being eaten. */
function crumbs(s: Shape, bits: Bits, q: number) {
  const { x, y } = s.surface.bite.value;
  for (let i = 0; i < 18; i++) {
    const v = q - 0.45 * (i % 3) - 0.1 * hash(i), side = (hash(i + 3) - 0.35) * Math.sign(x - 0.5);
    const fall = s.y + s.height * s.scale * y + 1.1 * v - 4.4 * v * v;
    if (v > 0 && fall > 0.05) bits.add('shard', s.x + (x - 0.5) * s.width * 0.85 + side * 2.4 * v, fall, s.z + 0.45, 0.13 + 0.16 * hash(i + 6), i + v * 7, { colour: i % 3 ? s.colour : '#fff6e2' });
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
