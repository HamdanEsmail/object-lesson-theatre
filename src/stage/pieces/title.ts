import type { Cam, Cue } from '../api';
import { ribbon, titleLines } from '../cards';
import { frame } from '../camera';
import { HudCard } from '../hud';
import { LIGHTS, mixLight } from '../light';
import { ease, hash, pulse, ramp } from '../math';
import { Performance, lineUp, subjectOf } from '../performance';
import { poseOf } from '../character';
import type { Piece } from './api';
import { seated } from './quiet';

/** The curtain opens on the whole cast; the title lands on it word by word. */
export const title: Piece = {
  gaps: { head: 1.7, tail: 2.2 },
  make(ctx) {
    const { film, length } = ctx, { world, header, kind } = film;
    const narrow = world.aspect < 1;
    const ids = header.cast.map((r) => r.id).slice(0, narrow ? 3 : 5);
    const show = new Performance(ctx, ids, film.gentle ? seated(ctx, ids) : lineUp(film, ids, 0.3), (id) => poseOf(film, id));
    const words = titleLines(header.title, film.gentle ? 'gentle' : kind).map((c, i) => new HudCard(world, c, 720 + i));
    // On an upright phone the subtitle under the stage says the same in larger letters; on a wide screen there is none here.
    const line = narrow ? null : new HudCard(world, ribbon(header.tagline, kind), 730);
    const lit = LIGHTS[film.gentle ? 'gentle' : kind === 'soap' ? 'warm' : 'office'];
    const land = words.map((_, i) => 0.95 + i * 0.42);
    const cues: Cue[] = [
      { t: 0, tune: film.gentle ? 'gentle' : kind === 'soap' ? 'soap-theme' : 'noir-theme' }, { t: 0.1, noise: 'curtain' },
      ...(film.gentle ? [] : [...land.map((t): Cue => ({ t: t + 0.12, noise: 'stamp' })), { t: land.at(-1)! + 0.5, noise: 'tada' as const }]),
    ];
    return {
      cues,
      draw(u): Cam {
        film.set(kind === 'soap' ? 'villa' : 'office').draw(u, { closed: true });
        show.attention = null;
        show.pose(u);
        let shake = 0;
        if (!film.gentle) for (const t of land) shake += 0.12 * pulse(u, t + 0.12, 0.3);
        if (!film.gentle) show.parts.forEach(({ puppet: { pose } }, i) => {
          // the title lands and everybody jumps
          for (const t of land) pose.y += 0.3 * pulse(u, t + 0.14 + i * 0.03, 0.34);
          pose.ry += 0.1 * Math.sin(u * 1.4 + i);
        });
        show.draw(u);
        const all = show.parts.map((p) => ({ ...subjectOf(p.puppet), feet: 0, x: p.x, top: p.puppet.tall + p.puppet.hat }));
        // the actors get the lower half, the words the upper one
        const top = Math.max(3, ...all.map((s) => s.top));
        for (const s of all) s.top = top * (narrow ? 1.8 : 1.36);
        const near = frame(all, { size: 'full', aspect: world.aspect * (narrow ? 0.88 : 0.84), push: ramp(u, 0, length), yaw: 0.06 * Math.sin(u * 0.4) });
        // nobody needs so much floor under a title
        const lift = narrow ? 0 : 0.095 * (near.p[2] - near.l[2]);
        const cam: Cam = { ...near, p: [near.p[0], near.p[1] + lift, near.p[2]], l: [near.l[0], near.l[1] + lift, near.l[2]] };
        words.forEach((card, i) => {
          const k = film.gentle ? ramp(u, land[i]!, 1.1, ease.soft) : ramp(u, land[i]!, 0.16, ease.in);
          const y = narrow ? 0.2 + i * 0.105 : 0.185 + i * 0.155;
          card.set({
            x: 0.5 + (i ? 0.02 : -0.02), y, w: narrow ? 0.88 : 0.62, tall: narrow ? 0.12 : 0.19, alpha: k,
            k: film.gentle ? 0.86 : (3 - 2 * k) * (1 + 0.1 * pulse(u, land[i]! + 0.16, 0.24)) * (1 + 0.012 * Math.sin(u * 2 + i)), rz: film.gentle ? 0 : 0.045,
          });
        });
        const under = land.at(-1)! + 0.45;
        line?.set({ x: 0.5, y: 0.175 + words.length * 0.143, w: 0.7, tall: 0.092, alpha: ramp(u, under, 0.3), k: ramp(u, under, 0.4, ease.back) });
        mixLight(lit, LIGHTS.day, kind === 'detective' && !film.gentle ? 0.28 : 0, world.light); // the first picture of all has to be bright enough for a phone in the sun
        // the neon tube flickers on, two short winks only
        if (!film.calm && kind === 'detective' && u < 1.4) world.light.ambient[3] *= hash(Math.floor(u * 5)) > 0.4 ? 1 : 0.8;
        world.lens.vignette = world.light.vignette;
        film.front.draw(u, 1 - ramp(u, 0.15, 1.1, ease.soft), 1);
        return shake > 0.002 && !film.calm ? { ...cam, p: [cam.p[0], cam.p[1] + shake * Math.sin(u * 60), cam.p[2]] } : cam;
      },
    };
  },
};
