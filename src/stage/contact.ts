import type { Doing, Mood } from './acts';
import { clamp, ease, mix, pulse, ramp } from './math';
import type { Performance } from './performance';
import type { Film } from './pieces/api';
import { mixFace, moodFace } from './puppet/moods';
import { both, hold } from './puppet/pose';
import type { Puppet } from './puppet/body';
import type { Shape } from './effects';

const stung = moodFace('hurt');

/** One climbs on top of the other and sits there, or flies to them and hangs on, off the floor. `k` goes back to 0 when it is over. */
export function ride(rider: Puppet, on: Shape, how: string, since: number, long: number, k: number): void {
  const { pose, build } = rider, side = Math.sign(pose.x - on.x) || 1, wide = build.width * pose.scale;
  const come = ramp(since, how === 'sit' ? 0 : long * 0.2, long * (how === 'sit' ? 0.7 : 0.35), how === 'sit' ? ease.soft : ease.in) * k;
  if (how === 'sit') {
    const seat = on.top(), hop = Math.sin(Math.PI * come);
    pose.x = mix(pose.x, seat.x, come);
    pose.y = mix(pose.y, seat.y - 0.12, come) + 0.7 * hop;
    pose.z = mix(pose.z, on.z + 0.12, come);
    pose.legs = mix(pose.legs, 0.3, come);
    // the one below feels the weight
    on.squash += (0.07 + 0.12 * pulse(since, long * 0.62, 0.35)) * come;
    pose.squash += 0.1 * pulse(since, long * 0.62, 0.35);
    return;
  }
  // only the edges overlap, so that both faces stay to be seen
  const at = on.x + side * ((on.width * on.scale + wide) / 2 - 0.16 * Math.min(on.width * on.scale, wide));
  const lean = 0.12 * Math.sin((since - long * 0.55) * 26) * Math.exp(-Math.max(0, since - long * 0.55) * 5) * (come >= 1 ? 1 : 0);
  pose.x = mix(pose.x, at, come);
  pose.y = mix(pose.y, clamp(on.y + (on.height * on.scale - build.height * pose.scale) * 0.5, 0.6, 1.5), come);
  pose.z = mix(pose.z, on.z + 0.22 + 0.06 * wide, come);
  pose.legs = mix(pose.legs, 0.6, come);
  pose.ry *= 1 - come;
  pose.rz += side * (0.1 * come + lean);
  on.rz += side * lean * 0.6;
  hold(pose, build, side > 0 ? 0 : 1, 'out', 'open', come, 0.1, 0.3);
}

/** Two bodies touch: a hug, a push, a slap. */
export function touch(show: Performance, d: Doing, u: number, p: number, fade: number, mood: Mood, film: Film): void {
  const a = show.part(d.args[0] ?? ''), b = show.part(d.args[1] ?? '');
  if (!a || !b) return;
  const pa = a.puppet.pose, pb = b.puppet.pose, ba = a.puppet.build, bb = b.puppet.build;
  const side = b.x > a.x ? 1 : -1, near = side > 0 ? 1 : 0;
  // whoever stands between them gets out of the way
  const come = ramp(p, 0, 0.35) * fade;
  for (const c of show.parts) if ((c.x - a.x) * (c.x - b.x) < 0) c.puppet.pose.x = mix(c.puppet.pose.x, a.x + side * (film.world.aspect < 1 ? -1.5 : 0.2), come);
  const gap = (ba.width + bb.width) / 2 - (film.world.aspect < 1 ? 0.4 : 0);
  pa.x = mix(pa.x, b.x - side * (gap + (d.verb === 'hug' ? -0.35 : 0.1)), come);
  if (d.verb === 'hug') {
    both(pa, ba, 'front', 'open', come, 0.4, 0.4, 0.2);
    both(pb, bb, 'front', 'open', come, 0.4, 0.4, 0.1);
    pa.bend += side * 0.16 * come;
    pb.bend -= side * 0.16 * come;
    return;
  }
  const hit = u - (d.a + 0.3 * (d.b - d.a) + 0.08);
  const swing = ramp(p, 0.1, 0.18), through = ramp(p, 0.28, 0.12, ease.in);
  // small ones have to jump to reach a tall face
  const lift = Math.max(0, bb.face.y + bb.legs - ba.face.y - ba.legs);
  pa.y += lift * swing * (1 - ramp(p, 0.55, 0.25, ease.in));
  hold(pa, ba, near, 'high', 'open', swing * (1 - through) * fade, 0.3 * side, 0.4);
  hold(pa, ba, near, 'out', d.verb === 'push' ? 'claw' : 'open', through * fade, d.verb === 'push' ? 0 : 0.5 * side, 0.1, side * 0.25);
  pa.bend += side * (0.3 * through - 0.15 * swing) * fade;
  if (hit < 0) return;
  const blow = Math.exp(-hit * 2.6) * Math.min(1, hit * 14);
  pb.bend += side * (0.95 * blow + 0.08 * Math.sin(hit * 16) * Math.exp(-hit * 2));
  pb.twist += side * 0.75 * blow;
  pb.rz -= side * 0.3 * blow;
  pb.x += side * 0.35 * blow;
  mixFace(pb.mask, moodFace(d.verb === 'slap' ? 'hurt' : 'shocked', stung), clamp(hit * 9), pb.mask);
  pb.mask.open = Math.max(pb.mask.open, 1.1 * blow);
  pb.mask.lookX = side * 0.7 * blow;
  pb.mask.wobble = 1;
  if (d.verb === 'push') pb.x += side * 1.1 * ramp(hit, 0, 0.5, ease.out);
  mood.shake += film.calm ? 0 : 0.18 * pulse(hit, 0, 0.3);
  const head = show.subject(b.id);
  if (!head) return;
  if (film.gentle) return;
  const x = head.faceX - side * head.faceR * 1.1, bang = ramp(hit, 0, 0.07, ease.back) * (1 - ramp(hit, 0.26, 0.14, ease.in));
  film.bits.add('bang', x, head.faceY, 1.1, (d.verb === 'slap' ? 2.1 : 1.6) * bang, side * 0.2 + hit);
  for (let i = 0; i < 9 && hit < 0.9; i++) {
    const q = (i / 9) * 6.28, far = 0.7 + 2.6 * (1 - Math.exp(-hit * 4));
    film.bits.add('star', x + Math.cos(q) * far, head.faceY + Math.sin(q) * far - hit * hit, 1, 0.52 * (1 - hit / 0.9), q + hit * 4);
  }
}
