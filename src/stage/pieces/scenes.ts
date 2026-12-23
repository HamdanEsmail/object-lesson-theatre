import type { Cue } from '../api';
import { stampArt } from '../cards';
import { type ShotSize, between, frame } from '../camera';
import { HudCard } from '../hud';
import { LIGHTS, mixLight } from '../light';
import { clamp, ease, hash, mix, pulse, ramp } from '../math';
import { type Place, lineUp, subjectOf } from '../performance';
import { both } from '../puppet/pose';
import { crate } from '../sets/kit';
import type { Piece, PieceContext } from './api';
import { lastLine, present, talk } from './talk';

/** The talking pieces. All of them are `talk` with another place, another light and one moment that belongs to them alone. */
const soap = (ctx: PieceContext) => ctx.film.kind === 'soap';
const tuneOf = (ctx: PieceContext, tense: boolean) =>
  ctx.film.gentle ? 'gentle' as const : soap(ctx) ? (tense ? 'soap-tension' as const : 'soap-love' as const) : tense ? 'noir-tension' as const : 'noir-office' as const;

export const meet: Piece = {
  gaps: { head: 0.8, tail: 0.6 },
  make: (ctx) => talk(ctx, { tune: tuneOf(ctx, false) }),
};

const JUMPS = [1.6, 2, 2.4] as const;

/** Thunder, darkness, a silhouette; then the light finds the newcomer. */
export const entrance: Piece = {
  gaps: { head: 3.1, tail: 0.7 },
  make(ctx) {
    const { film } = ctx, who = ctx.scene.opts.who ?? '';
    const others = present(ctx).filter((id) => id !== who), ids = [...others.slice(0, 3), who];
    return talk(ctx, {
      cast: ids, light: soap(ctx) ? 'storm' : 'office', tune: tuneOf(ctx, true),
      cues: [{ t: 0.15, noise: 'thunder' }, { t: 0.7, noise: 'door' }, { t: JUMPS[0], noise: 'sting-shock' }],
      dress(u, { show, acts, measuring }) {
        const part = show.part(who);
        if (!part) return;
        const { pose } = part.puppet, k = ramp(u, 0.7, 0.9, ease.out);
        pose.z = mix(-2.8, pose.z, k);
        pose.scale *= mix(0.75, 1, k);
        pose.hidden = u < 0.15;
        if (k > 0 && k < 1) pose.step = u * 12;
        pose.swing += 0.9 * pulse(u, 0.7, 1.4);
        const dark = 1 - ramp(u, 1.15, 0.35);
        // first only a black shape with two eyes
        part.puppet.material.surface.tint.value.set(0.02, 0.01, 0.05, 0.94 * dark);
        if (dark > 0) mixLight(ctx.film.world.light, LIGHTS.dark, dark * 0.85, ctx.film.world.light);
        const bolt = Math.exp(-Math.max(0, u - 0.15) * 6) * (u > 0.15 ? 1 : 0);
        acts.mood.storm = Math.max(acts.mood.storm, bolt);
        if (!ctx.film.calm) acts.mood.flash = Math.max(acts.mood.flash, 0.35 * bolt);
        acts.mood.shake += 0.08 * pulse(u, 1.45, 0.4);
        if (u > JUMPS[0] && u < 2.95 && !measuring && !film.calm) for (const p of show.parts) if (p !== part) p.puppet.pose.x += Math.sign(p.x - part.x) * 4;
        show.attention = u < 2.8 ? { x: part.x, y: 2, k: ramp(u, 0.3, 0.3) } : null;
      },
      camera(u, cam, { show }) {
        // Three jumps closer to the face, the oldest trick of every soap opera. In a calm film it is one slow move.
        const puppet = show.part(who)?.puppet;
        if (!puppet || film.gentle || u < JUMPS[0] || u > 2.95) return cam;
        const shot = (size: ShotSize) => frame([subjectOf(puppet)], { size, aspect: film.world.aspect, yaw: 0.1 });
        if (film.calm) return between(cam, shot('close'), ramp(u, JUMPS[0], 1.4, ease.soft));
        return shot(u < JUMPS[1] ? 'medium' : u < JUMPS[2] ? 'close' : 'tight');
      },
    });
  },
};

