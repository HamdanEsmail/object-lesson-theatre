import { ease, pulse, ramp } from '../math';
import { DESK } from '../sets/furniture';
import { lineUp } from '../performance';
import type { Piece, PieceContext } from './api';
import { lastLine, present, talk } from './talk';
import { soap, tuneOf } from './tone';

/** At the desk of the office one sees them from the chest up; short ones sit on something that nobody sees. */
export const atDesk = (ctx: PieceContext) => (ids: string[]) => lineUp(ctx.film, ids, 0.75).map((p, i) => {
  const build = ctx.film.actor(ids[i]!)?.build, z = Math.min(p.z, 0);
  if (!build || build.legs + build.face.y - build.face.r > DESK + 0.1) return { ...p, z, desk: true };
  return { ...p, z, desk: true, legs: 0, y: Math.min(DESK - 0.18, Math.max(0, DESK + 0.12 - (build.face.y - build.face.r))) };
});
/** The lamp and the telephone stand beside them, never in front of a face. */
export const deskSides = (ctx: PieceContext, ids: string[]): [left: number, right: number] => {
  const places = atDesk(ctx)(ids), width = (i: number) => (ctx.film.actor(ids.at(i)!)?.build.width ?? 2) / 2;
  return ids.length ? [places[0]!.x - width(0) - 0.8, places.at(-1)!.x + width(-1) + 0.75] : [-3, 3];
};

/** The villa in the evening, or the office with its desk: somebody has a problem. */
export const meet: Piece = {
  gaps: { head: 0.8, tail: 0.6 },
  make(ctx) {
    if (soap(ctx) || ctx.film.gentle) return talk(ctx, { tune: tuneOf(ctx, false) });
    // a paper that pops up needs the place of the lamp
    const props = ctx.beats.some(({ beat }) => beat.k === 'move' && ['show', 'fx', 'enter', 'give'].includes(beat.verb) && beat.args.some((a) => ctx.film.header.papers.some((p) => p.id === a)));
    const cast = present(ctx), [, reading] = deskSides(ctx, cast);
    return talk(ctx, { cast, tune: tuneOf(ctx, false), places: atDesk(ctx), scenery: () => (props ? { desk: true } : { desk: true, reading }) });
  },
};

/** Face to face. With every line the camera comes closer and the picture leans more; at the end they are nose to nose. */
export const quarrel: Piece = {
  gaps: { head: 0.5, tail: 1.1 },
  make(ctx) {
    const lines = ctx.beats.filter((b) => b.beat.k === 'line'), end = lastLine(ctx)?.b ?? Infinity, { film } = ctx;
    const office = !soap(ctx) && !film.gentle;
    return talk(ctx, {
      tighten: true, tune: tuneOf(ctx, true), light: soap(ctx) ? 'red' : 'office',
      ...(office ? { places: atDesk(ctx), scenery: () => ({ desk: true }) } : {}),
      dress(u, { show, acts }) {
        const heat = lines.reduce((k, l) => k + ramp(u, l.a, 0.4), 0) / Math.max(1, lines.length);
        const middle = show.parts.reduce((sum, p) => sum + p.x, 0) / Math.max(1, show.parts.length);
        for (const { puppet: { pose }, x } of show.parts) {
          const side = Math.sign(middle - x);
          pose.x += side * 0.28 * heat;
          pose.bend += side * 0.14 * heat;
        }
        if (film.gentle) return;
        // the air between them crackles after the last word
        const q = u - end + 0.1, [a, b] = show.parts;
        acts.mood.shake += 0.09 * pulse(u, end - 0.1, 0.5);
        if (!a || !b || q < 0) return;
        const from = show.subject(a.id), to = show.subject(b.id);
        for (let i = 0; from && to && i < 9; i++) {
          const k = (i + 0.5) / 9, jag = 0.22 * Math.sin(i * 2.4 + Math.floor(u * 12) * 1.7);
          film.bits.add('spark', from.faceX + (to.faceX - from.faceX) * k, from.faceY + (to.faceY - from.faceY) * k + jag, 0.9, 0.6 * ramp(q, 0, 0.2) * (0.6 + 0.4 * Math.sin(u * 30 + i * 2)), i);
        }
      },
      camera(u, cam) {
        const i = lines.findLastIndex((l) => u >= l.a - 0.12);
        const lean = film.gentle || film.calm || i < 1 || u > end + 0.3 ? 0 : (i % 2 ? 1 : -1) * 0.05 * Math.min(3, i);
        return { ...cam, roll: (cam.roll ?? 0) + lean * ease.out(ramp(u, lines[Math.max(0, i)]?.a ?? 0, 0.3)) };
      },
    });
  },
};
