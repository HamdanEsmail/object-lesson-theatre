import type { Wear } from '@shared/words';
import { drop, oval, rimmed, shade } from '../canvas';
import { BODYWEAR } from './garments-body';
import { HEADWEAR } from './garments-head';

/** The costumes as pictures: cut from paper, with a white rim. How they sit on a body is in wardrobe.ts. */
export type Garment = Exclude<Wear, 'glasses' | 'monocle' | 'moustache' | 'eyepatch' | 'lipstick' | 'stripes'> | 'steth' | 'collar';

export const GARMENTS: Record<Garment, () => HTMLCanvasElement> = { ...HEADWEAR, ...BODYWEAR };

/** A drop of water, used by garments of the bathroom and by tears that fall on stage. */
export const tearPicture = (light = '#d8f3ff', dark = '#3f9fe6'): HTMLCanvasElement => rimmed(96, 112, (g) => {
  g.translate(48, 60);
  g.fillStyle = shade(g, [-20, -40, 20, 40], [[0, light], [1, dark]]);
  drop(g, 28);
  g.fill();
  g.fillStyle = 'rgba(255,255,255,.9)';
  oval(g, -9, 8, 6, 11, 0.3);
  g.fill();
}, 5);
