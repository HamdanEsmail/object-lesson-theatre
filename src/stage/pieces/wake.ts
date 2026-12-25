import type { Line } from '@shared/types';
import { isLine } from '../../../shared/script';
import type { Cam, Cue } from '../api';
import { between, frame } from '../camera';
import { LIGHTS, mixLight } from '../light';
import { clamp, ease, hash, mix, pulse, ramp } from '../math';
import { Performance, lineUp, subjectOf } from '../performance';
import { blink, moodFace } from '../puppet/moods';
import { rest } from '../puppet/pose';
import type { Piece } from './api';

/** The photo stands still for a moment before the first eye opens. */
const STILL = 0.7;
/** How long the table takes to become a theatre. */
const FOLD = 2.7;

/**
 * Still in the photo. One after the other they open their eyes and get up; the first ones complain. Then the back half of
 * the photo folds up, everybody hops to the front, and costumes, legs and curtain fall into place.
 */
export const wake: Piece = {
  gaps: { head: 3.1, tail: FOLD + 0.3 },
  make(ctx) {
    const { film, beats, length } = ctx, { view, world } = film;
    const spoken = beats.filter((b) => isLine(b.beat)), first = (spoken[0]?.beat as Line | undefined)?.who;
    const cast = film.header.cast.filter((r) => film.actor(r.id));
    // Those who speak have to be there; the others as far as there is room.
    const says = new Set(spoken.map((b) => (b.beat as Line).who));
    const chosen = new Set([...cast.filter((r) => says.has(r.id)), ...cast.filter((r) => !says.has(r.id))].slice(0, world.aspect < 1 ? 3 : 5));
    const ids = cast.filter((r) => chosen.has(r)).map((r) => r.id);
    const stand = lineUp(film, ids);
    const show = new Performance(ctx, ids, stand);
    const roleOf = new Map(cast.map((r) => [r.body, r.id]));
    // The one who speaks first wakes up first.
    const order = view.naps.toSorted((a, b) => Number(roleOf.get(b.thing.id) === first) - Number(roleOf.get(a.thing.id) === first) || a.x - b.x);
    const wakes = new Map(order.map((n, i) => [n, STILL + (i ? 0.75 + i * 0.22 : 0)]));
    const from = length - FOLD;
    const cues: Cue[] = [
      { t: 0, tune: 'morning' }, ...[...wakes.values()].map((t): Cue => ({ t, noise: 'pop', gain: 0.6 })),
      { t: from, noise: 'fold' }, { t: from + 0.9, noise: 'whoosh' }, { t: from + 1.7, noise: 'boing' }, { t: length - 0.7, noise: 'curtain' },
    ];
    return {
      cues,
      draw(u): Cam {
        const fold = ramp(u, from, 1.5), cam = { above: view.above(), chair: view.chair(ramp(u, 2, 6)) };
        view.draw(1 - ramp(u, STILL - 0.25, 0.3), fold);
        show.attention = null;
        show.pose(u);
        for (const [nap, t] of wakes) {
          const { puppet } = nap, p = puppet.pose, role = roleOf.get(nap.thing.id), part = role ? show.part(role) : undefined;
          if (!part) {
            rest(p, puppet.build);
            moodFace('calm', p.mask);
            p.mask.lookX = 0.5 * Math.sin((Math.floor(u * 5 + nap.x) / 5) * 0.9 + nap.x); // seven faces: not all of them in every picture
            p.squash += 0.014 * Math.sin(u * 2.2 + nap.z);
          }
          const { x, z, rx, ry, rz, scale, bend } = p;
          // Only those who have something to say get up; the others just look. So nobody stands in front of anybody.
          const talks = part && part.lines.length > 0;
          const rise = part === show.part(first ?? '') ? t + 0.42 : Math.max(t + 0.42, (part?.lines[0]?.timed.a ?? 0) - 0.75);
          const up = talks ? ramp(u, rise, 0.5, ease.back) : 0;
          view.place(nap, p, up, ramp(u, t, 0.28, ease.back));
          p.mask.open = mix(0, p.mask.open, ramp(u, t + 0.16, 0.16)) * blink(u - t + 2, nap.x);
          if (up < 0.4) p.mask.mouth = 0;
          const hop = from + 0.75 + (part ? show.parts.indexOf(part) * 0.13 : 0), k = ramp(u, hop, 0.55, ease.soft);
          if (k <= 0) continue;
          if (part) {
            // off the table, onto the stage, into the costume
            const on = ramp(u, hop + 0.3, 0.4, ease.back);
            Object.assign(p, {
              x: mix(p.x, x, k), z: mix(p.z, z, k), y: 1.5 * Math.sin(Math.PI * k), rx: mix(p.rx, rx, k), ry: ry * k, rz, bend, scale: mix(p.scale, scale, k),
              legs: Math.max(0, on), kit: Math.max(0, on), squash: p.squash + 0.16 * pulse(u, hop + 0.55, 0.26) - 0.1 * pulse(u, hop, 0.5),
            });
          } else {
            const away = hash(nap.x) > 0.5 ? 1 : -1;
            p.x += away * 14 * k;
            p.y += 1.2 * Math.sin(Math.PI * k);
            p.hidden = k >= 1;
          }
        }
        for (const part of show.parts) {
          if (view.naps.some((n) => n.puppet === part.puppet)) continue;
          // figures cut from paper are not in the photo: they drop in with the stage
          const speaks = spoken.find((b) => (b.beat as Line).who === part.id);
          const t = Math.min(from + 1.1, speaks ? speaks.a - 0.4 : Infinity);
          part.puppet.pose.y += 7 * (1 - ramp(u, t, 0.7, ease.bounce));
          part.puppet.pose.hidden = u < t;
        }
        show.draw(u);
        for (const nap of view.naps) if (!roleOf.has(nap.thing.id) || !show.part(roleOf.get(nap.thing.id)!)) nap.puppet.draw(u);

        let at = between(cam.above, cam.chair, ramp(u, STILL + 0.1, 2, ease.soft));
        // lean in to the one who speaks
        const now = spoken.findLast((b) => u >= b.a - 0.35);
        if (now) {
          const i = spoken.indexOf(now), before = spoken[i - 1];
          const near = (who: string) => {
            const part = show.part(who);
            if (!part) return cam.chair;
            const close = frame([subjectOf(part.puppet)], { size: 'medium', aspect: world.aspect, tall: world.size.h, pitch: 0.62, yaw: part.puppet.pose.x > 0 ? -0.12 : 0.12 });
            return between(cam.chair, close, world.aspect < 1 ? 0.88 : 0.7);
          };
          const start = before ? near((before.beat as Line).who) : at;
          at = between(start, near((now.beat as Line).who), ramp(u, now.a - 0.35, 0.7, ease.soft));
        }
        const all = frame(show.parts.map((p, i) => ({ ...subjectOf(p.puppet), x: stand[i]!.x, z: stand[i]!.z, feet: 0, top: p.puppet.tall + p.puppet.hat, half: p.puppet.build.width / 2 + 0.3 })), { size: 'wide', aspect: world.aspect });
        at = between(at, all, ramp(u, from, 1.7, ease.soft));

        mixLight(LIGHTS.photo, LIGHTS.day, 0.55 * ramp(u, STILL, 1.4), world.light);
        mixLight(world.light, film.kind === 'soap' ? LIGHTS.warm : LIGHTS.office, ramp(u, from + 0.4, 1.4), world.light);
        world.lens.vignette = clamp(world.light.vignette);
        film.front.draw(u, 1 - Math.abs(1 - ramp(u, length - 0.75, 0.7)), ramp(u, from + 0.9, 0.8, ease.soft));
        return at;
      },
    };
  },
};
