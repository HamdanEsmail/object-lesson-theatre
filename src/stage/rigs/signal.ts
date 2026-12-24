import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { clamp, ease, ramp } from '../math';
import { backdrop } from './backdrop';
import { Cord, Path, type Spot, roundish } from './cord';
import { glow, place, sheet } from './cut';
import { Eye } from './eye';
import { Track, heavy, tremble } from './track';

const WARM = /flame|fire|heat|hot|warm|sun/i;

/** A light on its way: from station to station, until the line is cut. */
interface Run { a: number; b: number; stops: number[]; /** Ends in the gap behind this station. */ lost: boolean }

/** Two to five stations in a row, joined by a line. Something runs along it. */
export const signal: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  const ids = [1, 2, 3, 4, 5].map((i) => opts[`s${i}`]).filter((id): id is string => !!id), n = Math.max(2, ids.length);
  const W = upright ? 3.0 : n < 3 ? 6.2 : n < 4 ? 8.4 : 9.8, H = upright ? 6.4 : 5, low = upright ? 1.05 : 2.6, R = upright ? (n > 4 ? 0.66 : n > 3 ? 0.78 : 0.98) : n < 3 ? 1.4 : n < 4 ? 1.3 : n < 5 ? 1.12 : 0.92;
  const spots: Spot[] = ids.map((_, i) => {
    const k = i / (n - 1);
    return upright ? [(i % 2 ? 0.5 : -0.5) * W * 0.86, low + (1 - k) * (H - 0.9)] : [(k - 0.5) * (W - 2 * R * 0.6), low + 0.35 + (i % 2 ? 0.42 : -0.3)];
  });
  const middle = upright ? low + (H - 0.9) / 2 : low + 0.25, warm = WARM.test(`${opts.pulse} ${opts.line}`), tone = warm ? '#ff7a2a' : '#ffd84a';
  group.add(backdrop(ctx.kind, 0, upright ? 4.1 : 3.1, upright ? 6.4 : 12.6, upright ? 8.8 : 7));

  const wire = warm ? roundish('#7d5a3c', '#d9a066', '#ffe0b0') : roundish('#8a5a10', '#e8a92e', '#fff0a6');
  /** Every link hangs a little and consists of two halves, so that it can break in the middle. */
  const links = spots.slice(1).map((to, i) => {
    const from = spots[i]!, bow: Spot = upright ? [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.12] : [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 0.28], path = new Path([from, bow, to]);
    const halves = [0, 1].map((side) => new Cord(new Path([from, to]), 0.26, wire, 24)), hot = new Cord(path, 0.34, roundish(tone, '#fff3b8', '#ffffff'), 60, 0);
    halves.forEach((h) => (h.group.position.z = 0.1));
    hot.group.position.z = 0.16;
    hot.strip.material.surface.glow.value = 0.5;
    group.add(...halves.map((h) => h.group), hot.group);
    return { path, halves, hot, cut: new Track(0) };
  });

  /** The two ends of a cut link hang down from their stations. far: 0 at the station, 1 at the cut. */
  const hang = (l: (typeof links)[number], side: number, far: number, cut: number, out: { x: number; y: number; turn: number }) => {
    const at = side ? 1 - far * 0.505 : far * 0.505, ax = l.path.x(side), ay = l.path.y(side), dx = l.path.x(at) - ax, dy = l.path.y(at) - ay;
    const aim = Math.atan2(l.path.y(0.5) - ay, l.path.x(0.5) - ax), down = Math.atan2(Math.sin(-Math.PI / 2 - aim), Math.cos(-Math.PI / 2 - aim)), phi = down * 0.62 * cut * (0.4 + 0.6 * far), c = Math.cos(phi), s = Math.sin(phi);
    out.x = ax + (dx * c - dy * s) * (1 - 0.1 * cut);
    out.y = ay + (dx * s + dy * c) * (1 - 0.1 * cut);
    out.turn = l.path.turn(at) + phi;
    return out;
  };
  const end = { x: 0, y: 0, turn: 0 };

  // Many stations side by side are small. Their names are not: every second one stands above its station and has twice the room.
  const crowd = !upright && n > 3, large = upright ? (n > 4 ? 1.15 : 1.3) : n < 4 ? 1.25 : n < 5 ? 1.35 : 1.6, high = crowd ? 3.05 : 2.55, above = (i: number) => crowd && i % 2 === 1;
  const stations = ids.map((id, i) => {
    const [x, y] = spots[i]!, holder = place(new THREE.Group(), x, y, 0.2);
    const plate = sheet('<circle cx="100" cy="100" r="95" fill="#fff4de"/><circle cx="100" cy="100" r="84" fill="#2a1f4a"/><circle cx="98" cy="97" r="78" fill="#45366f"/>', 200, 200, R * 2);
    const bright = place(sheet(`<circle cx="100" cy="100" r="78" fill="${warm ? '#ff8f3a' : '#ffcf3f'}"/><circle cx="96" cy="94" r="58" fill="${warm ? '#ffc46b' : '#ffe88f'}"/>`, 200, 200, R * 2, { rim: 0 }), 0, 0, 0.02);
    const halo = place(glow(tone, R * 4.4), x, y, 0.12), art = ctx.paper(id), label = ctx.label(id);
    holder.add(plate, bright, art.group);
    group.add(halo, holder, label.group);
    return { x, y, holder, bright, halo, art, label, room: { w: label.w * large, h: label.h * large }, lit: new Track(0), dark: new Track(0), size: new Track(1), shakes: [] as [number, number][], bumps: [] as number[] };
  });
  const index = (word?: string) => clamp(Number(word?.slice(1) ?? 1) - 1, 0, n - 1);

  const runs: Run[] = [];
  const run = (from: number, to: number, a: number, b: number): Run => {
    const step = to >= from ? 1 : -1, stops = [from];
    let lost = false;
    while (stops.at(-1) !== to && !lost) {
      const here = stops.at(-1)!, link = links[Math.min(here, here + step)]!;
      stops.push(here + step);
      lost = link.cut.at(a) > 0.5;
    }
    const r: Run = { a, b, stops, lost };
    runs.push(r);
    const legs = stops.length - 1;
    stops.slice(1).forEach((s, i) => {
      if (lost && i === legs - 1) return cues.push({ t: a + (b - a) * ((i + 0.5) / legs), noise: 'sizzle', gain: 0.6 });
      stations[s]!.bumps.push(a + (b - a) * ((i + 1) / legs));
      return 0;
    });
    return r;
  };
  let last = [0, n - 1] as [number, number];
  const eye = new Eye(ctx, { x: 0, y: middle - 0.1, w: upright ? 5.3 : W + 2.1, h: upright ? H + 1.5 : 4.9 });
  moves.forEach((m, i) => {
    const long = m.b - m.a, at = index(m.args[0]), s = stations[at]!, end = m.a + long * 0.9;
    let look = { x: s.x, y: s.y, w: R * 4.4, h: R * 4 };
    const noise = (name: Cue['noise'], t = m.a, gain = 1) => name && cues.push({ t, noise: name, gain });
    if (m.verb === 'send') {
      const to = index(m.args[1]), b = m.a + long * 0.84, r = run(at, to, m.a + 0.12, b), goal = stations[to]!;
      last = [at, to];
      r.stops.slice(1, -1).forEach((stop, j) => {
        const t = r.a + ((r.b - r.a) * (j + 1)) / (r.stops.length - 1);
        stations[stop]!.lit.to(t - 0.1, t + 0.15, 1);
        if (!warm) stations[stop]!.lit.to(t + 0.3, t + 0.9, 0.2);
      });
      if (!r.lost) {
        goal.lit.to(b - 0.05, b + 0.2, 1);
        goal.dark.to(b - 0.05, b + 0.2, 0);
        noise('ding', b, 0.6);
      }
      s.lit.to(m.a, m.a + 0.15, Math.max(1, s.lit.end));
      if (!moves.slice(0, i).some((x) => x.verb === 'light' && x.args[0] === m.args[0])) s.lit.to(m.a + long * 0.5, m.b, warm ? 1 : 0.25);
      noise('zap');
      const xs = [s.x, goal.x], ys = [s.y, goal.y];
      look = { x: (xs[0]! + xs[1]!) / 2, y: (ys[0]! + ys[1]!) / 2, w: Math.abs(xs[0]! - xs[1]!) + R * 3.4, h: Math.abs(ys[0]! - ys[1]!) + R * 3.6 };
    }
    if (m.verb === 'light') s.lit.to(m.a, m.a + long * 0.5, 1, ease.back), s.dark.to(m.a, m.a + 0.2, 0), s.bumps.push(m.a + 0.1), noise('lamp');
    if (m.verb === 'dim') s.lit.to(m.a, end, 0), s.dark.to(m.a, end, 1), noise('slide-down', m.a, 0.7);
    if (m.verb === 'shake') s.shakes.push([m.a, m.b]), noise('boing', m.a, 0.7);
    if (m.verb === 'squeeze') s.size.to(m.a, end, 0.62, heavy), noise('squeeze');
    if (m.verb === 'cut' || m.verb === 'mend') {
      const link = links[Math.min(at, n - 2)]!, snap = m.a + long * 0.25, x = link.path.x(0.5), y = link.path.y(0.5);
      if (m.verb === 'cut') {
        link.cut.to(snap, snap + 0.7, 1, ease.bounce);
        noise('crack', snap);
        // whoever stands behind the gap gets nothing any more: one after the other they go dark
        stations.slice(Math.min(at, n - 2) + 1).forEach((far, j) => {
          far.lit.to(snap + 0.4 + 0.3 * j, snap + 1.1 + 0.3 * j, 0);
          far.dark.to(snap + 0.4 + 0.3 * j, snap + 1.1 + 0.3 * j, 1);
        });
      } else {
        link.cut.to(m.a, m.a + long * 0.6, 0, ease.both);
        noise('click', m.a + long * 0.6);
        for (const far of stations.slice(Math.min(at, n - 2) + 1)) far.dark.to(m.a + long * 0.6, end, 0);
      }
      look = { x, y, w: R * 4.6, h: R * 3.4 };
    }
    if (m.verb === 'repeat') {
      const each = 0.95;
      for (let t = m.a; t < Math.min(ctx.length, (moves.slice(i + 1).find((x) => x.verb === 'cut')?.a ?? Infinity)) - 0.3; t += each) {
        run(last[0], last[1], t, t + each * 0.85);
        if (t < m.b) noise('zap', t, 0.6);
      }
      stations[last[1]]!.lit.to(m.a, m.b, 1);
      look = { x: 0, y: middle, w: W, h: H };
    }
    eye.follow(m, look, moves[i + 1], 0.12, 0.3);
  });

  const heads = Array.from({ length: 2 }, () => ({ art: ctx.paper(opts.pulse ?? 'spark'), halo: glow(tone, 2.3), tail: [1, 2, 3].map(() => glow(tone, 1)) }));
  heads.forEach((h) => group.add(h.art.group, h.halo, ...h.tail));
  const line = opts.line ? ctx.label(opts.line) : null;
  if (line) group.add(line.group);
  /** Where a run is at second u: on which link, how far. */
  const on = (r: Run, u: number) => {
    const legs = r.stops.length - 1, q = clamp((u - r.a) / (r.b - r.a)) * legs, leg = Math.min(legs - 1, Math.floor(q)), from = r.stops[leg]!, to = r.stops[leg + 1]!, k = ease.soft(q - leg);
    return { link: Math.min(from, to), k: to > from ? k : 1 - k, back: to < from, q: q - leg, leg, last: leg === legs - 1 };
  };

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u);
      links.forEach((l, i) => {
        const cut = l.cut.at(u), sway = 0.03 * Math.sin(u * 1.3 + i);
        l.halves.forEach((h, side) => {
          h.strip.lay((k, out) => {
            const far = side ? 1 - k : k, { x, y: high, turn } = hang(l, side, far, cut * (1 + 0.06 * Math.sin(u * 2.4 + side)), end), y = high + sway * far;
            const nx = -Math.sin(turn) * 0.12, ny = Math.cos(turn) * 0.12;
            [out[0], out[1], out[2], out[3]] = [x + nx, y + ny, x - nx, y - ny];
          });
        });
        // the way behind the light shines for a while
        let shown = 0;
        l.hot.group.visible = false;
        for (const r of runs) {
          if (u < r.a || u > r.b + 0.7) continue;
          const p = on(r, Math.min(u, r.b)), order = r.stops.findIndex((s, j) => j < r.stops.length - 1 && Math.min(s, r.stops[j + 1]!) === i);
          if (order < 0 || order > p.leg || (r.lost && order === r.stops.length - 2)) continue;
          const full = order < p.leg, end = full ? 1 : p.back ? 1 - p.k : p.k, faint = 1 - ramp(u, r.b, 0.7);
          if (end * faint <= shown) continue;
          shown = end * faint;
          l.hot.group.visible = true;
          l.hot.lay(() => 0.45 * faint, () => sway);
          if (p.back) l.hot.strip.reveal(1, 1 - end);
          else l.hot.strip.reveal(end);
        }
      });
      heads.forEach((h, i) => {
        const r = runs.filter((x) => u >= x.a - 0.05 && u <= x.b + 0.35).at(-1 - i), art = h.art, size = R * 0.86;
        let k = 0, x = 0, y = 0;
        if (r) {
          const p = on(r, u), path = links[p.link]!.path, dead = r.lost && p.last && p.q > 0.48, at = dead ? 0.48 + (p.back ? 0.04 : 0) : p.k;
          const far = Math.min(at, 1 - at) / 0.505, spot = hang(links[p.link]!, at > 0.5 ? 1 : 0, far, links[p.link]!.cut.at(u), end);
          x = spot.x;
          y = spot.y - (dead ? (u - r.a - (r.b - r.a) * ((p.leg + 0.48) / (r.stops.length - 1))) ** 2 * 5 : 0);
          k = ramp(u, r.a - 0.05, 0.15, ease.back) * (1 - ramp(u, dead ? r.a + (r.b - r.a) * ((p.leg + 0.6) / (r.stops.length - 1)) : r.b, 0.3)) * clamp((Math.min(at, 1 - at) * path.long - R * 0.45) / (R * 0.5));
          h.tail.forEach((t, j) => {
            const behind = p.back ? Math.min(1, at + 0.07 * (j + 1)) : Math.max(0, at - 0.07 * (j + 1));
            place(t, path.x(behind), path.y(behind), 0.4);
            t.material.opacity = k * (0.6 - 0.14 * j);
          });
        }
        h.halo.visible = k > 0.01;
        h.tail.forEach((t) => (t.visible = k > 0.01 && !!r));
        place(h.halo, x, y, 0.45);
        h.halo.material.opacity = 0.85 * k;
        const scale = (size / Math.max(art.w, art.h)) * k;
        art.set({ x, y: y - (art.h * scale) / 2, z: 0.62, k: scale, glow: 0.4, rz: 0.1 * Math.sin(u * 9) }, u);
      });
      stations.forEach((s, i) => {
        const lit = clamp(s.lit.at(u)), dark = s.dark.at(u), arrive = ramp(u, 0.15 + i * 0.16, 0.6, ease.back);
        let bump = 0, shake = 0;
        for (const t of s.bumps) if (u > t) bump += Math.exp(-(u - t) * 5) * Math.sin((u - t) * 13);
        for (const [a, b] of s.shakes) shake += tremble(u, a, b, 40);
        const size = s.size.at(u), k = arrive * (0.35 + 0.65 * size) * (1 + 0.14 * bump);
        place(s.holder, s.x + 0.12 * R * shake, s.y + 0.04 * Math.sin(u * 1.2 + i * 1.7), 0.2, 0.12 * shake);
        s.holder.scale.setScalar(Math.max(0.001, k));
        s.bright.visible = lit > 0.02;
        s.bright.scale.setScalar(Math.max(0.01, Math.min(1, lit * 1.1)));
        s.bright.material.surface.glow.value = 0.35 * lit;
        s.halo.visible = lit > 0.02;
        s.halo.material.opacity = 0.6 * lit * (0.9 + 0.1 * Math.sin(u * 5 + i));
        const a = s.art, fit = (R * 1.56) / Math.max(a.w, a.h);
        a.set({ x: 0, y: (-a.h * fit) / 2, z: 0.1, k: fit * size ** 0.4, tint: dark > 0.02 ? '#1c1c44' : warm ? '#ff5a26' : '#ffffff', tintK: dark > 0.02 ? 0.72 * dark : warm ? 0.3 * lit : 0, glow: 0.22 * lit, squash: 0.35 * (1 - size) + 0.12 * bump, bend: 0.12 * shake }, u);
        // upright the last station stands on the table, so its name is beside it
        const last = upright && i === n - 1, side = Math.sign(s.x), under = last ? s.y - R * 0.62 : s.y + (above(i) ? 1 : -1) * (R * (0.35 + 0.65 * size) + 0.26 * large), x = last ? s.x - side * (R + s.label.w * 0.5 * large) : s.x + side * 0.34;
        // (a speaker takes a part of the picture, so the outer names come a little closer)
        const tag = upright ? eye.inside(x, under, 0.5, s.room, cam) : { x: s.x * (crowd && !above(i) ? 0.86 : 1), y: under };
        // a name leaves the picture together with its station, and never by halves
        const edge = upright ? 1 : clamp((0.12 - Math.abs(eye.inside(tag.x, under, 0.5, s.room, cam).x - tag.x)) * 60);
        const seen = edge * clamp((0.3 - Math.abs(tag.y - under)) * 12) * clamp((upright ? 1.3 + s.room.w * 0.4 - Math.abs(tag.x - x) : 1) * 8);
        s.label.set({ x: tag.x, y: tag.y, z: 0.5, k: arrive * seen * large, lit: lit * 0.7 });
      });
      if (line) {
        const at = eye.inside(upright ? 1.05 : 0, upright ? low + H + 0.2 : low + high, 0.3, line, cam), off = Math.abs(at.y - (upright ? low + H + 0.2 : low + high));
        line.set({ ...at, z: 0.3, k: at.k * clamp((0.75 - off) * 40) * ramp(u, 0.8, 0.4, ease.back) });
      }
      return cam;
    },
  };
};
