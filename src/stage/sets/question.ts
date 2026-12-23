import type * as THREE from 'three';
import { rimmed, shade } from '../canvas';
import { LOUD } from '../fonts';
import { ease, ramp } from '../math';
import { at, flat } from './kit';

/** Height of the question mark, and when it is pulled up to make room for the suspects. */
const TALL = 3.5, UP = 0.5;

/** The vote begins with nothing but its question: a large mark of paper that hangs on the stage and flies off as the suspects drop in. */
export function questionMark(top: string, low: string): { mesh: THREE.Mesh; draw(t: number): void } {
  const mesh = at(flat(rimmed(380, 520, (g) => {
    g.strokeStyle = '#2a1430';
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(190, 0);
    g.lineTo(190, 90);
    g.stroke();
    g.font = `500px ${LOUD}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#3a0d2a';
    g.fillText('?', 200, 290);
    g.fillStyle = shade(g, [0, 100, 0, 470], [[0, top], [1, low]]);
    g.fillText('?', 190, 280);
  }, 11), (TALL * 380) / 520, { h: TALL }), 0, 0, 0.5);
  return {
    mesh,
    draw(t) {
      const gone = ramp(t, UP, 0.45, ease.in);
      mesh.visible = gone < 1;
      mesh.position.y = 1.95 - 0.25 * ramp(t, UP - 0.2, 0.2) + 7 * gone;
      mesh.rotation.z = 0.07 * Math.sin(t * 6 + 1);
    },
  };
}
