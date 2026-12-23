import type { Wear } from '@shared/words';
import type * as THREE from 'three';
import type { Anatomy } from '../anatomy';
import { textureOf } from '../canvas';
import { clamp } from '../math';
import { GARMENTS, type Garment } from './garments';
import type { FaceStyle } from './paint-face';

/** Where a piece of clothing sits. Lengths in heights of the thing (see anatomy.ts), `z` in world units. */
export interface Place {
  garment: Garment;
  x: number; y: number; w: number; z: number;
  /** Follows from the width when it is left out. */
  h?: number;
  turn?: number;
  mirrored?: boolean;
  /** Hangs from its upper edge and swings, this much. */
  swing?: number;
}

interface Cloth {
  map: THREE.CanvasTexture;
  /** height / width */
  ratio: number;
  /** One sees through it. */
  sheer: boolean;
}
const picture = new Map<Garment, Cloth>();
/** The picture of a garment, drawn once: its texture, and height / width. */
export function clothOf(garment: Garment): Cloth {
  let p = picture.get(garment);
  if (!p) {
    const c = GARMENTS[garment]();
    picture.set(garment, (p = { map: textureOf(c), ratio: c.height / c.width, sheer: garment === 'veil' }));
  }
  return p;
}

/**
 * Everything somebody wears, fitted to their body. What belongs to the face is painted there: see `dressFace`.
 * `floor` is how far the ground lies under the thing, because coats reach down over the legs.
 */
