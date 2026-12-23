import type { PieceId, ReadyScene } from '@shared/types';
import type { Theatre } from '../../stage/api';

export interface Poster {
  url: string;
  picture: HTMLCanvasElement;
}
const BEST: PieceId[] = ['entrance', 'grill', 'quarrel', 'evidence', 'meet', 'button', 'truth'];

/** One good picture out of the film that has just ended. */
export function posterOf(stage: Theatre, host: HTMLElement | null, scenes: ReadyScene[]): Poster | null {
  const canvas = host?.querySelector('canvas');
  const scene = BEST.map((p) => scenes.find((s) => s.piece === p && !s.skip)).find(Boolean);
  if (!canvas || !scene) return null;
  try {
    stage.still(scene.n, stage.lengthOf(scene.n) * 0.62);
    // At once, before the browser clears the 3D picture.
    const picture = document.createElement('canvas');
    Object.assign(picture, { width: canvas.width, height: canvas.height });
    picture.getContext('2d')!.drawImage(canvas, 0, 0);
    return { picture, url: picture.toDataURL('image/jpeg', 0.86) };
  } catch {
    return null; // then the actors stand on the programme themselves
  }
}
