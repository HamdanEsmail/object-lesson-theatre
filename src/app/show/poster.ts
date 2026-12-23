import type { PieceId, ReadyScene } from '@shared/types';
import type { Theatre } from '../../stage/api';

export interface Poster {
  url: string;
  picture: HTMLCanvasElement;
  /** The film's title stands in the picture already. */
  titled: boolean;
}
/** The title card shows everybody in costume under their film's name: it is the poster. */
const BEST: [PieceId, number][] = [['title', 0.8], ['entrance', 0.6], ['meet', 0.6], ['truth', 0.6]];

/** One good picture out of the film that has just ended. */
export function posterOf(stage: Theatre, host: HTMLElement | null, scenes: ReadyScene[]): Poster | null {
  const canvas = host?.querySelector('canvas');
  const best = BEST.flatMap(([piece, at]) => scenes.filter((s) => s.piece === piece && !s.skip).map((s) => ({ n: s.n, piece, at })))[0];
  if (!canvas || !best) return null;
  try {
    stage.still(best.n, stage.lengthOf(best.n) * best.at);
    // At once, before the browser clears the 3D picture.
    const picture = document.createElement('canvas');
    Object.assign(picture, { width: canvas.width, height: canvas.height });
    picture.getContext('2d')!.drawImage(canvas, 0, 0);
    return { picture, url: picture.toDataURL('image/jpeg', 0.86), titled: best.piece === 'title' };
  } catch {
    return null; // then the actors stand on the programme themselves
  }
}
