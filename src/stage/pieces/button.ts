import { type Subject, frame, project } from '../camera';
import { LIGHTS, mixLight } from '../light';
import { clamp, ease, mix, pulse, ramp } from '../math';
import { atDesk, deskSides } from './meet';
import type { Piece } from './api';
import { lastLine, present, talk } from './talk';
import { soap, tuneOf } from './tone';

/** The last laugh. The picture closes like an eye around whoever has it; they look at us, and it shuts. In the office the telephone rings again. */
export const button: Piece = {
  gaps: { head: 0.5, tail: 2.9 },
  make(ctx) {
    const { film, length } = ctx, { world } = film, office = !soap(ctx) && !film.gentle, last = lastLine(ctx);
    // whoever falls, flies or is locked up needs the whole floor: no desk, no telephone
    const falls = ctx.beats.some((b) => b.beat.k === 'move' && ['faint', 'kneel', 'leave', 'push', 'arrest'].includes(b.beat.verb));
    const from = length - 2.2, call = (last?.b ?? 0) + 0.35, desk = office && !falls, phone = deskSides(ctx, present(ctx))[0];
    const ringing = (u: number) => (u > call && u < from + 0.5 && (u - call) % 1.1 < 0.75 ? 1 : 0);
    return talk(ctx, {
      tune: tuneOf(ctx, false),
      cues: [...(film.gentle ? [] : [{ t: length - 1.9, noise: 'laugh' as const }]), ...(desk ? [{ t: call, noise: 'phone' as const }] : [])],
      ...(desk ? { places: atDesk(ctx) } : {}),
      scenery: (u) => (desk ? { desk: true, phone: { x: phone, ring: ringing(u) } } : {}),
      dress(u, { show }) {
        const mask = show.part(last?.line.who ?? '')?.puppet.pose.mask;
        if (desk && u > call && u < from) show.attention = { x: phone, y: 1.4, k: ramp(u, call, 0.2) };
        if (!mask || u < from) return;
        // one long look at the audience, and a wink
        const k = ramp(u, from, 0.3);
        mask.lookX = mix(mask.lookX, 0, k);
        mask.lookY = mix(mask.lookY, 0, k);
        mask.skew = Math.max(mask.skew, 0.9 * k);
      },
      camera(u, cam, { show }) {
        const face: Subject | null = show.subject(last?.line.who ?? '');
        if (!face || u < from) return cam;
        const near = frame([face], { size: 'medium', aspect: world.aspect, tall: world.size.h });
        const [x, y] = project(near, world.aspect, [face.faceX, face.faceY, face.z]);
        world.lens.iris = clamp(0.62 * ramp(u, from, 0.55, ease.out) + 0.38 * ramp(u, length - 0.45, 0.32, ease.in) - 0.03 * pulse(u, from + 0.5, 0.3));
        world.lens.eye = [x * 2 - 1, 1 - y * 2];
        mixLight(world.light, LIGHTS.day, 0.25, world.light);
        return near;
      },
    });
  },
};