export const quarrel: Piece = {
  gaps: { head: 0.5, tail: 0.7 },
  make: (ctx) => talk(ctx, {
    tighten: true, tune: tuneOf(ctx, true),
    dress(u, { acts }) {
      const end = lastLine(ctx)?.b ?? Infinity;
      acts.mood.shake += 0.05 * pulse(u, end - 0.1, 0.4);
    },
  }),
};

/** The lamp swings, and the suspect sweats. */
export const grill: Piece = {
  gaps: { head: 0.7, tail: 0.6 },
  make(ctx) {
    const who = ctx.scene.opts.who ?? '';
    const others = present(ctx).filter((id) => id !== who), ids = [others[0], who, ...others.slice(1, 3)].filter((id): id is string => !!id);
    return talk(ctx, {
      cast: ids, tighten: false, light: 'office', tune: tuneOf(ctx, true), cues: [{ t: 0.1, noise: 'lamp' }],
      dress(u, { show, acts }) {
        const part = show.part(who), { world } = ctx.film;
        mixLight(world.light, LIGHTS.dark, 0.32, world.light);
        const x = part?.x ?? 0;
        acts.mood.spot ??= { x: x + 0.7 * Math.sin(u * 1.7), y: 1.5, z: 0, k: 0.85 };
        if (part) part.puppet.pose.mask.sweat = Math.max(part.puppet.pose.mask.sweat, ramp(u, 1.2, 1));
      },
    });
  },
};

/** Alone in the light, and petals fall. */
export const secret: Piece = {
  gaps: { head: 1.2, tail: 1 },
  make(ctx) {
    const who = ctx.scene.opts.who ?? present(ctx)[0] ?? '';
    return talk(ctx, {
      cast: [who], light: soap(ctx) ? 'red' : 'cold', tighten: true, tune: tuneOf(ctx, false),
      dress(u, { acts }) {
        const { petals, world, gentle } = ctx.film;
        mixLight(world.light, LIGHTS.dark, 0.6, world.light);
        acts.mood.spot = { x: 0, y: 1.6, z: 0, k: ramp(u, 0.2, 0.5) };
        if (!soap(ctx) || gentle) return;
        petals.mesh.visible = true;
        petals.draw(u + 4);
      },
    });
  },
};

export const evidence: Piece = {
  gaps: { head: 0.6, tail: 0.7 },
  make: (ctx) => talk(ctx, {
    tune: ctx.film.gentle ? 'gentle' : soap(ctx) ? 'soap-tension' : 'noir-office', cues: [{ t: 0.1, noise: 'sting-clue' }],
    dress(u) {
      if (!soap(ctx)) return;
      // a letter read by candlelight: slow and uneven, never a flicker
      const { light } = ctx.film.world, low = 0.5 + 0.06 * Math.sin(u * 2.3) + 0.04 * Math.sin(u * 5.1);
      mixLight(light, LIGHTS.dark, low * 0.7, light);
      light.left[3] = light.right[3] = 1.3 - low;
    },
  }),
};

