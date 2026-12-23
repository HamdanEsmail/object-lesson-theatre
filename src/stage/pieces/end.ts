import { frame } from '../camera';
import { ease, hash, pulse, ramp } from '../math';
import { type Place, lineUp, subjectOf } from '../performance';
import { both } from '../puppet/pose';
import { crate } from '../sets/kit';
import type { Piece } from './api';
import { present, talk } from './talk';

/** Somebody says the last word; everybody comes to the front and bows; confetti; the curtain falls. */
export const end: Piece = {
  gaps: { head: 0.8, tail: 6.2 },
  make(ctx) {
    const { film, length } = ctx, { world } = film, narrow = world.aspect < 1;
    const speaking = present(ctx), bow = length - 5.6;
    const cast = film.header.cast.map((r) => r.id).filter((id) => film.actor(id)).slice(0, narrow ? 4 : 6);
    const ids = [...new Set([...speaking, ...cast])];
    // the one who speaks stands in the middle
    const row = ids.filter((id) => !speaking.includes(id));
    row.splice(Math.floor(row.length / 2), 0, ...speaking);
    const places: Place[] = lineUp(film, row, 0.1);
    // On an upright phone every second one stands on a bench behind the others.
    const bench = narrow && row.length > 2 ? film.hang(crate(film.table, 9, 2.1, 1)) : null;
    bench?.position.set(0, 0, -1.2);
    if (bench) {
      const front = row.filter((_, i) => i % 2 === 0), back = row.filter((_, i) => i % 2);
      for (const [ids, z, y] of [[front, 0.3, 0], [back, -1.2, 2.1]] as const) lineUp(film, ids, 1.5).forEach((p, i) => (places[row.indexOf(ids[i]!)] = { x: p.x, z, y }));
    }
    return talk(ctx, {
      cast: row, places: () => places, light: 'gold', tune: film.gentle ? 'gentle' : 'finale',
      cues: [{ t: bow, noise: film.gentle ? 'aww' : 'applause' }, { t: bow, noise: 'tada' }, { t: length - 1.5, noise: 'curtain' }],
      dress(u, { show }) {
        if (bench) {
          const k = ramp(u, bow - 0.75, 0.35, ease.back);
          bench.visible = k > 0.01;
          bench.scale.y = Math.max(0.01, k);
        }
        show.parts.forEach(({ id, puppet: { pose, build } }, i) => {
          // the others come for the applause
          if (!speaking.includes(id)) {
            const t = bow - 0.62 + hash(i + 3) * 0.2;
            pose.hidden = u < t;
            pose.y += 6 * (1 - ramp(u, t, 0.5, ease.bounce));
          }
          const from = bow + 0.25 + i * 0.05, down = pulse(u, from, 1.5) + pulse(u, from + 1.9, 1.3);
          pose.y += 0.35 * pulse(u, bow - 0.15 + hash(i) * 0.1, 0.4);
          pose.curl += 1.15 * down;
          pose.mask.mouth = Math.max(pose.mask.mouth, u > bow ? 0.25 : 0);
          both(pose, build, 'out', 'open', ramp(u, bow, 0.3) * (1 - down * 0.8), 0.3, 0.1);
        });
        if (u > bow && !film.gentle) {
          film.confetti.mesh.visible = true;
          film.confetti.draw(u - bow + 1.2, 0, 8.4);
        }
        film.front.draw(u, ramp(u, length - 1.45, 1.1, ease.soft), ramp(u, bow - 0.2, 0.7, ease.soft));
      },
      camera(u, cam, { show }) {
        if (u < bow - 0.7) return cam;
        const all = show.parts.map((p) => ({ ...subjectOf(p.puppet), feet: 0, x: p.x, half: p.puppet.build.width / 2 + 0.4, top: p.y + p.puppet.tall + p.puppet.hat + 0.5 }));
        return frame(all, { size: 'full', aspect: world.aspect * 0.8 });
      },
    });
  },
};
