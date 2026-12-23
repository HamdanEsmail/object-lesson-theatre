import { isLine } from '../../../shared/script';
import type { Shot } from '../coverage';
import { LIGHTS, mixLight } from '../light';
import type { Place } from '../performance';
import type { Piece } from './api';
import { talk } from './talk';
import { soap } from './tone';

/** The wall with the suspects, cards that are pinned down, red thread. Or a letter, read by candlelight. */
export const evidence: Piece = {
  gaps: { head: 0.9, tail: 0.7 },
  make(ctx) {
    const { film } = ctx, { world } = film, narrow = world.aspect < 1, letter = soap(ctx) || film.gentle;
    let edge = -3;
    return talk(ctx, {
      board: true, tune: film.gentle ? 'gentle' : letter ? 'soap-tension' : 'noir-office', cues: [{ t: 0.1, noise: 'sting-clue' }],
      scenery: () => (letter ? { candles: edge } : { bare: true }),
      // they stand beside the wall, so that nobody covers a card
      places(ids) {
        let x = narrow ? 0 : -0.35;
        const widths = ids.map((id) => film.actor(id)?.build.width ?? 2), all = widths.reduce((a, b) => a + b, 0);
        if (narrow) x = all / 2;
        edge = x - all - 0.55;
        return ids.map((_, i): Place => {
          const at = x - widths[i]! / 2;
          x -= widths[i]! + (narrow ? -0.1 : 0.15);
          return { x: at, z: i % 2 ? -0.5 : 0.3 };
        });
      },
      cut: (shots, { acts, show }) => shots.flatMap((s, i): Shot[] => {
        const card = acts.onBoard(s.a + 0.2);
        // first the whole wall, with everybody on it
        if (!card) return [i || letter ? s : { ...s, size: 'full', who: ['pin:wall'], to: 'medium' }];
        if (s.who.includes(card)) return [s]; // the card alone, long enough to read it
        const speaking = ctx.beats.find((b) => isLine(b.beat) && s.a > b.a - 0.4 && s.a < b.b), freed = ctx.beats.some((b) => !isLine(b.beat) && b.beat.verb === 'clear' && s.a > b.a - 0.4);
        if (freed || !speaking) return [s];
        // then whoever explains it, and the first time also the one to whom the thread runs
        const who = s.who.filter((id) => show.part(id)).slice(0, 1), whom = shots[i - 1]?.who.includes(card) ? acts.concerns(card) : null;
        const both: Shot = { ...s, size: 'medium', who: [...who, card], yaw: s.yaw * 0.4 };
        if (!whom) return [both];
        const wide: Shot = { ...both, who: [...both.who, whom] }, half = s.a + 2.1;
        return s.b - half > 1.1 ? [{ ...wide, b: half }, { ...both, a: half, via: 'glide' }] : [wide];
      }),
      dress(u) {
        const { light } = world;
        if (!letter) return void (light.lift = 0.36);
        const low = 0.5 + 0.06 * Math.sin(u * 2.3) + 0.04 * Math.sin(u * 5.1); // slow and uneven, never a flicker
        mixLight(light, LIGHTS.dark, low * 0.8, light);
        light.lift = 0.3;
        light.rimLeft = light.rimRight = [1, 0.62, 0.2, 1.3 - low * 0.6];
        light.left[3] = light.right[3] = 1.3 - low;
      },
    });
  },
};
