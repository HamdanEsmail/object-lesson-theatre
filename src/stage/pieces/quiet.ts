import type { Cam } from '../api';
import { frame } from '../camera';
import { LIGHTS, mixLight } from '../light';
import { ease, ramp } from '../math';
import { type Place, Performance, lineUp, subjectOf } from '../performance';
import type { PieceContext, Staging } from './api';
import { talk } from './talk';

/**
 * The set pieces of a gentle film. Somebody has asked why their cat had to die: nobody jumps, nothing rains from the
 * ceiling, no fanfare. Those who play sit side by side in one quiet light.
 */
export const seated = (ctx: PieceContext, ids: readonly string[]): Place[] => lineUp(ctx.film, ids, 0.35).map((p) => ({ ...p, z: 0, legs: 0 }));

/** Who is who: they sit together, and a small tag appears before each of them while the narrator says their name. */
export function quietStars(ctx: PieceContext): Staging {
  const { film, beats, length } = ctx, { world } = film, narrow = world.aspect < 1;
  const cast = film.header.cast.filter((r) => film.actor(r.id)).slice(0, narrow ? 3 : 5), ids = cast.map((r) => r.id);
  const show = new Performance(ctx, ids, seated(ctx, ids), () => 'calm');
  const tags = cast.map((role, i) => {
    const tag = film.label(role.name);
    film.hang(tag.group);
    return { tag, a: beats[i]?.a ?? beats.at(-1)?.a ?? 0 };
  });
  // long names next to each other get smaller, and nobody's name is cut off by the edge of the picture
  const room = show.parts.slice(1).map((p, i) => (p.x - show.parts[i]!.x) / ((tags[i]!.tag.w + tags[i + 1]!.tag.w) / 2 + 0.12));
  const size = Math.min(0.95, ...room);
  return {
    cues: [{ t: 0, tune: 'gentle' }],
    draw(u): Cam {
      film.set(film.kind === 'soap' ? 'villa' : 'office').draw(u, { closed: true });
      show.attention = null;
      show.pose(u);
      // they look at each other now and then, not into the lens like stars
      show.parts.forEach(({ x, puppet: { pose } }) => {
        pose.mask.lookX = x > 0 ? -0.45 : 0.45;
        pose.mask.open *= 0.86;
      });
      show.draw(u);
      const all = show.parts.map((p, i) => {
        const s = subjectOf(p.puppet);
        return { ...s, x: p.x, half: Math.max(s.half, (tags[i]!.tag.w / 2) * size + 0.1) };
      });
      show.parts.forEach((p, i) => {
        const { tag, a } = tags[i]!, k = ramp(u, a, 0.8, ease.soft);
        tag.set({ x: p.x, y: 0.2 + 0.1 * k, z: 1.5, k: size, alpha: k });
      });
      mixLight(LIGHTS.gentle, LIGHTS.dark, 0.12, world.light);
      world.lens.vignette = 0.42;
      film.front.draw(u, 0, 1 - ramp(u, 0, 0.8));
      return frame(all, { size: 'full', aspect: world.aspect, push: ramp(u, 0, length) });
    },
  };
}

/** The last words, and then the light goes down slowly. */
export function quietEnd(ctx: PieceContext): Staging {
  const { film, length } = ctx, { lens } = film.world;
  const ids = film.header.cast.map((r) => r.id).filter((id) => film.actor(id)).slice(0, film.world.aspect < 1 ? 3 : 5);
  return talk(ctx, {
    cast: ids, places: () => seated(ctx, ids), tune: 'gentle',
    // Everybody to the end: nobody is left alone in the dark.
    cut: (shots) => [...shots.filter((s) => s.a < length - 5), { a: length - 5, b: length, size: 'full', who: ids, yaw: 0, via: 'glide' }],
    dress: (u) => (lens.fade = Math.max(lens.fade, ramp(u, length - 4, 3.7, ease.soft))),
  });
}
