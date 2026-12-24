import * as THREE from 'three';
import type { Line } from '@shared/types';
import { isLine } from '../../../shared/script';
import type { Cam, Cue, Label, PaperSprite, Rig, TimedMove } from '../api';
import type { Steps } from '../chores';
import { project } from '../camera';
import { LIGHTS, mixLight } from '../light';
import { TAU, ease, ramp } from '../math';
import { Performance } from '../performance';
import { type Piece } from './api';
import { talk } from './talk';

const ahead = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), at = new THREE.Vector3();

/** The heart of the film: a paper model in the little theatre. Whoever explains it leans in from the edge of the picture. */
export const inside: Piece = {
  gaps: { head: 1.1, tail: 1 },
  make(ctx) {
    const { film, scene, beats, length } = ctx, { world } = film;
    const moves: TimedMove[] = beats.flatMap(({ beat, a, b }) => (isLine(beat) ? [] : [{ verb: beat.verb, args: beat.args, big: beat.big, a, b, ...(beat.text ? { text: beat.text } : {}) }]));
    if (!scene.opts.rig) return talk(ctx);
    const labels: Label[] = [], papers: PaperSprite[] = [];
    const rig = film.rig(scene.opts.rig)({
      // of the two kinds of films the detective's has the quiet colours
      kind: film.gentle ? 'detective' : film.kind, opts: scene.opts, moves, length, seed: ctx.seed, aspect: world.aspect, 
      paper(id) {
        const sprite = film.paper(id);
        papers.push(sprite);
        return sprite;
      },
      label(words) {
        const label = film.label(words);
        labels.push(label);
        return label;
      },
    });
    film.hang(rig.group);
    const speakers = [...new Set(beats.flatMap(({ beat }) => (isLine(beat) && film.actor(beat.who) ? [beat.who] : [])))];
    const show = new Performance(ctx, speakers, speakers.map(() => ({ x: 0, z: 0 })));
    const lines = beats.filter((b) => isLine(b.beat) && speakers.includes((b.beat as Line).who));
    // How long somebody stands there: into the pause after the line, when the model moves.
    const stands = lines.map((l, i) => ({ who: (l.beat as Line).who, a: l.a, b: Math.min(lines[i + 1]?.a ?? length, l.b + 0.8) }));
    let sides: Stand['side'][] = stands.map(() => 1), small = false;
    const cues: Cue[] = [{ t: 0, tune: film.gentle ? 'gentle' : 'inside' }, { t: 0.1, noise: 'fold' }, ...rig.cues];
    return {
      cues,
      *settle() {
        const places = yield* placesOf(stands, rig, labels, papers, world.aspect);
        sides = places.map((p) => p.side);
        small = places.some((p) => p.tight);
      },
      draw(u): Cam {
        film.set('tunnel').draw(u);
        rig.group.visible = true;
        let cam = rig.draw(u);
        mixLight(LIGHTS.day, film.gentle ? LIGHTS.gentle : LIGHTS.gold, film.gentle ? 0.6 : 0.35, world.light);
        world.lens.vignette = 0.3;

        show.attention = null;
        show.pose(u);
        ahead.set(cam.l[0] - cam.p[0], cam.l[1] - cam.p[1], cam.l[2] - cam.p[2]).normalize();
        side.set(-ahead.z, 0, ahead.x).normalize();
        up.crossVectors(side, ahead);
        // The model makes room for whoever explains it.
        const lean = lines.map((l, i) => {
          const before = lines[i - 1], after = lines[i + 1];
          const come = before && l.a - before.b < 0.8 ? 1 : ramp(u, l.a - 0.5, 0.6, ease.soft), go = after && after.a - l.b < 0.8 ? (u < after.a - 0.35 ? 1 : 0) : 1 - ramp(u, l.b + 0.2, 0.6, ease.soft);
          return u < l.a - 0.5 ? 0 : come * go * sides[i]!;
        }).reduce((a, b) => (Math.abs(b) > Math.abs(a) ? b : a), 0);
        cam = under(aside(cam, lean, world.aspect, small), rig, world.aspect);
        const far = 7, high = 2 * Math.tan((cam.f / 720) * TAU) * far, wide = high * world.aspect;
        show.parts.forEach(({ id, puppet }) => {
          const { pose, build } = puppet;
          let k = 0, left = 1;
          lines.forEach((l, i) => {
            const { who } = l.beat as Line;
            if (who !== id) return;
            // stays in the corner while the next line is their own
            const next = lines[i + 1], stays = next && (next.beat as Line).who === who && next.a - l.b < 0.8 && sides[i + 1] === sides[i];
            // and is gone before somebody else opens the mouth: two in one corner, and nobody knows who speaks.
            const leaves = next && (next.beat as Line).who !== who ? Math.min(l.b + 0.25, next.a - 0.5) : l.b + 0.25;
            const here = ramp(u, l.a - 0.35, 0.4, ease.back) * (stays ? (u < next.a + 0.1 ? 1 : 0) : 1 - ramp(u, leaves, 0.3, ease.in));
            if (here > k) [k, left] = [here, sides[i]!];
          });
          pose.hidden = k <= 0.001;
          if (pose.hidden) return;
          const [w0, h0] = speakerRoom(world.aspect, small), tall = build.height + puppet.hat * (world.aspect < 1 ? 0.85 : small ? 0.6 : 0), size = Math.min((high * h0) / tall, (wide * w0) / build.width);
          const w = build.width * size, x = -left * (wide / 2 - w * 0.56), y = -high * (0.5 + (world.aspect < 1 ? 0 : 0.02)) - build.height * size * (1.1 - k);
          at.set(...cam.p).addScaledVector(ahead, far).addScaledVector(side, x).addScaledVector(up, y);
          pose.x = at.x;
          pose.y = at.y;
          pose.z = at.z;
          pose.scale = size;
          pose.legs = 0;
          pose.ry += Math.atan2(-ahead.x, -ahead.z) + left * 0.22;
          pose.rz += -left * 0.08;
          pose.mask.lookX = left * 0.45;
        });
        show.draw(u);
        return cam;
      },
    };
  },
};