/** Slow motion: the two of them run towards each other, or one runs and one follows. */
export const run: Piece = {
  gaps: { head: 1.1, tail: 2.6 },
  make(ctx) {
    const { a = '', b = '' } = ctx.scene.opts, { film, length } = ctx;
    const love = soap(ctx), meetAt = length - 1.6;
    const width = (id: string) => film.actor(id)?.build.width ?? 1.5;
    const near = (width(a) + width(b)) / 4 - 0.05;
    return talk(ctx, {
      cast: [a, b].filter(Boolean), light: love ? 'gold' : 'cold', tune: film.gentle ? 'gentle' : love ? 'soap-love' : 'noir-tension',
      places: () => [{ x: -near, z: 0 }, { x: near, z: 0 }],
      cues: [{ t: meetAt, noise: love ? 'sting-love' : 'thud' }],
      dress(u, { show, acts }) {
        const k = ramp(u, 0, meetAt, love ? ease.line : ease.soft), before = u < meetAt;
        show.parts.forEach(({ puppet: { pose, build } }, i) => {
          const s = i ? 1 : -1;
          // lovers come from both sides; in a chase `a` flees to the left, and `b` catches up
          pose.x += love ? s * (film.world.aspect < 1 ? 2.4 : 5.2) * (1 - k) : (i ? 4.2 : 2.6 + 0.4 * Math.sin(u * 2)) * (1 - k);
          pose.ry = love ? -s * 0.5 : -0.4;
          if (before) {
            pose.step = u * 5.5;
            pose.stride = 1.7;
            pose.y += 0.32 * Math.abs(Math.sin(u * 2.75 + i));
            pose.bend += (love ? -s : -1) * 0.16;
            pose.swing += 0.4 * Math.sin(u * 2.75);
            both(pose, build, love ? 'out' : 'high', 'open', 0.9, 0.25 * Math.sin(u * 2.75 + i), 0.3);
          } else {
            const q = u - meetAt;
            pose.squash -= 0.14 * Math.exp(-q * 4) * Math.cos(q * 20);
            both(pose, build, 'front', 'open', ramp(q, 0, 0.3), 0.35, 0.4, 0.15);
            if (!love) return;
            film.bits.add('star', 0.9 * s * Math.min(1, q * 2), 2.6 + 0.8 * Math.min(1, q * 2), 0.8, 0.5 * (1 - ramp(q, 0.9, 0.5)), q);
          }
        });
        if (love && !film.gentle) {
          film.petals.mesh.visible = true;
          film.petals.draw(u * 0.7 + 3);
        }
        acts.mood.shake += 0.12 * pulse(u, meetAt, 0.35);
      },
      camera(u, cam, { show }) {
        // both have to be seen running: the picture follows the gap between them
        if (u > meetAt + 0.2) return cam;
        const subjects = show.parts.map((p) => subjectOf(p.puppet)), cap = film.world.aspect < 1 ? 2.6 : 5;
        if (love) for (const s of subjects) s.x = clamp(s.x, -cap, cap);
        return frame(subjects, { size: 'full', aspect: film.world.aspect, yaw: 0.12 * Math.sin(u * 0.6) });
      },
    });
  },
};

/** One light, silence, and it happens in front of everybody. */
export const proof: Piece = {
  gaps: { head: 0.5, tail: 0.6 },
  make(ctx) {
    return talk(ctx, {
      light: soap(ctx) ? 'red' : 'cold', tune: null,
      dress(u, { show, acts }) {
        const { world } = ctx.film, part = show.part(ctx.scene.opts.who ?? '') ?? show.parts[0];
        mixLight(world.light, LIGHTS.dark, 0.62, world.light);
        acts.mood.spot ??= { x: part?.x ?? 0, y: 1.6, z: 0, k: ramp(u, 0.1, 0.4) };
      },
    });
  },
};

/** The answer in one sentence, and the stamp comes down on it. */
export const truth: Piece = {
  gaps: { head: 0.6, tail: 2.6 },
  make(ctx) {
    const { film, scene } = ctx, { world } = film;
    const words = scene.opts.stamp, end = lastLine(ctx)?.b ?? 1, t = end + 0.25;
    const card = words && !film.gentle ? new HudCard(world, stampArt(words.toUpperCase()), 760) : null;
    return talk(ctx, {
      light: soap(ctx) ? 'gold' : 'warm', tune: film.gentle ? 'gentle' : 'finale',
      cues: card ? [{ t: t + 0.12, noise: 'stamp' }, { t: t + 0.5, noise: 'tada' }] : [],
      dress(u, { acts, show }) {
        if (!card) return;
        const k = ramp(u, t, 0.16, ease.in);
        card.set({ x: 0.5, y: 0.69, w: world.aspect < 1 ? 0.9 : 0.56, tall: 0.34, alpha: k, k: mix(3.4, 1, k) * (1 + 0.05 * pulse(u, t + 0.16, 0.2)), rz: 0.1 });
        if (!film.calm) acts.mood.shake += 0.25 * pulse(u, t + 0.14, 0.4);
        for (const { puppet: { pose } } of show.parts) pose.squash += 0.14 * pulse(u, t + 0.14, 0.3);
        const q = u - t - 0.16, at = show.parts[0];
        for (let i = 0; i < 16 && q > 0 && q < 1.2; i++) {
          const angle = (i / 16) * Math.PI * 2, far = 0.8 + 4.2 * (1 - Math.exp(-q * 3));
          film.bits.add('star', Math.cos(angle) * far * (world.aspect < 1 ? 0.6 : 1.3), 1.7 + Math.sin(angle) * far * 0.7 - q * q, (at?.z ?? 0) + 0.9, 0.5 * (1 - ramp(q, 0.7, 0.5)), angle + q * 3);
        }
      },
    });
  },
};

