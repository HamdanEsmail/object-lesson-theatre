import { LIGHTS, mixLight } from '../light';
import { clamp, hash, ramp } from '../math';
import { atDesk } from './meet';
import type { Piece } from './api';
import { present, talk } from './talk';
import { tuneOf } from './tone';

/** One lamp swings above the suspect, everything else is dark, and the suspect sweats. */
export const grill: Piece = {
  gaps: { head: 0.9, tail: 0.6 },
  make(ctx) {
    const { film } = ctx, who = ctx.scene.opts.who ?? present(ctx)[0] ?? '', narrow = film.world.aspect < 1;
    const others = present(ctx).filter((id) => id !== who), ids = [others[0], who, ...others.slice(1, 3)].filter((id): id is string => !!id);
    const swing = (u: number) => 0.15 * Math.sin(u * 1.9) * (0.55 + 0.45 * Math.exp(-u * 0.2));
    return talk(ctx, {
      cast: ids, light: 'office', tune: tuneOf(ctx, true), cues: [{ t: 0.35, noise: 'lamp' }], places: atDesk(ctx), headroom: narrow ? 1.2 : 0.75,
      scenery(u, { show }) {
        const head = show.subject(who);
        return { desk: true, lamp: { x: (head?.faceX ?? 0) - 9 * Math.sin(swing(u)) * 0.06, y: (show.part(who)?.puppet.tall ?? 2.5) + (show.part(who)?.y ?? 0) + (show.part(who)?.puppet.hat ?? 0) + 1.05, swing: swing(u), k: ramp(u, 0.35, 0.12) } };
      },
      dress(u, { show, acts }) {
        const part = show.part(who), { light } = film.world, on = ramp(u, 0.35, 0.12);
        mixLight(light, LIGHTS.dark, 0.72 - 0.3 * on, light);
        light.lift = 0.12 + 0.2 * on;
        const over = 9 * Math.sin(swing(u)), head = show.subject(who);
        acts.mood.spot ??= { x: (head?.faceX ?? 0) + over * 0.35, y: head?.faceY ?? 1.6, z: 0, k: 0.95 * on };
        if (!part || !head) return;
        const { pose } = part.puppet, fear = ramp(u, 1.1, 1.5);
        pose.mask.sweat = Math.max(pose.mask.sweat, fear);
        pose.squash += 0.03 * fear * Math.sin(u * 23) * 0.4;
        for (let i = 0; i < 6; i++) {
          const v = (u * 0.7 + hash(i)) % 1, side = i % 2 ? 1 : -1;
          film.bits.add('drop', head.faceX + side * head.faceR * (0.95 + 0.7 * v), head.faceY + head.faceR * (0.9 + 0.5 * v - 1.9 * v * v), 0.5, 0.3 * fear * clamp((1 - v) * 4), -side * 0.7 * (1 - v));
        }
      },
    });
  },
};