/** How much of the picture a speaker may fill, width and height. */
const speakerRoom = (aspect: number, small: boolean): [number, number] => (aspect < 1 ? (small ? [0.5, 0.28] : [0.6, 0.36]) : small ? [0.27, 0.48] : [0.42, 0.56]);

interface Stand { side: 1 | -1; /** Something of the model would be hidden even on the better side. */ tight: boolean }

/** The rig is played through once in advance: whoever explains comes in on the side where they cover the least. 1 is left. */
function* placesOf(lines: readonly { who: string; a: number; b: number }[], rig: Rig, labels: readonly Label[], papers: readonly PaperSprite[], aspect: number): Steps<Stand[]> {
  const point = new THREE.Vector3(), usual = new Map<string, 1 | -1>(), places: Stand[] = [], [wide, high] = speakerRoom(aspect, false);
  for (const [i, l] of lines.entries()) {
    const covered = { 1: 0, [-1]: 0 }, hidden = { 1: 0, [-1]: 0 }, lost = { 1: 0, [-1]: 0 };
    for (const share of [0.1, 0.4, 0.7, 0.97]) {
      yield;
      rig.group.visible = true; // hidden after every step, and what is hidden covers nothing
      const cam = rig.draw(l.a + (l.b - l.a) * share);
      rig.group.updateMatrixWorld(true);
      for (const side of [1, -1] as const) {
        const seen = under(aside(cam, side, aspect, false), rig, aspect);
        const look = ({ group, w, h }: Pick<PaperSprite, 'group' | 'w' | 'h'>, at: number, up: number): [number, number] => {
          const [x, y] = project(seen, aspect, point.set(at * w, h * up, 0).applyMatrix4(group.matrixWorld).toArray());
          return [side > 0 ? x : 1 - x, y]; // x: 0 is the edge where the speaker stands
        };
        for (const label of labels) {
          if (!shown(label.group)) continue;
          for (const at of [-0.5, 0, 0.5]) {
            const [x, y] = look(label, at, 0.5);
            if (y > 1.04 - high * (aspect < 1 ? 1.2 : 1.12) && x < 0.42) covered[side] += 1;
            if (aspect >= 1 && y > 1.04 - high && y < 1 && x > 0 && x < wide * 0.85) lost[side] += 1;
            if (x < 0 || x > 1 || y < 0 || y > 1) covered[side] += 0.7;
          }
        }
        for (const paper of [...papers, ...(rig.matter ?? [])]) {
          if (!shown(paper.group)) continue;
          // the speaker comes from below, so the lower edge of a picture is what gets lost first
          const [x, y] = look(paper, 0, 0.1);
          if (x > 0 && x < wide * 0.9 && y > 1.02 - high && y < 1) hidden[side] += aspect < 1 ? 2 : 1;
        }
      }
    }
    // Two who talk with each other face each other; nobody changes sides for a trifle.
    const before = lines[i - 1], habit = usual.get(l.who) ?? (before && before.who !== l.who ? (-places[i - 1]!.side as 1 | -1) : 1), other = -habit as 1 | -1;
    const side = covered[habit]! + hidden[habit]! > covered[other]! + hidden[other]! + 0.5 ? other : habit;
    usual.set(l.who, side);
    places.push({ side, tight: hidden[side]! + lost[side]! > 0 });
  }
  return places;
}
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

/** Moves the picture away from the corner in which somebody talks, and a little back. */
function aside(cam: Cam, lean: number, aspect: number, small: boolean): Cam {
  if (!lean) return cam;
  const much = Math.abs(lean), far = Math.hypot(cam.l[0] - cam.p[0], cam.l[1] - cam.p[1], cam.l[2] - cam.p[2]);
  const high = 2 * Math.tan((cam.f / 720) * TAU) * far, back = 1 + (aspect < 1 ? 0.28 : small ? 0.38 : 0.2) * much;
  const x = aspect < 1 ? 0 : -lean * high * aspect * (small ? 0.185 : 0.15), y = aspect < 1 ? -high * (small ? 0.2 : 0.17) * much : 0;
  const move = (i: 0 | 1 | 2, by: number) => cam.l[i] + (cam.p[i] - cam.l[i]) * back + by;
  return { ...cam, p: [move(0, x), move(1, y), move(2, 0)], l: [cam.l[0] + x, cam.l[1] + y, cam.l[2]] };
}

/** An upright picture looks up as far as the highest thing that matters needs it. */
function under(cam: Cam, { top }: Rig, aspect: number): Cam {
  if (!top?.much || aspect >= 1) return cam;
  const cut = 0.03 - project(cam, aspect, top.at)[1];
  if (cut <= 0) return cam;
  const deep = Math.abs(cam.p[2] - top.at[2]), up = cut * top.much * 2 * Math.tan((cam.f / 720) * TAU) * deep;
  return { ...cam, p: [cam.p[0], cam.p[1] + up, cam.p[2]], l: [cam.l[0], cam.l[1] + up, cam.l[2]] };
}
