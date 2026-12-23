import type { Line } from '@shared/types';
import type { Cam, Cue } from '../api';
import { starText } from '../cards';
import { parse } from '../colour';
import { averageOf } from '../cut';
import { frame } from '../camera';
import { HudCard } from '../hud';
import { policeFile } from '../police-file';
import { LIGHTS, mixLight } from '../light';
import { clamp, ease, hash, pulse, ramp } from '../math';
import { Performance, subjectOf } from '../performance';
import { burst } from '../sets/burst';
import { poseOf } from '../character';
import type { Piece } from './api';

/** Things on a table are mostly brown and white, so the light behind them brings the colour. */
const VELVETS = ['#e02a5f', '#0f9aa8', '#7a35c8', '#f0a01c', '#2f7fd8', '#d8431f'];

/**
 * One card for each star: they jump into the light, take a pose, and the narrator says who they are. In a detective case
 * they stand before the wall of the police, a camera flashes, and their file drops beside them.
 */
export const stars: Piece = {
  gaps: { head: 0.55, tail: 0.6 },
  make(ctx) {
    const { film, beats, length } = ctx, { world } = film;
    const police = film.kind === 'detective' && !film.gentle, FLASH = 0.95;
    const things = new Map(film.table.things.map((t) => [t.id, t]));
    // The narrator reads one line for each role, in the order of the cast.
    const cards = film.header.cast.slice(0, beats.length).flatMap((role, i) => {
      const actor = film.actor(role.id), beat = beats[i]!;
      if (!actor) return [];
      const thing = things.get(role.body);
      const set = police ? null : burst(film.gentle ? averageOf(actor.material.map!.image as HTMLCanvasElement, 0.5, 0.5, 0.2) : parse(VELVETS[i % VELVETS.length]!), !film.gentle);
      if (set) film.hang(set.group);
      const as = thing ? `The ${thing.name}` : `A paper ${film.header.papers.find((p) => `paper:${p.id}` === role.body)?.label ?? role.body.replace('paper:', '')}`;
      return [{ role, set, beat, words: new HudCard(world, police ? policeFile(i + 1, as, role.name, role.part) : starText(as, role.name, role.part, film.kind)), show: new Performance(ctx, [role.id], [{ x: 0, z: 0 }], (id) => poseOf(film, id)), a: i ? beat.a - 0.5 : 0, line: beat.beat as Line }];
    });
    const cues: Cue[] = cards.flatMap(({ a }): Cue[] => [{ t: a, noise: 'whoosh' }, { t: a + 0.42, noise: 'pop' }, ...(police ? [{ t: a + FLASH, noise: 'click' as const }] : [])]);
    return {
      cues,
      draw(u): Cam {
        const i = Math.max(0, cards.findLastIndex((c) => u >= c.a)), card = cards[i];
        if (!card) return { p: [0, 2, 9], l: [0, 2, 0], f: 30 };
        const { show, set, words, a } = card, end = cards[i + 1]?.a ?? length, q = u - a, narrow = world.aspect < 1, side = i % 2 ? 1 : -1;
        if (set) {
          set.group.visible = true;
          set.draw(u, { storm: 0 });
        } else film.set('lineup').draw(u);
        show.attention = null;
        show.pose(u);
        const { puppet } = show.parts[0]!, { pose } = puppet;
        const land = 0.42;
        pose.y += 5 * (1 - ramp(q, 0.05, land - 0.05, ease.in));
        pose.squash += 0.24 * pulse(q, land, 0.24) - 0.1 * pulse(q, land + 0.24, 0.24);
        pose.ry += side * -0.16 + 0.5 * pulse(q, land + 0.35, 0.8) * (hash(i) > 0.5 ? 1 : -1);
        show.draw(u);
        const s = { ...subjectOf(puppet), feet: 0, x: 0, top: puppet.tall + puppet.hat };
        let cam: Cam;
        if (narrow) {
          s.top *= police ? 2 : 1.75;
          cam = frame([s], { size: 'full', aspect: world.aspect, push: clamp(q / (end - a)) });
        } else cam = frame([s], { size: 'full', aspect: world.aspect, push: clamp(q / (end - a)), lead: side });
        const k = police ? 1 : ramp(q, 0.5, 0.35, ease.back), drop = police ? 1.3 * (1 - ramp(q, 0.5, 0.4, ease.back)) : 0;
        words.set({ x: narrow ? 0.5 : side < 0 ? 0.3 : 0.7, y: (narrow ? (police ? 0.225 : 0.24) : 0.44) + 0.004 * Math.sin(u * 2) - drop, w: narrow ? 0.88 : 0.47, tall: narrow ? 0.4 : 0.68, k, rz: -0.03 });
        mixLight(LIGHTS.burst, LIGHTS.burst, 0, world.light);
        world.lens.vignette = world.light.vignette;
        // a short white wipe between two cards, or the lamp of the photographer
        const lamp = police ? 0.75 * Math.exp(-Math.max(0, q - FLASH) * 6) * (q > FLASH ? 1 : 0) : i ? 0.35 * (1 - ramp(q, 0, 0.18)) : 0;
        world.lens.flash = film.calm ? 0 : lamp;
        film.front.draw(u, 0, 1 - ramp(u, 0, 0.5));
        return cam;
      },
    };
  },
};
