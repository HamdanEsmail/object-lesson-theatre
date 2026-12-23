import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { clamp, ease, hash, ramp } from '../math';
import { backdrop } from './backdrop';
import { place, sheet } from './cut';
import { Eye } from './eye';
import { Swarm } from './swarm';
import { Track, springy } from './track';

/** Neighbours overlap a little, so that a few make a good heap. */
const MOST = 21, NEAR = 0.74;
/** One piece of a pan: when it falls into it and when it is taken away again. */
interface Piece { on: number; off: number }

/** A pair of scales. Whatever lies on them is laid down piece by piece, and the beam answers. */
export const balance: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], soap = ctx.kind === 'soap';
  const arm = upright ? 1.36 : 2.95, top = upright ? 6.05 : 4.95, hang = upright ? 2.75 : 2.35, pan = upright ? 2.35 : 3.1, foot = 0.3;
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.1, upright ? 6.5 : 11.6, upright ? 8.6 : 7.2, -1.8));

  // ---------------------------------------------------------------- what the moves do
  const tilt = new Track(0), names = ['left', 'right'] as const, lit = { left: new Track(0), right: new Track(0) }, pieces = { left: [] as Piece[], right: [] as Piece[] };
  const adds = (side: string) => moves.some((m) => m.verb === 'add' && m.args[0] === side), LEAN = 0.27;
  for (const side of names) {
    // a side that nobody loads has its thing on it from the beginning
    const firstTake = moves.find((m) => (m.verb === 'take' || m.verb === 'add') && m.args[0] === side), n = firstTake?.verb === 'take' ? Math.max(Number(firstTake.args[1]) || 1, 1) + 2 : adds(side) ? 0 : 1;
    for (let i = 0; i < Math.min(n, MOST); i++) pieces[side].push({ on: -9, off: Infinity });
  }
  const load = (side: 'left' | 'right') => pieces[side].filter((p) => p.off === Infinity).length;
  let bias = load('right') - load('left');
  const lean = () => clamp((load('left') - load('right') + bias) * 0.085, -LEAN, LEAN);
  const eye = new Eye(ctx, { x: 0, y: (top + foot) / 2 + (upright ? 0 : 0.25), w: upright ? 5.2 : arm * 2 + pan + 1.1, h: top - foot + 1.75 });
  const swing = (a: number, value: number) => tilt.to(a, a + 1.9, value, springy);
  moves.forEach((m, i) => {
    const long = m.b - m.a, side = m.args[0] === 'right' ? 'right' : 'left', x = side === 'left' ? -arm : arm, n = clamp(Number(m.args[1]) || 1, 1, MOST);
    let look = { x: x * 0.7, y: top - hang + 0.6, w: pan * 1.7, h: 4 };
    if (m.args[0]) lit[side].to(m.a, m.a + 0.25, 1).to(m.b + 0.3, m.b + 1, 0);
    if (m.verb === 'add') {
      const fresh = Math.min(n, MOST - load(side));
      for (let j = 0; j < fresh; j++) {
        const t = m.a + 0.42 + (long * 0.6 * j) / Math.max(1, fresh);
        pieces[side].push({ on: t, off: Infinity });
        if (j < 8 || j % 3 === 0) cues.push({ t, noise: 'thud', gain: 0.5 });
      }
      swing(m.a + 0.5, lean());
    }
    if (m.verb === 'take') {
      const there = pieces[side].filter((p) => p.off === Infinity).slice(-n).reverse();
      there.forEach((p, j) => {
        p.off = m.a + 0.1 + (long * 0.6 * j) / Math.max(1, there.length);
        cues.push({ t: p.off, noise: 'pop', gain: 0.5 });
      });
      swing(m.a + 0.4, lean());
    }
    if (m.verb === 'tip') {
      const goal = side === 'left' ? LEAN : -LEAN;
      bias = goal / 0.085 - load('left') + load('right');
      swing(m.a + 0.05, goal);
      cues.push({ t: m.a, noise: 'slide-down' }, { t: m.a + 0.7, noise: 'thud', gain: 0.7 });
      look = { x: x * 0.45, y: (top + foot) / 2 + 0.2, w: arm * 2 + pan, h: 4.6 };
    }
    if (m.verb === 'level') {
      bias = load('right') - load('left');
      swing(m.a, 0);
      cues.push({ t: m.a, noise: 'slide-up', gain: 0.6 }, { t: m.a + 0.9, noise: 'ding' });
      look = { x: 0, y: (top + foot) / 2 + 0.2, w: arm * 2 + pan, h: 4.6 };
    }
    eye.follow(m, look, moves[i + 1], 0.06, 0.2);
  });

  // ---------------------------------------------------------------- the paper
  const [dark, light, trim] = soap ? ['#8c2a5c', '#d4588c', '#ffc94d'] : ['#1f4a72', '#3f86b4', '#ffc94d'], high = top - foot;
  const column = sheet(`<path d="M84 20H116L122 372H78Z" fill="${dark}"/><path d="M88 20H108L112 372H84Z" fill="${light}"/><path d="M20 400Q24 366 100 366Q176 366 180 400Z" fill="${dark}"/><path d="M28 396Q34 372 98 372Q160 372 168 392Z" fill="${light}"/><rect x="74" y="120" width="52" height="16" rx="8" fill="${trim}"/><rect x="72" y="330" width="56" height="16" rx="8" fill="${trim}"/>`, 200, 404, high * 0.5 * 1.0, { rim: 6 });
  place(column, 0, foot + high / 2, -0.25);
  column.scale.y = high / (high * 0.5 * 2.02);
  const beam = sheet(`<path d="M12 44Q100 6 200 30Q300 6 388 44Q396 56 386 62Q300 36 200 58Q100 36 14 62Q4 56 12 44Z" fill="#b8791a"/><path d="M16 44Q100 12 200 35Q300 12 384 45Q300 24 200 47Q100 24 16 44Z" fill="${trim}"/>`, 400, 76, arm * 2 + 0.36, { rim: 5 });
  const hub = sheet(`<circle cx="60" cy="60" r="50" fill="#b8791a"/><circle cx="57" cy="57" r="42" fill="${trim}"/><circle cx="60" cy="60" r="17" fill="${dark}"/>`, 120, 120, 0.72, { rim: 5 }), needle = sheet('<path d="M20 6L32 100H8Z" fill="#ef4136"/>', 40, 104, 0.3, { rim: 5 });
  const balancing = new THREE.Group();
  balancing.add(beam, place(hub, 0, 0, 0.06), place(needle, 0, -0.78, 0.03, Math.PI));
  place(balancing, 0, top, 0.1);
  group.add(column, balancing);
  const deep = pan * 0.26, sides = names.map((side) => {
    const holder = new THREE.Group(), strings = sheet(`<g stroke="#e9d9b4" stroke-width="3.4" fill="none"><path d="M100 4L14 ${(200 * hang) / pan}M100 4L186 ${(200 * hang) / pan}M100 4L74 ${(200 * hang) / pan}"/></g><circle cx="100" cy="6" r="6" fill="${trim}"/>`, 200, (200 * hang) / pan + 4, pan, { rim: 0 });
    const bowl = sheet(`<path d="M6 8H194Q184 50 100 50Q16 50 6 8Z" fill="#b8791a"/><path d="M12 10H188Q176 43 98 43Q22 43 12 10Z" fill="${trim}"/><path d="M4 4H196V14H4Z" fill="#ffe28a"/>`, 200, 54, pan * 1.02, { rim: 5 }), back = sheet('<ellipse cx="100" cy="12" rx="95" ry="11" fill="#8a5a10"/>', 200, 24, pan * 0.99, { rim: 0 });
    place(strings, 0, -hang / 2, -0.12);
    place(back, 0, -hang + 0.02, -0.1);
    place(bowl, 0, -hang - deep / 2 + 0.05, 0.42);
    holder.add(strings, back, bowl);
    const most = Math.max(1, pieces[side].length), paper = ctx.paper(opts[side === 'left' ? 'lp' : 'rp']!), swarm = new Swarm(paper, Math.min(MOST * 2, most)), label = ctx.label(opts[side]!);
    group.add(holder, swarm.mesh, label.group);
    // how many lie there at the same time decides how large they can be
    let top_ = 0;
    for (const p of pieces[side]) top_ = Math.max(top_, pieces[side].filter((q) => q.on <= p.on && q.off > p.on).length);
    const row = top_ <= 1 ? 1 : top_ <= 3 ? 2 : top_ <= 6 ? 3 : top_ <= 10 ? 4 : top_ <= 15 ? 5 : 6, size = Math.min((pan * 0.9) / (row * NEAR + 1 - NEAR), hang * 0.72, top_ <= 1 ? pan * 0.6 : 9);
    return { side, holder, swarm, label, row, size };
  });
  /** Where the nth piece lies: a heap whose rows get shorter. */
  const spot = { x: 0, y: 0 };
  const lie = (n: number, row: number, size: number, h: number) => {
    let r = 0, i = n;
    while (i >= row - r && r < row - 1) i -= row - r++;
    spot.x = (i - (row - r - 1) / 2) * size * NEAR;
    spot.y = r * size * h * 0.72 + (size * h) / 2;
    return spot;
  };

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), a = tilt.at(u) + 0.012 * Math.sin(u * 1.3), arrive = ramp(u, 0.1, 0.8, ease.back), before = tilt.at(u - 0.16);
      balancing.rotation.z = a;
      balancing.scale.setScalar(Math.max(0.01, arrive));
      sides.forEach(({ side, holder, swarm, label, row, size }, s) => {
        const way = side === 'left' ? -1 : 1, x = way * arm * Math.cos(a) * arrive, y = top + way * arm * Math.sin(a), sway = (a - before) * 1.1 + 0.02 * Math.sin(u * 1.7 + s * 2);
        place(holder, x, y, 0.16, sway);
        holder.scale.setScalar(Math.max(0.01, arrive));
        const floorX = x + Math.sin(sway) * hang, floorY = y - Math.cos(sway) * hang;
        let lying = 0;
        pieces[side].forEach((p, i) => {
          if (i >= swarm.n) return;
          if (u < p.on - 0.42 || u > p.off + 0.45) return swarm.hide(i);
          const at = lie(lying++, row, size, swarm.h), falling = p.on < 0 ? 1 : ramp(u, p.on - 0.42, 0.42, ease.in), leaving = ramp(u, p.off, 0.45, ease.in), q = u - p.on;
          const squash = p.on > 0 && q > 0 ? 0.35 * Math.exp(-q * 7) * Math.cos(q * 22) : 0;
          swarm.put(i, floorX + at.x + (hash(i) - 0.5) * 0.06, floorY + at.y + (1 - falling) * 4 + leaving * 4.2, 0.28 + 0.012 * (i % 9), size * (p.on < 0 ? arrive : 1) * (1 - 0.6 * leaving), sway + (hash(i + 0.3) - 0.5) * (row > 1 ? 0.24 : 0.05) + leaving * way, { squash, glow: 0.14 * lit[side].at(u) });
        });
        swarm.done();
        const tag = eye.inside(floorX, floorY - deep - 0.16, 0.75, label, cam);
// the two names never cross the post: near the edge of the picture they get smaller instead
        const wish = Math.min(tag.k, (pan * (upright ? 0.86 : 0.96)) / label.w), edge = Math.abs(tag.x) + label.w * tag.k * 0.57;
        const k = Math.min(wish, Math.max(0.2, edge - 0.03) / (label.w * 1.14)), out = Math.min(Math.max(Math.abs(tag.x), label.w * k * 0.57 + 0.03), edge - label.w * k * 0.57);
        label.set({ x: Math.sign(floorX) * out, y: tag.y, z: 0.75, k: k * ramp(u, 0.8 + s * 0.2, 0.4, ease.back) * (Math.abs(tag.x - floorX) > 1.1 ? 0 : 1), lit: lit[side].at(u) });
      });
      return cam;
    },
  };
};
