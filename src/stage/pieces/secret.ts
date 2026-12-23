import { LIGHTS, mixLight } from '../light';
import { TAU, ease, hash, ramp } from '../math';
import type { Piece } from './api';
import { present, talk } from './talk';
import { soap, tuneOf } from './tone';

/** Alone. Soap: a spotlight, petals, and hearts. Detective: at the window, bars of light through the blinds. */
export const secret: Piece = {
  gaps: { head: 1.2, tail: 1 },
  make(ctx) {
    const who = ctx.scene.opts.who ?? present(ctx)[0] ?? '', { film } = ctx, { world } = film, love = soap(ctx);
    return talk(ctx, {
      cast: [who], light: film.gentle ? 'gentle' : love ? 'red' : 'cold', tighten: true, tune: tuneOf(ctx, false),
      places: () => [{ x: love || film.gentle ? 0 : -2.6, z: 0 }],
      dress(u, { acts, show }) {
        const { light } = world, pose = show.parts[0]?.puppet.pose;
        mixLight(light, LIGHTS.dark, film.gentle ? 0.35 : love ? 0.5 : 0.25, light);
        if (love || film.gentle) acts.mood.spot = { x: 0, y: 1.6, z: 0, k: ramp(u, 0.2, 0.5) };
        if (film.gentle || !pose) return;
        if (!love) {
          world.bars = 0.6 * ramp(u, 0.1, 0.8);
          light.lift = 0.5;
          light.rimLeft = [1, 0.35, 0.6, 1.3];
          pose.ry -= 0.12;
          for (let i = 0; i < 7; i++) {
            const v = (u * 0.13 + i / 7) % 1; // smoke of a thought
            film.bits.add('puff', pose.x + 1.5 + 0.35 * Math.sin(v * 6 + i), 1.6 + v * 3.2, 0.4, (0.6 + v * 1.5) * Math.sin(Math.PI * v), i);
          }
          return;
        }
        film.petals.mesh.visible = true;
        film.petals.draw(u + 4);
        for (let i = 0; i < 6; i++) {
          const v = (u * 0.22 + hash(i)) % 1, a = (i / 6) * TAU;
          film.bits.add('heart', Math.cos(a) * 1.9 + 0.2 * Math.sin(u * 2 + i), 1.2 + v * 3.2, 0.5 * Math.sin(a), 0.42 * Math.sin(Math.PI * v) * ramp(u, 0.8, 0.6), 0.2 * Math.sin(u * 2 + i));
        }
      },
      camera: (u, cam) => ({ ...cam, roll: love || film.gentle ? 0 : 0.045 * ramp(u, 0, 2, ease.soft) }),
    });
  },
};
