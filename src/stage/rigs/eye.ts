import type { Cam, RigContext, TimedMove } from '../api';
import { TAU, clamp, ease } from '../math';
import { Track } from './track';

/** What has to be in the picture: the middle, the width and the height of a box. */
export interface View { x: number; y: number; w: number; h: number }

const FOV = 28;
const spot = { x: 0, y: 0, k: 1 };

/** The camera of a paper model. It is told what to look at, never where to stand. */
export class Eye {
  private readonly x: Track;
  private readonly y: Track;
  private readonly far: Track;
  private readonly turn = new Track(0);

  constructor(private readonly ctx: RigContext, readonly whole: View, private readonly z = 0) {
    this.x = new Track(whole.x);
    this.y = new Track(whole.y);
    this.far = new Track(this.distance(whole));
  }
  private distance(v: View): number {
    return Math.max(v.h, v.w / this.ctx.aspect) / 2 / Math.tan((FOV / 720) * TAU);
  }
  /** Goes to a box between two seconds. */
  go(a: number, b: number, v: View, turn = 0): this {
    this.x.to(a, b, v.x, ease.soft);
    this.y.to(a, b, v.y, ease.soft);
    this.far.to(a, b, this.distance(v), ease.soft);
    this.turn.to(a, b, turn, ease.soft);
    return this;
  }
  /**
   * Comes closer for a move, closest for the big one, and gives the overview back after it. A model that only makes sense
   * as a whole says how close is close enough: nobody may be cut in half at the edge.
   */
  follow(m: TimedMove, v: View, next?: TimedMove, near = 0.38, closest = 0.94): this {
    const { whole } = this, much = m.big ? closest : near;
    const between = (a: number, b: number) => a + (b - a) * much;
    this.go(m.a - (m.big ? 0.65 : 0.35), m.a + (m.b - m.a) * (m.big ? 0.4 : 0.45), {
      x: between(whole.x, v.x), y: between(whole.y, v.y), w: between(whole.w, v.w), h: between(whole.h, v.h),
    }, m.big ? 0.07 : 0);
    if (!next || next.a > m.b + 1.3) this.go(m.b + 0.35, m.b + 1.5, whole);
    return this;
  }
  /** Moves the place of a label so far that all of it is in the picture. The same object is used again and again. */
  inside(x: number, y: number, z: number, label: { w: number; h: number }, cam: Cam): { x: number; y: number; k: number } {
    const far = Math.hypot(cam.p[0] - cam.l[0], cam.p[1] - cam.l[1], cam.p[2] - cam.l[2]) - (z - this.z), high = Math.tan((FOV / 720) * TAU) * far, wide = high * this.ctx.aspect;
    // a name keeps its size in the picture, however close the camera is
    const k = Math.min(1, high / Math.max(3.1, this.whole.h * 0.5)) * 1.28;
    const roomX = Math.max(0, wide * 0.955 - label.w * 0.57 * k), roomY = Math.max(0, high * 0.94 - label.h * 0.57 * k);
    // the camera stands a little aside, so what is closer to it seems to be shifted
    const share = (z - this.z) / Math.max(1, far + z - this.z), cx = cam.l[0] + (cam.p[0] - cam.l[0]) * share, cy = cam.l[1] + (cam.p[1] - cam.l[1]) * share;
    spot.x = clamp(x, cx - roomX, cx + roomX);
    spot.y = clamp(y, cy - roomY, cy + roomY);
    spot.k = k;
    return spot;
  }
  /** Swings a little from side to side, so that the depth of the model shows. */
  at(u: number): Cam {
    const x = this.x.at(u), y = this.y.at(u), far = this.far.at(u) * (1.05 - 0.05 * ease.out(Math.min(1, u / 2.4)));
    const turn = this.turn.at(u) + 0.075 * Math.sin(u * 0.33 + 0.6), up = 0.075 + 0.02 * Math.sin(u * 0.21);
    return { p: [x + Math.sin(turn) * far, y + Math.sin(up) * far, this.z + Math.cos(turn) * Math.cos(up) * far], l: [x, y, this.z], f: FOV };
  }
}
