import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { ease, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { Cord, Path, type Spot, roundish } from './cord';
import { glow, place, sheet } from './cut';
import { Eye } from './eye';
import { Track, springy } from './track';

const TICK = '<circle cx="100" cy="100" r="92" fill="#2f7f3c"/><circle cx="97" cy="97" r="82" fill="#5fc25a"/><path d="M52 104L88 140L150 62" fill="none" stroke="#fffdf7" stroke-width="26" stroke-linecap="round"/>';
const CROSS = '<circle cx="100" cy="100" r="92" fill="#9c1f2c"/><circle cx="97" cy="97" r="82" fill="#ef4b40"/><path d="M62 62L138 138M138 62L62 138" fill="none" stroke="#fffdf7" stroke-width="26" stroke-linecap="round"/>';

/** Two to four paper cards that turn over one by one. */
export const cards: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], soap = ctx.kind === 'soap';
  const ids = [1, 2, 3, 4].filter((i) => opts[`c${i}`]), n = ids.length, grid = upright && n > 2 ? 2 : upright ? 1 : n;
  const w = upright ? (n > 2 ? 2.5 : 2.9) : n > 3 ? 2.35 : 2.75, h = w * 1.3, gapX = w + (upright ? 0.3 : n > 3 ? 0.38 : 0.75), gapY = h + 0.35, rows = Math.ceil(n / grid), base = 0.55;
  const spots: Spot[] = ids.map((_, i) => {
    const row = Math.floor(i / grid), here = Math.min(grid, n - row * grid);
    return [((i % grid) - (here - 1) / 2) * gapX, base + h / 2 + (rows - 1 - row) * gapY];
  });
  const middle = base + (rows * gapY - 0.35) / 2;
  group.add(backdrop(ctx.kind, 0, middle + 0.1, grid * gapX + (upright ? 1.6 : 2.6), rows * gapY + 1.7));

  const [deep, tone] = soap ? ['#7d1440', '#c42e5c'] : ['#1a3560', '#2f679c'];
  const back = `<rect x="2" y="2" width="196" height="256" rx="16" fill="#fff4de"/><rect x="12" y="12" width="176" height="236" rx="10" fill="${deep}"/>${Array.from({ length: 15 }, (_, i) => `<path d="M${40 + (i % 3) * 60} ${26 + Math.floor(i / 3) * 46}l20 20l-20 20l-20 -20Z" fill="${tone}"/>`).join('')}<circle cx="100" cy="130" r="40" fill="#f0b429"/><circle cx="98" cy="127" r="33" fill="#ffd75e"/>`;
  const front = `<rect x="2" y="2" width="196" height="256" rx="16" fill="#e8d3ae"/><rect x="2" y="0" width="194" height="253" rx="16" fill="#fff8ea"/><rect x="14" y="14" width="170" height="168" rx="12" fill="${soap ? '#ffd3cf' : '#c4e6e4'}"/><circle cx="99" cy="98" r="66" fill="${soap ? '#ffe6da' : '#e2f5ee'}"/>`;
  const all = ids.map((id, i) => {
    const [x, y] = spots[i]!, holder = new THREE.Group(), face = sheet(front, 200, 260, w, { rim: 0 }), rear = sheet(back, 200, 260, w, { rim: 0 });
    face.material.side = rear.material.side = THREE.FrontSide;
    rear.rotation.y = Math.PI;
    face.position.z = 0.012;
    rear.position.z = -0.012;
    const art = ctx.paper(opts[`c${id}`]!), label = ctx.label(opts[`t${id}`] ?? opts[`c${id}`]!), tick = place(sheet(TICK, 200, 200, w * 0.36), w * 0.4, h * 0.42, 0.2), cross = place(sheet(CROSS, 200, 200, w * 0.36), w * 0.4, h * 0.42, 0.2);
    const halo = place(glow('#ffe08a', w * 2.4), x, y, -0.1);
    holder.add(face, rear, art.group, tick, cross);
    group.add(halo, holder, label.group);
    return { x, y, holder, art, label, tick, cross, halo, face, open: new Track(0), tickK: new Track(0), crossK: new Track(0), lit: new Track(0), flips: [] as [number, number][] };
  });
  const cardOf = (word?: string) => all[Math.max(0, ids.indexOf(Number(word?.slice(1) ?? 1)))]!;
  const flip = (c: (typeof all)[number], a: number, b: number) => {
    if (c.open.end > 0.5) return;
    c.open.to(a, b, 1, ease.back);
    c.flips.push([a, b]);
    cues.push({ t: a, noise: 'whoosh', gain: 0.6 }, { t: a + (b - a) * 0.75, noise: 'flap' });
  };
  const arrows: { cord: Cord; head: ReturnType<typeof sheet>; path: Path; a: number; b: number }[] = [];
  const eye = new Eye(ctx, { x: 0, y: middle - 0.05, w: grid * gapX + (upright ? 0.4 : 1.2), h: rows * gapY + 0.75 });
  moves.forEach((m, i) => {
    const long = m.b - m.a, c = cardOf(m.args[0]);
    let look = { x: c.x, y: c.y, w: w * 1.8, h: h * 1.25 };
    if (m.verb === 'flip') flip(c, m.a, m.a + long * 0.85);
    else flip(c, m.a - 0.2, m.a + long * 0.4);
    c.lit.to(m.a, m.a + 0.3, 1).to(m.b + 0.3, m.b + 1, 0);
    if (m.verb === 'tick') c.tickK.to(m.a + long * 0.4, m.a + long * 0.75, 1, springy), cues.push({ t: m.a + long * 0.4, noise: 'ding' });
    if (m.verb === 'cross') c.crossK.to(m.a + long * 0.4, m.a + long * 0.75, 1, springy), cues.push({ t: m.a + long * 0.4, noise: 'stamp' });
    if (m.verb === 'arrow') {
      const to = cardOf(m.args[1]), dx = to.x - c.x, dy = to.y - c.y, side = Math.abs(dx) > Math.abs(dy);
      flip(to, m.a + long * 0.45, m.b);
      const from: Spot = side ? [c.x + Math.sign(dx) * w * 0.3, c.y + h * 0.4] : [c.x + w * 0.42, c.y - Math.sign(-dy) * h * 0.2], goal: Spot = side ? [to.x - Math.sign(dx) * w * 0.34, to.y + h * 0.42] : [to.x + w * 0.42, to.y + Math.sign(-dy) * h * 0.24];
      const bow: Spot = side ? [(from[0] + goal[0]) / 2, Math.max(from[1], goal[1]) + 0.5] : [Math.max(from[0], goal[0]) + 0.42, (from[1] + goal[1]) / 2], path = new Path([from, bow, goal]);
      const cord = new Cord(path, 0.2, roundish('#b8351f', '#f0593a', '#ffa07a'), 40), head = sheet('<path d="M10 20L190 100L10 180L52 100Z" fill="#f0593a"/>', 200, 200, 0.62);
      cord.group.position.z = 0.4;
      group.add(cord.group, head);
      arrows.push({ cord, head, path, a: m.a, b: m.a + long * 0.7 });
      cues.push({ t: m.a, noise: 'slide-up', gain: 0.7 });
      look = { x: (c.x + to.x) / 2, y: (c.y + to.y) / 2, w: Math.abs(dx) + w * 1.3, h: Math.abs(dy) + h * 1.3 };
    }
    eye.follow(m, look, moves[i + 1], 0.55);
  });

  return {
    group, cues,
    draw(u) {
      all.forEach((c, i) => {
        const open = c.open.at(u), arrive = ramp(u, 0.1 + i * 0.16, 0.7, ease.back), lift = c.flips.reduce((sum, [a, b]) => sum + pulse(u, a, (b - a) * 1.05), 0), seen = Math.cos((1 - open) * Math.PI) > 0;
        c.holder.position.set(c.x, c.y + 0.32 * lift + 0.03 * Math.sin(u * 1.2 + i * 1.9), 0.1 + 0.9 * lift);
        c.holder.rotation.set(0.06 * lift, (1 - open) * Math.PI, (i % 2 ? 0.02 : -0.02) + 0.012 * Math.sin(u + i));
        c.holder.scale.setScalar(Math.max(0.001, arrive * (1 + 0.1 * lift)));
        const gone = c.crossK.at(u), a = c.art, fit = (w * 0.66) / Math.max(a.w, a.h);
        a.set({ x: 0, y: h * 0.125 - (a.h * fit) / 2, z: 0.09, k: fit, hidden: !seen, bend: 0.1 * Math.sin(u * 1.4 + i), squash: -0.12 * pulse(u, (c.flips[0]?.[1] ?? 99) - 0.3, 0.6), tint: '#8d8794', tintK: 0.65 * gone }, u);
        c.face.material.surface.tint.value.set(0.4, 0.38, 0.42, 0.45 * gone);
        c.tick.visible = seen && c.tickK.at(u) > 0.01;
        c.cross.visible = seen && gone > 0.01;
        c.tick.scale.setScalar(Math.max(0.01, c.tickK.at(u)));
        c.cross.scale.setScalar(Math.max(0.01, gone));
        c.tick.rotation.z = c.cross.rotation.z = 0.12;
        c.halo.visible = c.lit.at(u) > 0.02;
        c.halo.material.opacity = 0.42 * c.lit.at(u);
        const words = c.flips[0] ? ramp(u, c.flips[0][1] - 0.15, 0.35, ease.back) : 0;
        c.label.set({ x: c.x, y: c.y - h * 0.345, z: 0.42, k: words * Math.min(1, (w * 1.02) / c.label.w), lit: c.lit.at(u) * 0.8 });
      });
      for (const r of arrows) {
        const k = ramp(u, r.a, r.b - r.a, ease.soft);
        r.cord.group.visible = r.head.visible = k > 0.01;
        r.cord.strip.reveal(k);
        place(r.head, r.path.x(k), r.path.y(k), 0.46, r.path.turn(Math.max(0.03, k - 0.02)));
        r.head.scale.setScalar(1 + 0.12 * Math.sin(u * 4) * (k >= 1 ? 0.5 : 0));
      }
      return eye.at(u);
    },
  };
};
