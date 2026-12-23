import type { Thing } from '@shared/types';
import { type Rgb, light } from './colour';
import { clamp, mix } from './math';

/**
 * A fair exposure for every actor. In the photo a black bottle may be a black hole, and a white mouse beige, because our
 * eyes forgive a photo what they do not forgive an actor on a stage. So dark things are lifted until one sees their form,
 * part of the yellow of a kitchen lamp is taken out, and what Claude calls white becomes nearly white. Black stays the
 * darkest of all, and a colour keeps its strength.
 */
export interface Exposure {
  /** For red, green and blue. */
  gain: Rgb;
  /** Exponent for the brightness, 1 leaves it. */
  gamma: number;
  /** How much stronger the texture gets, 1 leaves it. */
  crisp: number;
}

/** Things darker than this (0 to 1, half of their pixels) are lifted. */
const DIM = 0.45;
/** Nothing gets more than so many times brighter: beyond it one only sees the noise of the camera. */
const MOST = 3.6;
/** How much of the colour of the lamp is taken out of the photo. */
const LAMP = 0.5;

/** "smooth white oval with a cord", but not "red cup, white inside". */
const WHITE = /^(\w+ ){0,2}white\b(?! (cap|rim|label|and|cream)\b)/, PALE = /^(\w+,? ){0,2}pale\b/;
export const paleness = ({ name, look }: Pick<Thing, 'name' | 'look'>): 'white' | 'pale' | null =>
  /\bwhite\b/.test(name) || WHITE.test(look) ? 'white' : PALE.test(look) ? 'pale' : null;

/** The colour of the light in the whole photo, as gains that would make it white. Bright places say more about it than dark ones. */
export function lampOf(pixels: Uint8ClampedArray): Rgb {
  const sum = [0, 0, 0];
  for (let i = 0; i < pixels.length; i += 4) for (let c = 0; c < 3; c++) sum[c]! += (pixels[i + c]! / 255) ** 6;
  const [r, g, b] = sum.map((v) => (v || 1e-6) ** (1 / 6)) as Rgb, grey = (r + g + b) / 3;
  return [r, g, b].map((v) => clamp((grey / v) ** LAMP, 0.84, 1.24)) as Rgb;
}

/** @param pixels the thing alone, transparent around it, as small as one likes */
export function exposureFor(pixels: Uint8ClampedArray, lamp: Rgb, pale: 'white' | 'pale' | null): Exposure {
  const seen: { l: number; c: Rgb }[] = [];
  for (let i = 0; i < pixels.length; i += 4) {
    if (pixels[i + 3]! < 200) continue;
    const c: Rgb = [pixels[i]! * lamp[0], pixels[i + 1]! * lamp[1], pixels[i + 2]! * lamp[2]];
    seen.push({ l: light(c), c });
  }
  if (!seen.length) return { gain: lamp, gamma: 1, crisp: 1 };
  seen.sort((a, b) => a.l - b.l);
  const at = (share: number) => clamp(seen[Math.floor(share * (seen.length - 1))]!.l, 0.012, 0.99);
  const half = at(0.5);
  if (pale) {
    // its bright side is what we call white
    const bright = seen.slice(Math.floor(seen.length * 0.55)), mean = [0, 1, 2].map((c) => bright.reduce((sum, p) => sum + p.c[c]!, 0) / bright.length) as Rgb;
    const grey = (mean[0] + mean[1] + mean[2]) / 3 || 1, much = pale === 'white' ? 0.7 : 0.25;
    const gain = lamp.map((g, c) => g * clamp(grey / (mean[c]! || 1), 0.6, 1.8) ** much) as Rgb;
    return { gain, gamma: Math.min(1, Math.log(0.8) / Math.log(at(0.7))), crisp: 1.1 };
  }
  if (half >= DIM) return { gain: lamp, gamma: 1, crisp: 1 };
  const wish = DIM * Math.sqrt(half / DIM), dark = 1 - half / DIM;
  return { gain: lamp, gamma: Math.log(wish) / Math.log(half), crisp: 1 + 0.45 * dark };
}

/** @param soft the same picture out of focus: large areas are lifted, and what is on them keeps its contrast. */
export function expose(pixels: Uint8ClampedArray, soft: Uint8ClampedArray, { gain, gamma, crisp }: Exposure): void {
  const lift = new Float32Array(256).map((_, v) => Math.min(MOST, ((v || 1) / 255) ** (gamma - 1)));
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue;
    const r = pixels[i]! * gain[0], g = pixels[i + 1]! * gain[1], b = pixels[i + 2]! * gain[2];
    const own = r * 0.3 + g * 0.59 + b * 0.11 || 1, around = soft[i]! * 0.3 + soft[i + 1]! * 0.59 + soft[i + 2]! * 0.11 || 1;
    let k = lift[Math.round(Math.min(255, around))]! * clamp(own / around, 0.5, 1.7) ** (crisp - 1);
    const top = Math.max(r, g, b) * k;
    if (top > 252) k *= mix(1, 252 / top, 0.8); // no colour burns out
    // what is black has no colour: that is the noise of the camera
    const calm = own < 50 ? 0.3 + own * 0.014 : 1, grey = own * k * (1 - calm);
    pixels[i] = r * k * calm + grey;
    pixels[i + 1] = g * k * calm + grey;
    pixels[i + 2] = b * k * calm + grey;
  }
}

/** One colour, treated like the picture. */
export function exposed(c: Rgb, e: Exposure): Rgb {
  const one = new Uint8ClampedArray([...c, 255]);
  expose(one, one.slice(), e);
  return [one[0]!, one[1]!, one[2]!];
}
