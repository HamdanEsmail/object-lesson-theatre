import { type Subject, frame } from '../camera';
import { clamp, ease, pulse, ramp } from '../math';
import { subjectOf } from '../performance';
import { both } from '../puppet/pose';
import type { Piece } from './api';
import { talk } from './talk';
import { soap } from './tone';

/** Slow motion: the two of them run towards each other, or one runs and one follows. */
export const run: Piece = {
  gaps: { head: 1.1, tail: 2.6 },
  make(ctx) {
    const { a = '', b = '' } = ctx.scene.opts, { film, length } = ctx;
    const love = soap(ctx), meetAt = length - 1.6;
    const width = (id: string) => film.actor(id)?.build.width ?? 1.5;
    const near = (width(a) + width(b)) / 4 - 0.05;
    return talk(ctx, {
      cast: [a, b].filter(Boolean), light: love ? 'gold' : 'cold', tune: film.gentle ? 'gentle' : love ? 'soap-love' : 'noir-tension',
      places: () => [{ x: -near, z: 0 }, { x: near, z: 0 }],
      cues: [{ t: meetAt, noise: love ? 'sting-love' : 'thud' }],
      dress(u, { show, acts }) {
        const k = ramp(u, 0, meetAt, love ? ease.line : ease.soft), before = u < meetAt;
        show.parts.forEach(({ puppet: { pose, build } }, i) => {
          const s = i ? 1 : -1;
          // lovers come from both sides; in a chase `a` flees to the left, and `b` catches up
          pose.x += love ? s * (film.world.aspect < 1 ? 2.4 : 5.2) * (1 - k) : (i ? 4.2 : 2.6 + 0.4 * Math.sin(u * 2)) * (1 - k);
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
            film.bits.add('star', 0.9 * s * Math.min(1, q * 2), 2.6 + 0.8 * Math.min(1, q * 2), 0.8, 0.5 * (1 - ramp(q, 0.9, 0.5)), q);
          }
        });
        if (love && !film.gentle) {
          film.petals.mesh.visible = true;
          film.petals.draw(u * 0.7 + 3);
        }
        acts.mood.shake += 0.12 * pulse(u, meetAt, 0.35);
      },
      camera(u, cam, { show }) {
        // both have to be seen running: the picture follows the gap between them
        if (u > meetAt + 0.2) return cam;
        const subjects = show.parts.map((p) => subjectOf(p.puppet)), cap = film.world.aspect < 1 ? 2.6 : 5;
        if (love) for (const s of subjects) s.x = clamp(s.x, -cap, cap);
        return frame(subjects, { size: 'full', aspect: film.world.aspect, yaw: 0.12 * Math.sin(u * 0.6) });
      },
    });
  },
};
