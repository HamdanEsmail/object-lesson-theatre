import { isLine } from '../../../shared/script';
import { HOLD } from '../coverage';
import { HudCard } from '../hud';
import { LIGHTS, mixLight } from '../light';
import { ease, mix, pulse, ramp } from '../math';
import { loupe } from '../props';
import { type Place, lineUp } from '../performance';
import { DOORWAY } from '../sets/door';
import type { Piece } from './api';
import { present, talk } from './talk';
import { soap } from './tone';

/** Silence. One light, and whoever has nothing to do here watches from the dark: only their eyes can be seen. In the detective film a big magnifying glass comes down. */
export const proof: Piece = {
  gaps: { head: 1, tail: 0.6 },
  make(ctx) {
    const { film, beats } = ctx, { world } = film, narrow = world.aspect < 1, stars = present(ctx);
    const watching = film.gentle ? [] : film.header.cast.map((r) => r.id).filter((id) => film.actor(id) && !stars.includes(id)).slice(0, Math.max(0, (narrow ? 4 : 6) - stars.length));
    const glass = !soap(ctx) && !film.gentle ? new HudCard(world, loupe(), 690) : null;
    const onPaper = beats.some(({ beat }) => !isLine(beat) && ['fx', 'show'].includes(beat.verb) && !film.actor(beat.args[0] ?? ''));
    const great = beats.find(({ beat }) => !isLine(beat) && beat.big), hit = great ? great.a + HOLD : Infinity;
    // Whoever has just put out the lamp wants to see what happens in the dark.
    const lamps = beats.some(({ beat, a }) => !isLine(beat) && beat.verb === 'light' && a < hit);
    const speaks = beats.find((b) => isLine(b.beat))?.a ?? Infinity;
    return talk(ctx, {
      cast: [...stars, ...watching], light: film.gentle ? 'gentle' : soap(ctx) ? 'red' : 'cold', tune: null, cues: [{ t: 0.15, noise: 'lamp' }],
      places(ids) {
        // a paper to which it happens gets the middle; whoever holds it steps aside
        const front = lineUp(film, ids.slice(0, stars.length)), edge = Math.max(...front.map((p, i) => p.x + (film.actor(ids[i]!)?.build.width ?? 2) / 2));
        if (onPaper && !narrow) for (const p of front) p.x -= edge + 1.9;
        // to the left and right of them, so that nobody looks over a shoulder in a picture that is not about them
        const back = watching.map((_, i): Place => ({ x: (i % 2 ? -1 : 1) * (Math.max(1.2, edge) + 0.9 + 2.1 * Math.floor(i / 2)), z: DOORWAY.z + 1.2 + (i % 2) * 0.3 }));
        return [...front, ...back];
      },
      cut: (shots) => shots.map((s) => ({ ...s, who: s.who.filter((id) => !watching.includes(id)).length ? s.who.filter((id) => !watching.includes(id)) : stars })),
      dress(u, { show, acts }) {
        const part = show.part(ctx.scene.opts.who ?? '') ?? show.parts[0], { light } = world;
        const told = ramp(u, speaks - 0.3, 0.5);
        mixLight(light, LIGHTS.dark, 0.6 - 0.35 * told, light);
        light.lift = 0.34 + 0.1 * told;
        // when it has happened, the whole room is lit by it
        const after = lamps ? 0 : ramp(u, hit, 0.1) * (1 - ramp(u, hit + 1.5, 0.8));
        if (after > 0) mixLight(light, LIGHTS.gold, 0.8 * after, light);
        // the light stands on the one to whom it happens, and goes over to whoever speaks
        const line = beats.findLast((b) => isLine(b.beat) && u > b.a - 0.12)?.beat, lit = (line && isLine(line) ? show.part(line.who) : null) ?? part;
        acts.mood.spot ??= { x: lit?.x ?? 0, y: 1.6, z: 0, k: ramp(u, 0.15, 0.2) };
        for (const id of watching) {
          const pose = show.part(id)?.puppet.pose;
          if (pose) pose.shade = 0.96;
        }
        if (!glass) return;
        // It swings in, looks closely at whoever begins to talk, and goes.
        const k = ramp(u, 0.2, 0.6, ease.back) * (1 - ramp(u, Math.min(speaks + 0.8, hit - 1.1), 0.4, ease.in));
        glass.set({ x: mix(1.6, 0.5, k) + 0.008 * Math.sin(u * 1.3), y: mix(1.5, 0.52, k) + 0.01 * Math.sin(u * 1.7), w: narrow ? 1.95 : 1.4, tall: 2.12, k: 1 + 0.05 * pulse(u, 1, 0.3), rz: 0.05 * (1 - k), alpha: k > 0.01 ? 1 : 0 });
      },
    });
  },
};
