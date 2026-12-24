import { frame } from '../camera';
import { bigWords } from '../cards';
import { HudCard } from '../hud';
import { ease, hash, pulse, ramp } from '../math';
import { type Place, lineUp, subjectOf } from '../performance';
import { both } from '../puppet/pose';
import { crate } from '../sets/kit';
import type { Piece } from './api';
import { quietEnd } from './quiet';
import { present, talk } from './talk';

/** Somebody says the last word; everybody comes to the front and bows under the last words; confetti; the curtain falls, or the blinds close. */
export const end: Piece = {
  gaps: { head: 0.8, tail: 6.2 },
  make(ctx) {
    if (ctx.film.gentle) return quietEnd(ctx);
    const { film, length } = ctx, { world } = film, narrow = world.aspect < 1;
    const speaking = present(ctx), bow = length - 5.6;
    const cast = film.header.cast.map((r) => r.id).filter((id) => film.actor(id)).slice(0, narrow ? 4 : 6);
    const ids = [...new Set([...speaking, ...cast])];
    // the one who speaks stands in the middle
    const row = ids.filter((id) => !speaking.includes(id));
    row.splice(Math.floor(row.length / 2), 0, ...speaking);
    const places: Place[] = lineUp(film, row, narrow ? 0.1 : row.length < 5 ? 0.6 : 0);
    // On an upright phone every second one stands on a bench behind the others.
    const bench = narrow && row.length > 2 ? film.hang(crate(film.table, 9, 2.1, 1)) : null;
    bench?.position.set(0, 0, -1.2);
    if (bench) {
      const front = row.filter((_, i) => i % 2 === 0), back = row.filter((_, i) => i % 2);
      for (const [ids, z, y] of [[front, 0.3, 0], [back, -1.2, 2.1]] as const) lineUp(film, ids, 1.5).forEach((p, i) => (places[row.indexOf(ids[i]!)] = { x: p.x, z, y }));
    }
    const last = new HudCard(world, bigWords(film.kind === 'soap' ? 'The End' : 'Case closed', film.kind, 1), 590), lands = bow + 0.75;
    return talk(ctx, {
      cast: row, places: () => places, light: 'gold', tune: 'finale', rise: bow - 0.6,
      cues: [{ t: bow, noise: 'applause' }, { t: bow, noise: 'tada' }, { t: lands + 0.14, noise: 'stamp' }, { t: length - 1.5, noise: 'curtain' }],
      cut: (shots) => [...shots.filter((s) => s.a < bow - 1.4).map((s) => ({ ...s, b: Math.min(s.b, bow - 0.3) })), { a: bow - 0.3, b: length, size: 'full', who: row, yaw: 0, via: 'cut' }],
      dress(u, { show }) {
        if (bench) {
          const k = ramp(u, bow - 0.3, 0.3, ease.back);
          bench.visible = k > 0.01;
          bench.scale.y = Math.max(0.01, k);
        }
        show.parts.forEach(({ id, puppet: { pose, build } }, i) => {
          // the others come for the applause
          if (!speaking.includes(id)) {
            const t = bow - 0.55 + hash(i + 3) * 0.22;
            pose.hidden = u < t;
            pose.y += 6 * (1 - ramp(u, t, 0.5, ease.bounce));
          }
          const from = bow + 1.25 + i * 0.06, down = pulse(u, from, 1.3) + 0.8 * pulse(u, from + 1.5, 1.1);
          pose.y += 0.4 * pulse(u, lands + 0.14 + hash(i) * 0.08, 0.4);
          pose.curl += 1.15 * down;
          pose.mask.mouth = Math.max(pose.mask.mouth, u > bow ? 0.25 : 0);
          both(pose, build, 'out', 'open', ramp(u, bow, 0.3) * (1 - down * 0.8), 0.3, 0.1);
        });
        if (u > bow) {
          film.confetti.mesh.visible = true;
          film.confetti.draw(u - bow + 1.2, 0, 8.4);
        }
        const k = ramp(u, lands, 0.16, ease.in);
        last.set({ x: 0.5, y: narrow ? 0.235 : 0.27, w: narrow ? 0.68 : 0.6, tall: 0.24, alpha: k, rz: 0.045, k: (3 - 2 * k) * (1 + 0.1 * pulse(u, lands + 0.16, 0.24)) * (1 + 0.012 * Math.sin(u * 2)) });
        film.front.draw(u, ramp(u, length - 1.45, 1.1, ease.soft), ramp(u, bow - 0.2, 0.7, ease.soft));
      },
      camera(u, cam, { show }) {
        if (u < bow - 0.3) return cam;
        const all = show.parts.map((p) => ({ ...subjectOf(p.puppet), feet: 0, x: p.x, half: p.puppet.build.width / 2 + 0.4, top: p.y + p.puppet.tall + p.puppet.hat }));
        // the actors get the lower part, the words the upper one
        const top = Math.max(...all.map((s) => s.top)), room = narrow ? 1.5 : 1.42;
        for (const s of all) s.top = top * room;
        const near = frame(all, { size: 'full', aspect: world.aspect * (narrow ? 0.88 : 0.84), push: ramp(u, bow - 0.3, 4) });
        const lift = narrow ? 0 : 0.075 * (near.p[2] - near.l[2]);
        return { ...near, p: [near.p[0], near.p[1] + lift, near.p[2]], l: [near.l[0], near.l[1] + lift, near.l[2]] };
      },
    });
  },
};