/** The last laugh; then the picture closes like an eye. */
export const button: Piece = {
  gaps: { head: 0.5, tail: 1.7 },
  make: (ctx) => talk(ctx, {
    tune: tuneOf(ctx, false), cues: ctx.film.gentle ? [] : [{ t: ctx.length - 1.5, noise: 'laugh' }],
    dress: (u) => (ctx.film.world.lens.iris = ramp(u, ctx.length - 0.75, 0.6, ease.in)),
  }),
};

/** Somebody says the last word; everybody comes to the front and bows; confetti; the curtain falls. */
export const end: Piece = {
  gaps: { head: 0.8, tail: 6.2 },
  make(ctx) {
    const { film, length } = ctx, { world } = film, narrow = world.aspect < 1;
    const speaking = present(ctx), bow = length - 5.6;
    const cast = film.header.cast.map((r) => r.id).filter((id) => film.actor(id)).slice(0, narrow ? 4 : 6);
    const ids = [...new Set([...speaking, ...cast])];
    // the one who speaks stands in the middle
    const row = ids.filter((id) => !speaking.includes(id));
    row.splice(Math.floor(row.length / 2), 0, ...speaking);
    const places: Place[] = lineUp(film, row, 0.1);
    // On an upright phone every second one stands on a bench behind the others.
    const bench = narrow && row.length > 2 ? film.hang(crate(film.table, 9, 2.1, 1)) : null;
    bench?.position.set(0, 0, -1.2);
    if (bench) {
      const front = row.filter((_, i) => i % 2 === 0), back = row.filter((_, i) => i % 2);
      for (const [ids, z, y] of [[front, 0.3, 0], [back, -1.2, 2.1]] as const) lineUp(film, ids, 1.5).forEach((p, i) => (places[row.indexOf(ids[i]!)] = { x: p.x, z, y }));
    }
    return talk(ctx, {
      cast: row, places: () => places, light: 'gold', tune: film.gentle ? 'gentle' : 'finale',
      cues: [{ t: bow, noise: film.gentle ? 'aww' : 'applause' }, { t: bow, noise: 'tada' }, { t: length - 1.5, noise: 'curtain' }],
      dress(u, { show }) {
        if (bench) {
          const k = ramp(u, bow - 0.75, 0.35, ease.back);
          bench.visible = k > 0.01;
          bench.scale.y = Math.max(0.01, k);
        }
        show.parts.forEach(({ id, puppet: { pose, build } }, i) => {
          // the others come for the applause
          if (!speaking.includes(id)) {
            const t = bow - 0.62 + hash(i + 3) * 0.2;
            pose.hidden = u < t;
            pose.y += 6 * (1 - ramp(u, t, 0.5, ease.bounce));
          }
          const from = bow + 0.25 + i * 0.05, down = pulse(u, from, 1.5) + pulse(u, from + 1.9, 1.3);
          pose.y += 0.35 * pulse(u, bow - 0.15 + hash(i) * 0.1, 0.4);
          pose.curl += 1.15 * down;
          pose.mask.mouth = Math.max(pose.mask.mouth, u > bow ? 0.25 : 0);
          both(pose, build, 'out', 'open', ramp(u, bow, 0.3) * (1 - down * 0.8), 0.3, 0.1);
        });
        if (u > bow && !film.gentle) {
          film.confetti.mesh.visible = true;
          film.confetti.draw(u - bow + 1.2, 0, 8.4);
        }
        film.front.draw(u, ramp(u, length - 1.45, 1.1, ease.soft), ramp(u, bow - 0.2, 0.7, ease.soft));
      },
      camera(u, cam, { show }) {
        if (u < bow - 0.7) return cam;
        const all = show.parts.map((p) => ({ ...subjectOf(p.puppet), feet: 0, x: p.x, half: p.puppet.build.width / 2 + 0.4, top: p.y + p.puppet.tall + p.puppet.hat + 0.5 }));
        return frame(all, { size: 'full', aspect: world.aspect * 0.8 });
      },
    });
  },
};
