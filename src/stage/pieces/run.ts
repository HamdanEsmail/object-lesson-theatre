import { isLine } from '../../../shared/script';
import { type Subject, frame } from '../camera';
import { TOUCH, handsInsert } from '../inserts';
import { clamp, ease, pulse, ramp } from '../math';
import { subjectOf } from '../performance';
import { both } from '../puppet/pose';
import type { Piece } from './api';
import { talk } from './talk';
import { soap } from './tone';

/**
 * Slow motion: two run towards each other, and very near one sees two fingertips meet. Or a chase: one runs, one follows,
 * and a hand falls on a shoulder.
 */
export const run: Piece = {
  gaps: { head: 1.1, tail: 2.6 },
  make(ctx) {
    const { a = '', b = '' } = ctx.scene.opts, { film, length } = ctx;
    const love = soap(ctx), meetAt = length - 1.6;
    const width = (id: string) => film.actor(id)?.build.width ?? 1.5;
    const near = (width(a) + width(b)) / 4 - 0.05;
    const insert = film.gentle ? null : handsInsert(film.world, film.kind, film.picture(a)), near2 = meetAt - TOUCH;
    const alone = ctx.beats.filter((x) => isLine(x.beat) && (x.beat.who === a || x.beat.who === b) && x.a < near2);
    return talk(ctx, {
      cast: [a, b].filter(Boolean), light: love ? 'gold' : 'cold', tune: film.gentle ? 'gentle' : love ? 'soap-love' : 'noir-tension',
      places: () => [{ x: -near, z: 0 }, { x: near, z: 0 }],
      cut: (shots) => shots.map((s) => ({ ...s, who: [a, b].filter(Boolean) })), // this piece has a camera of its own
      cues: [{ t: meetAt - (insert ? TOUCH - 0.8 : 0), noise: love ? 'sparkle' : 'slap' }, { t: meetAt, noise: love ? 'sting-love' : 'thud' }],
      dress(u, { show, acts }) {
        insert?.(u - near2);
        const k = ramp(u, 0, meetAt, love ? ease.line : ease.soft), before = u < meetAt;
        show.parts.forEach(({ puppet: { pose, build } }, i) => {
          const s = i ? 1 : -1;
          // lovers come from both sides; in a chase `a` flees to the left, and `b` catches up
          pose.x += love ? s * (film.world.aspect < 1 ? 2.4 : 4) * (1 - k) : (i ? 4.2 : 2.6 + 0.4 * Math.sin(u * 2)) * (1 - k);
          pose.ry = love ? -s * 0.5 : -0.4;
          if (before) {
            pose.step = u * 5.5;
            pose.stride = 1.7;
            pose.y += 0.32 * Math.abs(Math.sin(u * 2.75 + i));
            pose.bend += (love ? -s : -1) * 0.16;
            pose.swing += 0.4 * Math.sin(u * 2.75);
            both(pose, build, love ? 'out' : 'high', 'open', 0.9, 0.25 * Math.sin(u * 2.75 + i), 0.3);
          } else {
            const q = u - meetAt;
            pose.squash -= 0.14 * Math.exp(-q * 4) * Math.cos(q * 20);
            both(pose, build, 'front', 'open', ramp(q, 0, 0.3), 0.35, 0.4, 0.15);
            if (!love) return;
            for (let h = 0; h < 5; h++) film.bits.add('heart', s * (0.3 + 0.5 * h * q), 2.2 + 1.5 * q + 0.35 * Math.sin(h * 2 + q * 3), 0.7, 0.42 * ramp(q, 0.05 * h, 0.2) * (1 - ramp(q, 1.1, 0.4)), 0.2 * s);
            film.bits.add('star', 0.9 * s * Math.min(1, q * 2), 2.6 + 0.8 * Math.min(1, q * 2), 0.8, 0.5 * (1 - ramp(q, 0.9, 0.5)), q);
          }
        });
        if (love && !film.gentle) {
          film.petals.mesh.visible = true;
          film.petals.draw(u * 0.7 + 3);
        }
        if (!love && before) for (let i = 0; i < 12; i++) {
          const v = (u * 1.5 + i / 12) % 1; // the air rushes past
          film.bits.add('dash', show.parts[0]!.puppet.pose.x + 7 - 14 * (1 - v), 0.4 + (i % 6) * 0.65, i % 2 ? 0.9 : -0.9, 0.09, 0, { wide: 26 });
        }
        acts.mood.shake += 0.12 * pulse(u, meetAt, 0.35);
      },
      camera(u, cam, { show }) {
        // both have to be seen running: the picture follows the gap between them
        if (u > meetAt) return cam;
        const single = alone.find((x) => u >= x.a - 0.15 && u < x.b + 0.18), own = single && isLine(single.beat) ? show.part(single.beat.who) : null;
        if (own) return frame([subjectOf(own.puppet)], { size: 'medium', aspect: film.world.aspect, yaw: 0.1, lead: film.world.aspect < 1 ? 0 : Math.sign(own.x) * -0.4 });
        const subjects = show.parts.map((p) => subjectOf(p.puppet)), cap = film.world.aspect < 1 ? 2.6 : 5;
        if (love) for (const s of subjects) s.x = clamp(s.x, -cap, cap);
        return frame(subjects, { size: 'full', aspect: film.world.aspect, yaw: 0.12 * Math.sin(u * 0.6) });
      },
    });
  },
};
