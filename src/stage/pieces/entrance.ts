import type { Cue } from '../api';
import { type ShotSize, type Subject, between, frame } from '../camera';
import { LIGHTS, mixLight } from '../light';
import { ease, mix, pulse, ramp } from '../math';
import { subjectOf } from '../performance';
import { DOORWAY } from '../sets/door';
import type { Piece } from './api';
import { present, talk } from './talk';
import { soap, tuneOf } from './tone';

/** The storm rattles at the doors; they fly open; three jumps closer to the face. In the office: steps, a shape on the glass, a knock. */
const SOAP = { opens: 0.95, long: 0.3, jumps: [1.6, 2, 2.4], lit: 2.25, over: 3.1 };
const NOIR = { opens: 1.75, long: 0.75, jumps: [2.55, 9, 9], lit: 2.7, over: 3.7 };

export const entrance: Piece = {
  gaps: { head: 3.8, tail: 0.7 },
  make(ctx) {
    const { film } = ctx, who = ctx.scene.opts.who ?? '', drama = soap(ctx), T = drama ? SOAP : NOIR;
    const others = present(ctx).filter((id) => id !== who), ids = [...others.slice(0, 3), who], { aspect } = film.world;
    const actor = film.actor(who), size = actor ? Math.min(1.1, DOORWAY.w / actor.build.width, (DOORWAY.h - 0.4) / (actor.tall + actor.hat)) : 1;
    // A shadow on the glass is larger than the one who throws it.
    const shadow = actor ? Math.min(1.7, 2.6 / actor.build.width, 4.5 / (actor.tall + actor.hat)) : 1;
    const doorway: Subject = { x: 0, z: DOORWAY.z, half: aspect < 1 ? 2.1 : 3.4, feet: 0, top: 5.4, faceX: 0, faceY: 2.6, faceR: 1.4 };
    const cues: Cue[] = drama
      ? [{ t: 0.1, noise: 'thunder' }, { t: T.opens, noise: 'door' }, { t: T.opens + 0.1, noise: 'thunder' }, ...T.jumps.map((t, i): Cue => ({ t, noise: i ? 'whoosh' : 'sting-shock' }))]
      : [{ t: 0.15, noise: 'step' }, { t: 0.55, noise: 'step' }, { t: 0.95, noise: 'step' }, { t: 1.25, noise: 'knock' }, { t: T.opens, noise: 'door' }, { t: T.jumps[0]!, noise: 'sting-shock' }];
    const open = (u: number) => ramp(u, T.opens, T.long, drama ? ease.back : ease.out);
    const bolt = (u: number) => (drama ? [0.1, T.opens + 0.05, 2.0] : [0.1]).reduce((k, t) => Math.max(k, u < t ? 0 : Math.exp(-(u - t) * 5)), 0);
    return talk(ctx, {
      cast: ids, light: film.gentle ? 'gentle' : drama ? 'storm' : 'office', tune: tuneOf(ctx, true), cues,
      scenery: (u) => ({ door: u < T.over ? open(u) : drama ? 1 : 0, storm: Math.max(bolt(u), 0) }),
      dress(u, { show, acts, measuring }) {
        const part = show.part(who), { light } = film.world;
        if (!part || u >= T.over) return;
        const { pose } = part.puppet, near = ramp(u, 0, T.opens, ease.line), dark = 1 - ramp(u, T.lit, 0.3);
        pose.x = 0;
        pose.z = DOORWAY.z + 0.75 * ramp(u, T.opens + 0.1, 0.8);
        pose.y = 0;
        pose.scale = drama ? size : mix(shadow * mix(0.72, 1, near), size, ramp(u, T.opens - 0.05, 0.4)); // it grows with every step
        if (!drama && actor) pose.y = Math.max(0, 4.15 - (actor.tall + actor.hat) * pose.scale) * (1 - ramp(u, T.opens - 0.1, 0.3)); // so that it stands in the glass
        pose.hidden = drama && u < T.opens - 0.15;
        pose.shade = dark;
        pose.face = drama || u > T.opens ? 1 : 0;
        if (!drama && u < 1.05) pose.step = u * 8;
        pose.swing += 0.9 * pulse(u, T.opens, 1.4);
        // everybody else is only an outline: the light is for the newcomer
        for (const p of show.parts) {
          if (p === part) continue;
          p.puppet.pose.shade = 0.8 * dark;
          p.puppet.pose.hidden = aspect < 1; // an upright picture has only room for the door
          p.puppet.pose.ry += Math.sign(-p.x || 1) * 0.5;
          if (!measuring) p.puppet.pose.x = u < T.jumps[0]! ? Math.sign(p.x - 0.01) * (2.6 + show.parts.indexOf(p) * 0.4) : Math.sign(p.x - 0.01) * 9;
        }
        mixLight(light, LIGHTS.dark, dark * 0.6, light);
        light.rimLeft = drama ? [0.75, 0.7, 1, 1.6 * dark + 0.6] : [1, 0.75, 0.35, 1.5 * dark + 0.5];
        light.rimRight = drama ? [0.75, 0.7, 1, 1.6 * dark + 0.6] : [1, 0.75, 0.35, 1.5 * dark + 0.5];
        if (!film.calm) acts.mood.flash = Math.max(acts.mood.flash, drama ? 0.3 * bolt(u) : 0);
        acts.mood.shake += (drama ? 0.12 : 0.03) * pulse(u, T.opens, 0.45) + 0.03 * pulse(u, drama ? 0.3 : 1.25, 0.4);
        show.attention = { x: 0, y: 2.4, k: 1 };
      },
      camera(u, cam, { show }) {
        const puppet = show.part(who)?.puppet;
        if (!puppet || u >= T.over) return cam;
        const start = frame([doorway], { size: 'full', aspect, push: ramp(u, 0, T.opens + 0.5, ease.line) });
        if (u < T.jumps[0]!) return start;
        const shot = (to: ShotSize) => frame([subjectOf(puppet)], { size: to, aspect, yaw: 0.06, push: ramp(u, T.jumps[0]!, 1.5, ease.line) });
        if (film.calm || film.gentle) return between(start, shot('close'), ramp(u, T.jumps[0]!, 1.2, ease.soft));
        return shot(!drama ? 'medium' : u < T.jumps[1]! ? 'medium' : u < T.jumps[2]! ? 'close' : 'tight');
      },
    });
  },
};
