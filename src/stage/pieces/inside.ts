import * as THREE from 'three';
import type { Line } from '@shared/types';
import { isLine } from '../../../shared/script';
import type { Cam, Cue, Label, Rig, TimedMove } from '../api';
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
    const labels: Label[] = [];
    const rig = film.rig(scene.opts.rig)({
      kind: film.kind, opts: scene.opts, moves, length, seed: ctx.seed, aspect: world.aspect, paper: (id) => film.paper(id), 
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
    const sides = sidesOf(lines.map((l) => ({ who: (l.beat as Line).who, a: l.a, b: l.b })), rig, labels, world.aspect);
    const cues: Cue[] = [{ t: 0, tune: film.gentle ? 'gentle' : 'inside' }, { t: 0.1, noise: 'fold' }, ...rig.cues];
    return {
      cues,
      draw(u): Cam {
        film.set('tunnel').draw(u);
        rig.group.visible = true;
        let cam = rig.draw(u);
        mixLight(LIGHTS.day, LIGHTS.gold, 0.35, world.light);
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
        cam = aside(cam, lean, world.aspect);
        const far = 7, high = 2 * Math.tan((cam.f / 720) * TAU) * far, wide = high * world.aspect;
        show.parts.forEach(({ id, puppet }) => {
          const { pose, build } = puppet;
          let k = 0, left = 1;
          lines.forEach((l, i) => {
            const { who } = l.beat as Line;
            if (who !== id) return;
            // stays in the corner while the next line is their own
            const next = lines[i + 1], stays = next && (next.beat as Line).who === who && next.a - l.b < 0.8 && sides[i + 1] === sides[i];
            const here = ramp(u, l.a - 0.35, 0.4, ease.back) * (stays ? 1 : 1 - ramp(u, l.b + 0.25, 0.35, ease.in));
            if (here > k) [k, left] = [here, sides[i]!];
          });
          pose.hidden = k <= 0.001;
          if (pose.hidden) return;
          const size = Math.min((high * (world.aspect < 1 ? 0.34 : 0.56)) / build.height, (wide * (world.aspect < 1 ? 0.6 : 0.42)) / build.width);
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

/** The rig is played through once in advance: whoever explains comes in on the side where the fewest words would be covered. 1 is left. */
function sidesOf(lines: readonly { who: string; a: number; b: number }[], rig: Rig, labels: readonly Label[], aspect: number): (1 | -1)[] {
  const point = new THREE.Vector3(), usual = new Map<string, 1 | -1>(), sides: (1 | -1)[] = [];
  lines.forEach((l, i) => {
    const covered = { 1: 0, [-1]: 0 };
    for (const share of [0.1, 0.4, 0.7, 0.97]) {
      const cam = rig.draw(l.a + (l.b - l.a) * share);
      rig.group.updateMatrixWorld(true);
      for (const side of [1, -1] as const) {
        const seen = aside(cam, side, aspect);
        for (const { group, w, h } of labels) {
          if (!shown(group)) continue;
          for (const at of [-0.5, 0, 0.5]) {
            const [x, y] = project(seen, aspect, point.set(at * w, h * 0.5, 0).applyMatrix4(group.matrixWorld).toArray());
            const from = side > 0 ? x : 1 - x; // 0 is the edge where the speaker stands
            if (y > (aspect < 1 ? 0.62 : 0.4) && from < 0.42) covered[side] += 1;
            if (from < 0 || from > 1 || y < 0 || y > 1) covered[side] += 0.7;
          }
        }
      }
    }
    // Two who talk with each other face each other; nobody changes sides for a trifle.
    const before = lines[i - 1], habit = usual.get(l.who) ?? (before && before.who !== l.who ? (-sides[i - 1]! as 1 | -1) : 1);
    const side = covered[habit] > covered[-habit as 1 | -1]! + 0.5 ? (-habit as 1 | -1) : habit;
    usual.set(l.who, side);
    sides.push(side);
  });
  return sides;
}
const shown = (o: THREE.Object3D | null): boolean => !o || (o.visible && shown(o.parent));

/** Moves the picture away from the corner in which somebody talks, and a little back. */
function aside(cam: Cam, lean: number, aspect: number): Cam {
  if (!lean) return cam;
  const much = Math.abs(lean), far = Math.hypot(cam.l[0] - cam.p[0], cam.l[1] - cam.p[1], cam.l[2] - cam.p[2]);
  const high = 2 * Math.tan((cam.f / 720) * TAU) * far, back = 1 + (aspect < 1 ? 0.28 : 0.2) * much;
  const x = aspect < 1 ? 0 : -lean * high * aspect * 0.15, y = aspect < 1 ? -high * 0.16 * much : 0;
  const move = (i: 0 | 1 | 2, by: number) => cam.l[i] + (cam.p[i] - cam.l[i]) * back + by;
  return { ...cam, p: [move(0, x), move(1, y), move(2, 0)], l: [cam.l[0] + x, cam.l[1] + y, cam.l[2]] };
}
