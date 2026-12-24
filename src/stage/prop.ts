import * as THREE from 'three';
import type { Effect } from '@shared/words';
import type { Doing } from './acts';
import type { PaperSprite } from './api';
import { hitOf } from './coverage';
import { FEELING, type Shape, clean } from './effects';
import { wetOf } from './liquids';
import { clamp, ease, ramp } from './math';
import { sheetOf, surfaceOf } from './paper';
import { newSurface } from './paper-material';
import type { Performance } from './performance';
import type { Film } from './pieces/api';

export interface Prop { id: string; sprite: PaperSprite; shape: Shape; from: number; until: number; at: string | null; x: number; y: number; size: number }
/** The place of a paper in a shot with one actor. */
export interface Beside { id: string; x: number; y?: number }
const css = ([r, g, b]: readonly number[]) => `rgb(${r},${g},${b})`;

/** A paper that a move brings on stage: beside the people, in somebody's hand, or in the middle for the big moment. `wall`: cards hang on the right. */
export function makeProp(film: Film, show: Performance, id: string, d: Doing, wall = false): Prop {
  const at = d.verb === 'show' && d.args[1] ? d.args[1] : null;
  const size = at ? 1.1 : wall ? 1.7 : d.big ? 2.7 : 2.2;
  const sprite = film.paper(id, size);
  film.hang(sprite.group);
  const people = show.parts.filter((p) => p.z > -1.5), edge = Math.max(...people.map((p) => p.x + p.puppet.build.width / 2)), right = d.big ? edge + 0.4 : Math.max(0, edge);
  const tallest = Math.max(...people.map((p) => p.puppet.tall + p.puppet.hat)), left = Math.min(...people.map((p) => p.x - p.puppet.build.width / 2));
  // beside the people; on an upright phone above them; where cards hang on a wall, on the other side of the people, and out of the way of whoever steps under the card
  const upright = film.world.aspect < 1;
  const place = !people.length ? { x: 0, y: 0.6 } : wall ? { x: left - (upright ? 2.7 : 0.5) - sprite.w / 2, y: 0.35 } : upright ? { x: 0, y: tallest + 0.35 } : { x: right + 0.5 + sprite.w / 2, y: 0.35 };
  return {
    id, sprite, at, size, from: d.verb === 'fx' ? d.a - 0.5 : d.a, until: Infinity, ...place,
    shape: {
      x: 0, y: 0, z: 0, ry: 0, rz: 0, scale: 1, squash: 0, bend: 0, curl: 0, puff: 0, ripple: 0, sag: 0, gap: 0, width: sprite.w, height: sprite.h,
      colour: css(sheetOf(sprite)?.cut.colour ?? [120, 160, 220]), wet: wetOf(film, id), surface: newSurface(), flame: null, stand: 0, hat: 0,
      top() {
        const tall = this.height * this.scale;
        return { x: this.x - Math.sin(this.rz) * tall, y: this.y + Math.cos(this.rz) * tall, z: this.z };
      },
    },
  };
}

/** Back to its place, before the moves of this picture. */
export function resetProp(p: Prop, show: Performance, beside: Beside | null): void {
  const s = p.shape;
  const holder = p.at ? show.part(p.at) : undefined;
  s.x = holder ? holder.x + holder.puppet.build.width / 2 + 0.35 : beside?.id === p.id ? beside.x : p.x;
  s.y = holder ? holder.puppet.build.face.y : beside?.id === p.id ? beside.y ?? p.y : p.y;
  s.z = holder ? 0.7 : 0.5;
  s.ry = s.rz = s.squash = s.bend = s.curl = s.puff = s.ripple = s.sag = s.gap = 0;
  s.scale = 1;
  clean(s.surface);
}

/** `touched`: the last effect that has reached it, for its face. */
export function drawProp(p: Prop, u: number, touched: Doing | undefined): void {
  const s = p.shape, k = ramp(u, p.from, 0.4, ease.pop) * (1 - ramp(u, p.until, 0.3));
  const [r, g, b, much] = s.surface.fill.value.w > 0.01 ? s.surface.fill.value.toArray() : s.surface.tint.value.toArray();
  const inner = p.sprite.group;
  const mood = touched && (u < hitOf(touched) ? 'scared' : FEELING[touched.args[1] as Effect]);
  p.sprite.set({
    x: s.x, y: s.y + 0.05 * Math.sin(u * 2.2), z: s.z, ry: s.ry, rz: s.rz + 0.04 * Math.sin(u * 1.7), k: Math.max(0, k * s.scale),
    ...(mood && s.surface.vanish.value < 0.05 ? { face: { mood, look: [0.3 * Math.sin(u * 2), 0] as [number, number] } } : {}),
    squash: clamp(s.squash - s.puff * 0.08 + s.sag * 0.75, -1, 1), bend: s.bend, curl: s.curl, glow: s.surface.glow.value, alpha: 1 - clamp(s.surface.vanish.value),
    tint: `#${new THREE.Color(r, g, b).getHexString()}`, tintK: clamp(much ?? 0), hidden: k <= 0.001,
  }, u);
  inner.visible = inner.visible && k > 0.001;
  const real = surfaceOf(p.sprite);
  if (!real) return;
  for (const name of ['empty', 'frost', 'wrinkle', 'crack'] as const) real[name].value = s.surface[name].value;
  for (const name of ['fill', 'inside', 'turn'] as const) real[name].value.copy(s.surface[name].value);
  real.bite.value.copy(s.surface.bite.value);
  if (s.surface.fill.value.w > 0.01) real.tint.value.w = 0;
  real.gap.value = s.gap;
  inner.scale.x *= 1 + s.gap + s.sag * 0.25;
  inner.children[1]!.visible = inner.children[1]!.visible && s.gap < 0.01 && !s.surface.bite.value.z;
}