export function fit(wears: readonly Wear[], a: Anatomy, floor = 0.2): Place[] {
  const { face, crown, neck, collar, waist } = a;
  const out: Place[] = [];
  // A hat is as wide as the head, but never smaller than the face or so large that it hides the neighbour.
  const head = clamp(crown.w * 1.22, face.r * 2.3, face.r * 2.9);
  const top = Math.max(crown.y, face.y + face.r * 0.98);
  // Curlers and flowers belong to the face. On a bottle or a knife the top of the thing is far above it.
  const brim = Math.min(top, face.y + face.r * 1.3);
  const temple = (side: 0 | 1) => Math.min(brim - face.r * 0.34, Math.max(a.temples[side], face.y + face.r * 0.62));
  const chest = clamp(neck.w * 0.86, face.r * 1.2, face.r * 2.6);
  const body = clamp(Math.max(waist.w, neck.w) * 1.12, face.r * 2.4, a.width * 1.25);
  const chin = face.y - face.r * 1.02;
  const hat = (garment: Garment, k: number, sink: number, turn = 0, z = 0.1): Place => {
    const w = head * k, h = w * clothOf(garment).ratio;
    // however large it is: the eyes stay free
    return { garment, x: crown.x, y: Math.max(top + h * (0.5 - sink), face.y + face.r * 0.66 + h * 0.5), w, z, turn };
  };
  // What hangs round a neck keeps away from the mouth, or it looks like a second set of teeth. It reaches from edge to
  // edge, as if it went on behind, and ends above the ground: a long one is squeezed a little for that, then it gets
  // smaller. `up` is how far it begins above the collar, in its widths.
  const hang = (garment: Garment, wide: number, up: number, squeeze = 1): Place => {
    const { ratio } = clothOf(garment), below = collar.y + floor * 0.85;
    const w = Math.min(wide, below / (ratio * squeeze - up)), h = Math.min(w * ratio, below + w * up);
    return { garment, x: collar.x, y: collar.y + w * up - h / 2, w, h, z: 0.08 };
  };
  const round = clamp(collar.w * 1.08, face.r * 1.5, face.r * 2.7);
  for (const wear of wears) {
    switch (wear) {
      case 'fedora': out.push(hat('fedora', 1.12, 0.3, 0.05)); break;
      case 'cap': out.push(hat('cap', 0.95, 0.24, 0.05)); break;
      case 'tophat': out.push(hat('tophat', 0.92, 0.16, -0.06)); break;
      case 'crown': out.push(hat('crown', 0.74, 0.14, -0.08)); break;
      case 'veil': out.push({ ...hat('veil', 1.05, 0.5), y: brim - head * 0.36, z: 0.12 }); break;
      case 'bandage': out.push({ garment: 'bandage', x: face.x, y: face.y + face.r * 1.04, w: head * 1.05, z: 0.06, turn: 0.03 }); break;
      case 'doctor':
        out.push(hat('doctor', 0.8, 0.2));
        out.push(hang('steth', Math.min(round, face.r * 1.7), 0.3, 0.8));
        break;
      case 'trench': {
        // The opening of the collar sits under the chin, the hem just above the ground.
        const h = Math.min(body * (a.width < 0.6 ? 1.25 : 0.84), (chin + floor * 0.75) / 0.62);
        out.push({ garment: 'trench', x: waist.x, y: chin - h * 0.12, w: body, h, z: 0.06 });
        break;
      }
      case 'cape': {
        const w = Math.max(body * 1.3, a.width * 1.12), h = face.y + floor * 0.8, collar = Math.min(chest * 1.7, face.r * 4);
        out.push({ garment: 'cape', x: neck.x, y: face.y - h / 2, w, h, z: -0.16 });
        out.push({ garment: 'collar', x: neck.x, y: chin + collar * 0.05, w: collar, z: 0.08 });
        break;
      }
      case 'badge': out.push({ garment: 'badge', x: neck.x + chest * 0.36, y: neck.y - face.r * 0.12, w: face.r * 0.62, z: 0.08, turn: 0.15 }); break;
      case 'scarf': out.push(hang('scarf', round, 0.2, 0.7)); break;
      case 'tie': out.push({ ...hang('tie', face.r * 0.62, 0.35, 0.7), swing: 0.3 }); break;
      case 'bow': out.push({ garment: 'bow', x: collar.x, y: collar.y, w: face.r * 1.05, z: 0.08 }); break;
      case 'chain': out.push(hang('chain', round, 0.12)); break;
      case 'pearls': out.push(hang('pearls', round, 0.12)); break;
      case 'flower': out.push({ garment: 'flower', x: crown.x - face.r * 0.85, y: Math.min(brim, Math.max(a.temples[0], face.y + face.r * 0.8)) - face.r * 0.04, w: face.r * 1.25, z: 0.09, swing: 0.2 }); break;
      case 'hoops': {
        const half = Math.min(head * 0.5, face.r * 1.35);
        for (const s of [-1, 1]) out.push({ garment: 'hoops', x: face.x + s * half, y: face.y - face.r * 0.5, w: face.r * 0.58, z: 0.06, swing: 1.4 });
        break;
      }
      case 'curlers':
        out.push({ garment: 'curlers', x: crown.x, y: brim + face.r * 0.02, w: face.r * 1.2, z: 0.1, turn: 0.12 });
        out.push({ garment: 'curlers', x: crown.x - face.r * 0.98, y: temple(0), w: face.r * 1.05, z: 0.09, turn: 0.95 });
        out.push({ garment: 'curlers', x: crown.x + face.r * 0.98, y: temple(1), w: face.r * 1.05, z: 0.08, turn: -0.95 });
        break;
      default: break; // painted into the face or onto the paper
    }
  }
  return out;
}

const ELEGANT: readonly Wear[] = ['lipstick', 'pearls', 'flower', 'hoops', 'curlers', 'veil'];
export const elegant = (wears: readonly Wear[]): boolean => wears.some((w) => ELEGANT.includes(w));

/** Glasses, moustache and make-up are part of the face, so they move with it. */
export function dressFace(style: FaceStyle, wears: readonly Wear[]): FaceStyle {
  const has = (w: Wear) => wears.includes(w);
  return {
    ...style,
    ...(elegant(wears) ? { lashes: true, browWidth: 14, eyeStretch: 1.2 } : {}),
    ...(has('lipstick') || has('pearls') || has('hoops') ? { lips: '#d3123f' } : {}),
    ...(has('curlers') ? { lips: '#a0205c', glasses: '#1d6f74' } : {}),
    ...(has('glasses') ? { glasses: '#3a2a1c' } : {}),
    ...(has('monocle') ? { monocle: true } : {}),
    ...(has('moustache') ? { moustache: style.mouthGlow.startsWith('rgba(255') ? '#f4e4c6' : style.brow } : {}),
    ...(has('eyepatch') ? { eyepatch: true } : {}),
  };
}

/** Sleeves take the colour of a coat. */
export const sleeveOf = (wears: readonly Wear[]): string | null =>
  wears.includes('trench') ? '#b48d53' : wears.includes('cape') ? '#1f1730' : null;
