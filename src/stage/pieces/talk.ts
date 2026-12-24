import type { Line } from '@shared/types';
import type { Tune } from '../../sound/names';
import { isLine } from '../../../shared/script';
import { Acts } from '../acts';
import type { Cam, Cue } from '../api';
import { type Subject, between, frame, shaken } from '../camera';
import { type Coverage, type Shot, cover, inSight, musts, shotAt } from '../coverage';
import type { LightName } from '../light';
import { Bubbles, mentionsOf } from '../mentions';
import { TAU, clamp, ease } from '../math';
import { Performance, type Place, lineUp, subjectOf } from '../performance';
import { SLAM_HIT } from '../puppet/gestures';
import type { SetState } from '../sets/kit';
import type { PieceContext, SetId, Staging } from './api';

/** World units. */
const ASIDE = 3.4;
/** So many have room on the stage. */
const MOST = 5;
const TOUCH = new Set(['slap', 'push', 'hug']);
/** Under the lamp and when they take their bow nobody sits on anybody's head, unless this very scene says so. */
const STANDING = new Set(['grill', 'end']);
/** What makes somebody taller while it happens. */
const RISES = new Set(['grow', 'swell', 'stretch', 'float']);

/** What a piece can change while the scene is drawn. */
export interface Stage {
  readonly ctx: PieceContext;
  readonly show: Performance;
  readonly acts: Acts;
  /** The shots are being measured before the scene begins: whoever only makes room for the camera stays in place. */
  measuring: boolean;
}
export interface TalkOptions {
  set?: SetId;
  light?: LightName;
  tune?: Tune | null;
  /** The camera comes closer with every line. */
  tighten?: boolean;
  /** Who is on stage, from left to right. Without it: everybody who speaks, is spoken to or does something. */
  cast?: string[];
  places?(ids: string[]): Place[];
  /** After the actors have been posed, before the picture is taken: the signature moment of a piece. */
  dress?(u: number, stage: Stage): void;
  /** Changes the camera that the coverage chose. */
  camera?(u: number, cam: Cam, stage: Stage): Cam;
  cues?: Cue[];
  /** What the set shows: the door, the desk, the lamp. */
  scenery?(u: number, stage: Stage): SetState;
  /** Cards go to the evidence wall. */
  board?: boolean;
  /** The second at which whoever sits on somebody gets down again. */
  rise?: number;
  /** Room above the heads, in world units: for a lamp that has to be in the picture. */
  headroom?: number;
  /** Last word on the list of shots. */
  cut?(shots: Shot[], stage: Stage): Shot[];
}

/** Everybody who has something to do in the scene, in the order in which they appear. */
export function present({ film, scene, beats }: PieceContext): string[] {
  const ids: string[] = [];
  const add = (id: string | undefined) => {
    if (id && (film.role(id) || id === '?') && !ids.includes(id)) ids.push(id);
  };
  add(scene.opts.who && scene.beats.some((b) => isLine(b) && b.who === scene.opts.who) ? undefined : scene.opts.who);
  for (const { beat } of beats) {
    if (isLine(beat)) {
      add(beat.who);
      add(beat.to);
    } else if (!['pin', 'link'].includes(beat.verb)) beat.args.forEach(add); // on the wall of the detective ? is a question mark
    else beat.args.filter((id) => id !== '?').forEach(add);
  }
  // Only the narrator speaks: the first ones of the cast listen.
  if (!ids.length) film.header.cast.slice(0, film.world.aspect < 1 ? 2 : 3).forEach((r) => add(r.id));
  // Too many for the stage: whoever says nothing stays away.
  while (ids.length > MOST) ids.splice(Math.max(0, ids.findLastIndex((id) => !beats.some(({ beat }) => isLine(beat) && beat.who === id))), 1);
  return ids;
}

