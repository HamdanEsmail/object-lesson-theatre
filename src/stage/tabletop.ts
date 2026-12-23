import type { Mood } from '@shared/words';
import * as THREE from 'three';
import type { Cam, TablePhoto } from './api';
import { between, project } from './camera';
import { LIGHTS, mixLight } from './light';
import { clamp, ease, ramp } from './math';
import { type FaceState, blink, mixFace, moodFace } from './puppet/moods';
import { rest } from './puppet/pose';
import { strike } from './puppet/posture';
import { type Nap, TableView } from './table';
import type { World } from './world';

interface Act { mood: Mood; from: number; until: number }

/**
 * The table before there is a film: on the front page and in the dressing room. The app says who wakes up, where they
 * look and what they feel; every wish is kept with its time, and the picture follows from that.
 */
export class TableTop {
  readonly view: TableView;
  private readonly wakes = new Map<string, number>();
  private readonly acts = new Map<string, Act>();
  private goal: { at: [number, number] | 'you'; from: number } = { at: 'you', from: 0 };
  private was: [number, number] | 'you' = 'you';
  private cam: Cam;
  private bed = Infinity;
  private readonly head = new THREE.Vector3();
  private readonly mask: FaceState = moodFace('calm');
  private readonly before: FaceState = moodFace('calm');

  constructor(private readonly world: World, table: TablePhoto) {
    this.view = new TableView(world, table);
    this.cam = this.view.above();
  }

  wake(t: number, thing?: string): void {
    const asleep = this.view.naps.filter((n) => !this.wakes.has(n.thing.id) && (!thing || n.thing.id === thing));
    asleep.toSorted((a, b) => a.x - b.x).forEach((n, i) => this.wakes.set(n.thing.id, t + i * 0.28));
  }
  /** The film begins: everybody back to their places, and pretend to be asleep. Returns when the table is the photo again. */
  sleep(t: number): number {
    if (!Number.isFinite(this.bed)) this.bed = t;
    return this.wakes.size ? this.bed + 1.1 : t;
  }
  lookAt(t: number, at: [number, number] | 'you'): void {
    this.was = this.goal.at;
    this.goal = { at, from: t };
  }
  act(t: number, thing: string, mood: Mood, seconds = 3): void {
    if (!this.wakes.has(thing)) this.wake(t, thing);
    this.acts.set(thing, { mood, from: Math.max(t, (this.wakes.get(thing) ?? t) + 0.5), until: t + seconds });
  }

  /** Where the head of a thing is on the canvas, 0 to 1. */
  where(thing: string): [number, number] | null {
    const nap = this.view.nap(thing);
    if (!nap) return null;
    const { x, y, z } = nap.puppet.head(this.head);
    return project(this.cam, this.world.aspect, [x, y, z]);
  }
  /** The thing under a finger. */
  hit(x: number, y: number): string | null {
    let best: string | null = null, near = 0.11;
    for (const { thing } of this.view.naps) {
      const at = this.where(thing.id);
      if (!at) continue;
      const far = Math.hypot((at[0] - x) * Math.min(1.8, this.world.aspect), at[1] - y);
      if (far < near) [best, near] = [thing.id, far];
    }
    return best;
  }

  draw(t: number): void {
    const { world, view } = this;
    const first = Math.min(...this.wakes.values());
    const awake = Number.isFinite(first) ? first : t + 1;
    const tired = ramp(t, this.bed + 0.15, 0.8, ease.soft);
    this.cam = between(view.above(), view.chair(), ramp(t, awake + 0.1, 1.9, ease.soft) * (1 - tired));
    view.draw(1 - ramp(t, awake - 0.05, 0.3) + ramp(t, this.bed + 0.8, 0.2), 0);
    for (const nap of view.naps) this.pose(nap, t);
    mixLight(LIGHTS.photo, LIGHTS.day, 0.55 * ramp(t, awake, 1.4) * (1 - tired), world.light);
    world.lens.vignette = 0.15 * ramp(t, awake, 1) * (1 - tired);
    world.aim(this.cam);
    world.shoot();
  }

  private pose(nap: Nap, t: number) {
    const { puppet, thing } = nap, { pose: p, build, seed } = puppet;
    const from = this.wakes.get(thing.id) ?? Infinity, q = t - from, own = seed % 7;
    rest(p, build);
    const act = this.acts.get(thing.id);
    const k = act ? ramp(t, act.from, 0.25) * (1 - ramp(t, act.until, 0.4)) : 0;
    moodFace('calm', p.mask);
    if (act && k > 0) {
      strike(act.mood, p, build, t + own, t - act.from, k);
      mixFace(moodFace('calm', this.before), moodFace(act.mood, this.mask), k, p.mask);
    }
    p.squash += 0.014 * Math.sin(t * 2.3 + own);
    p.bend += 0.02 * Math.sin(t * 1.1 + own);
    const s = ramp(t, this.goal.from, 0.25);
    const [ax, ay] = this.gaze(nap, this.was), [bx, by] = this.gaze(nap, this.goal.at);
    p.mask.lookX = ax + (bx - ax) * s;
    p.mask.lookY = ay + (by - ay) * s;
    const down = ramp(t, this.bed + (own % 3) * 0.07, 0.4, ease.in);
    this.view.place(nap, p, Number.isFinite(from) ? ramp(q, 0.42, 0.5, ease.back) * (1 - down) : 0);
    p.face = Number.isFinite(from) ? ramp(q, 0, 0.28, ease.back) * (1 - ramp(t, this.bed + 0.62, 0.2)) : 0;
    p.mask.open *= ramp(q, 0.16, 0.16) * blink(t, own) * (1 - ramp(t, this.bed + 0.3 + (own % 3) * 0.07, 0.15));
    puppet.draw(t);
  }

  private gaze({ x, z, scale, puppet }: Nap, at: [number, number] | 'you'): [number, number] {
    if (at === 'you') return [0, 0.05];
    const [hx, hy] = project(this.cam, this.world.aspect, [x, puppet.build.face.y * scale, z]);
    return [clamp((at[0] - hx) * 2.6, -0.9, 0.9), clamp((at[1] - hy) * 2.6, -0.8, 0.8)];
  }

  dispose(): void {
    this.view.dispose();
  }
}
