import * as THREE from 'three';
import { painted, shade } from '../canvas';
import { LOUD } from '../fonts';
import { type SetStuff, type StageSet, floor, wall, wood } from './kit';
import { questionMark } from './question';

/** The wall of the police: how tall are the suspects? */
export function lineup({ table }: SetStuff): StageSet {
  const group = new THREE.Group();
  const lines = painted(2048, 1150, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, 1150], [[0, '#c9ddd4'], [1, '#eef3e2']]);
    g.fillRect(0, 0, 2048, 1150);
    g.font = `74px ${LOUD}`;
    g.textBaseline = 'middle';
    for (let i = 0; i < 9; i++) {
      const y = 1120 - i * 124;
      g.fillStyle = i % 2 ? '#1d5263' : 'rgba(29,82,99,.45)';
      g.fillRect(0, y, 2048, i % 2 ? 9 : 5);
      if (!i || i > 7) continue;
      g.fillStyle = '#1d5263';
      for (const x of [330, 1560]) g.fillText(`${i * 10} cm`, x, y - 46);
    }
  });
  const ask = questionMark('#ff6a4a', '#c41c38');
  group.add(
    ask.mesh,
    wall(lines, 18, 10.1, 5.05, -2.2),
    floor(wood(table, { from: 0.5, to: 1, w: 1600, h: 600, dark: 0.1 }), 26, 9, 2.2),
  );
  return { group, half: 8, draw: ask.draw };
}