/** The talking scene that can play every piece. See pieces/api.ts for how to build a piece on it. */
export function talk(ctx: PieceContext, o: TalkOptions = {}): Staging {
  const { film, beats, length } = ctx;
  const ids = o.cast ?? present(ctx);
  const show = new Performance(ctx, ids, o.places?.(ids) ?? lineUp(film, ids));
  const acts = new Acts(ctx, show, { board: o.board ?? false, seats: !o.board && !STANDING.has(ctx.scene.piece), ...(o.rise ? { rise: o.rise } : {}) });
  const stage: Stage = { ctx, show, acts, measuring: true };
  const set = o.set ?? (film.kind === 'soap' ? 'villa' : 'office');
  const base: LightName = film.gentle ? 'gentle' : (o.light ?? (film.kind === 'soap' ? 'warm' : 'office'));
  const { world } = film, narrow = world.aspect < 1;

  let shots: Shot[] = [];
  const play = (u: number) => {
    show.attention = null;
    show.pose(u);
    acts.beside = null;
    if (shots.length) makeRoom(u);
    acts.apply(u, base, world.light);
    show.aboveTheDesk();
    o.dress?.(u, stage);
  };

  /** How far everybody steps aside in a shot, and where a loose paper stands. Nothing of it changes while the shot lasts. */
  interface Room { steps: number[]; beside: Acts['beside'] }
  const rooms = new WeakMap<Shot, Room>();
  const roomFor = (shot: Shot): Room => {
    let room = rooms.get(shot);
    if (!room) rooms.set(shot, (room = clear(shot)));
    return room;
  };
  /** Nobody is half cut off at the edge of a picture that is not about them: they take a step aside, as actors do for the camera. */
  const clear = (shot: Shot): Room => {
    const meant = show.parts.filter((p) => shot.who.includes(p.id)), host = meant.length === 1 ? meant[0]! : null;
    const paper = host && shot.who.find((id) => acts.loose(id)), size = paper ? acts.loose(paper)! : null, room = size?.w ?? 0;
    // Beside the face of whoever talks about it, on the side to which they point; on an upright phone above them; never before a wall with cards.
    const side = o.board ? -1 : 1;
    const beside = !host || !paper || !size ? null : narrow && !o.board ? { id: paper, x: host.x } : { id: paper, x: host.x + side * (host.puppet.build.width / 2 + 0.6 + room / 2), y: Math.max(0.35, host.puppet.tall - size.h * 0.95) };
    if (!meant.length || meant.length === show.parts.length || shot.size === 'wide') return { steps: show.parts.map(() => 0), beside };
    const left = Math.min(...meant.map((p) => p.x)), right = Math.max(...meant.map((p) => p.x));
    const wide = ASIDE * (narrow ? 0.6 : acts.pinned(shot.a + 0.2) ? 1.8 : 1), card = shot.who.some((id) => id.startsWith('pin:')), wall = !narrow && card;
    return {
      beside,
      steps: show.parts.map(({ id, x, puppet: { build } }) => {
        const far = wide + build.width * 0.4;
        if (narrow && card && host?.id === id) return -x; // right under the card, so that it can be large
        if (x < left) return -far - (o.board ? room : 0);
        if (x <= right) return 0;
        return wall ? left - x - far : far + room; // on the right hangs the card that everybody wants to read
      }),
    };
  };
  const makeRoom = (u: number) => {
    const i = shotAt(shots, u), shot = shots[i]!, { steps, beside } = roomFor(shot);
    acts.beside = beside;
    const k = shot.via === 'glide' && i ? ease.soft(clamp((u - shot.a) / 0.6)) : 1, before = k < 1 ? roomFor(shots[i - 1]!).steps : steps;
    show.parts.forEach((p, j) => (p.puppet.pose.x += before[j]! + (steps[j]! - before[j]!) * k));
  };

  // Whoever is named is seen: in the picture and pointed at when they are on stage, in a bubble when they are not.
  const named = mentionsOf(beats, film.header), about = named.filter((m) => ids.includes(m.id));
  for (const m of about) if (ids.includes(m.who) && !show.about.has(m.index)) show.about.set(m.index, m.id);
  const coverage: Coverage = {
    seed: ctx.seed, cast: ids, tighten: o.tighten ?? false, narrow, subjects: (t) => acts.subjects(t),
    about: (t) => show.about.get(t.index) ?? null,
    shown: ({ beat }) => (!isLine(beat) && beat.verb === 'show' && !beat.big && acts.loose(beat.args[0] ?? '') ? beat.args[0]! : null),
  };
  shots = cover(beats, length, coverage);
  if (o.cut) shots = inSight(o.cut(shots, stage), musts(beats, coverage), ids);
  // The camera must not follow every twitch: a shot is measured twice and then keeps its place.
  const seen = shots.map((shot) => {
    const found: Subject[] = [];
    // Of a slap or a hug one has to see the moment in which they meet, not the way there and back.
    const meet = beats.find(({ beat, a, b }) => !isLine(beat) && TOUCH.has(beat.verb) && a < shot.b && b > shot.a && shot.who.length === 2 && shot.who.every((id) => beat.args.includes(id)));
    if (meet && narrow) shot.size = 'close';
    for (const k of [0.45, 0.95]) {
      play(meet ? clamp(meet.a + (meet.b - meet.a) * k, shot.a, shot.b - 0.02) : shot.a + (shot.b - shot.a) * k);
      const who = shot.who.flatMap((id) => acts.subject(id) ?? []);
      found.push(...(who.length ? who : show.parts.filter((p) => !p.puppet.pose.hidden).map((p) => subjectOf(p.puppet))));
    }
    // Whoever faints needs room for the way down.
    for (const { beat, a, b } of beats) {
      if (isLine(beat) || beat.verb !== 'faint' || a > shot.b || b < shot.a || !shot.who.includes(beat.args[0]!)) continue;
      for (const k of [0.15, 1]) {
        play(clamp(a + (b - a) * k, shot.a, shot.b - 0.02));
        found.push(acts.subject(beat.args[0]!)!);
      }
    }
    // Nor may the picture cut off the head of whoever grows in it.
    for (const { beat, a, b } of beats) {
      if (isLine(beat) || beat.verb !== 'fx' || !RISES.has(beat.args[1] ?? '') || a > shot.b || b < shot.a || !shot.who.includes(beat.args[0]!)) continue;
      play(clamp(b, shot.a, shot.b - 0.02));
      found.push(acts.subject(beat.args[0]!)!);
    }
    // Whoever jumps with fright at the beginning keeps their head in the picture; whoever only arrives does not count.
    const jumps = beats.flatMap(({ beat, a, b }) => (!isLine(beat) && beat.verb === 'jump' && a < shot.b && b > shot.a ? [(a + b) / 2 - shot.a] : []));
    for (const t of [0.2, 0.32, ...jumps]) {
      play(shot.a + t);
      for (const id of shot.who) {
        const s = acts.subject(id);
        if (s && found.some((f) => Math.abs(f.x - s.x) < 0.4 && s.top > f.top + 0.1)) found.push(s);
      }
    }
    if (o.headroom && shot.size !== 'close' && shot.size !== 'tight') for (const s of found) s.top += o.headroom;
    return found.length ? found : [{ x: 0, z: 0, half: 2.4, feet: 0, top: 3, faceX: 0, faceY: 2, faceR: 0.7 }];
  });

  stage.measuring = false;

  const look = (i: number, u: number): Cam => {
    const shot = shots[i]!;
    const pinned = acts.pinned(shot.a + 0.2) || acts.pinned(u);
    const gone = clamp((u - shot.a) / (shot.b - shot.a)), lens = { aspect: world.aspect, tall: world.size.h, yaw: shot.yaw, push: gone, lead: pinned && !narrow ? 1 : 0 };
    let cam = frame(seen[i]!, { ...lens, size: shot.size });
    if (shot.to) cam = between(cam, frame(seen[i]!, { ...lens, size: shot.to }), ease.soft(gone));
    if (!pinned || !narrow) return cam;
    // On an upright phone the card hangs above them.
    const far = Math.hypot(cam.p[0] - cam.l[0], cam.p[1] - cam.l[1], cam.p[2] - cam.l[2]), lift = Math.tan((cam.f / 720) * TAU) * far * 0.42;
    return { ...cam, p: [cam.p[0], cam.p[1] + lift, cam.p[2] + far * 0.12], l: [cam.l[0], cam.l[1] + lift, cam.l[2]] };
  };

  const bubbles = new Bubbles(world, named.filter((m) => {
    if (ids.includes(m.id) || o.board || !film.painted(m.id)) return false;
    play(m.a + 0.3);
    return !acts.subject(m.id) && !acts.pinned(m.a + 0.3);
  }), (id) => film.picture(id));
  bubbles.settle(shots, (i) => look(i, shots[i]!.a), (u) => {
    play(u);
    return show.parts.filter((p) => !p.puppet.pose.hidden).map((p) => ({ who: p.id, s: subjectOf(p.puppet) }));
  });

  const slams = ctx.beats.flatMap(({ beat, a }): Cue[] => (isLine(beat) && beat.gesture === 'slam' ? [{ t: a + SLAM_HIT, noise: 'thud', gain: 0.6 }] : []));
  const tune: Cue[] = o.tune !== undefined ? [{ t: 0, tune: o.tune }] : [];
  return {
    cues: [...tune, ...acts.cues, ...slams, ...bubbles.cues, ...(o.cues ?? [])],
    draw(u) {
      play(u);
      const { mood } = acts;
      film.set(set).draw(u + (ctx.seed % 7) * 3, { storm: mood.storm, ...o.scenery?.(u, stage) });
      show.draw(u);
      bubbles.draw(u);
      const i = shotAt(shots, u), shot = shots[i] as Shot;
      let cam = look(i, u);
      if (shot.via === 'glide' && i > 0 && u - shot.a < 0.6) cam = between(look(i - 1, shot.a), cam, ease.out(clamp((u - shot.a) / 0.6)));
      cam = o.camera?.(u, cam, stage) ?? cam;
      world.lens.vignette = world.light.vignette;
      world.lens.flash = Math.max(world.lens.flash, mood.flash);
      world.lens.fade = Math.max(world.lens.fade, mood.fade);
      if (mood.spot) world.spotlight(mood.spot.k, mood.spot.x, mood.spot.y, mood.spot.z);
      return shaken(cam, film.calm ? 0 : mood.shake, u);
    },
  };
}

export const lastLine = (ctx: PieceContext): { a: number; b: number; line: Line } | null => {
  const found = ctx.beats.findLast((b) => isLine(b.beat));
  return found ? { a: found.a, b: found.b, line: found.beat as Line } : null;
};
