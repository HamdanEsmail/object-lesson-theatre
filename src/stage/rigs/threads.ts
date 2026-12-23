import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { painted } from '../canvas';
import { TAU, clamp, ease, hash, mix, pulse, ramp } from '../math';
import { makeSprite } from '../paper';
import { backdrop } from './backdrop';
import { Strip, glow } from './cut';
import { Eye, type View } from './eye';
import { Legend } from './legend';
import { matterOf } from './matter';
import { Swarm } from './swarm';
import { Track, heavy } from './track';

/** How many strands, in how many pieces each is laid, and how many bridges there are between two neighbours. */
const N = 8, PIECES = 96, RUNGS = 5;
const STUFF: [RegExp, string][] = [
  [/protein|cheese|mozzarella/i, '#ffefbd'], [/dough|gluten|noodle|spaghetti|pasta|starch/i, '#f3d08c'], [/hair|fur/i, '#a8683a'], [/wool|yarn|cotton/i, '#e8879c'],
  [/muscle|meat/i, '#ec6a5e'], [/silk|web|spider/i, '#e6eefc'], [/paper|wood|cellulose/i, '#e9cfa0'], [/rubber|elastic/i, '#e2744a'], [/plastic|nylon|polymer/i, '#5fb0ee'],
];
const toneOf = (name: string) => STUFF.find(([re]) => re.test(name))?.[1] ?? matterOf(name).top;

/** A round strand with a white cut edge and the fine lines of a twisted fibre. */
const fibre = (tone: string) => {
  const css = (k: number, to: string) => `#${new THREE.Color(tone).lerp(new THREE.Color(to), k).getHexString()}`;
  return painted(1024, 48, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 48);
    ([[0, '#fff6e8'], [0.09, '#fff6e8'], [0.1, css(0.4, '#3a1408')], [0.28, tone], [0.4, css(0.6, '#ffffff')], [0.55, tone], [0.89, css(0.45, '#3a1408')], [0.9, '#fff6e8'], [1, '#fff6e8']] as const).forEach(([k, c]) => s.addColorStop(k, c));
    g.fillStyle = s;
    g.fillRect(0, 0, 1024, 48);
    g.lineWidth = 2.5;
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(70,20,10,.2)';
      g.beginPath();
      g.moveTo(i * 17.4, 42);
      g.quadraticCurveTo(i * 17.4 + 12, 26, i * 17.4 + 16, 6);
      g.stroke();
    }
  });
};
/** The little bridge between two strands. */
const rung = () => makeSprite(painted(160, 64, (g) => {
  g.lineCap = 'round';
  for (const [wide, colour] of [[46, '#fff6e8'], [32, '#6a3fc4'], [10, '#b79aff']] as const) {
    g.strokeStyle = colour;
    g.lineWidth = wide;
    g.beginPath();
    g.moveTo(28, 32);
    g.lineTo(132, 32);
    g.stroke();
  }
}), { id: 'rung', height: 0.5 });

/** Long strands seen from near: a knotted heap that is drawn out until all of them lie side by side. */
export const threads: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  const cy = upright ? 4.15 : 3.15, held = !!(opts.left || opts.right), roomy = moves.some((m) => m.verb === 'stretch'), LONG = (upright ? (held ? 2.5 : 3.2) : held ? 3.75 : 4.7) * (roomy ? 0.88 : 1), HEAP = upright ? 2.0 : 2.5, HIGH = upright ? 2.1 : 1.7;
  const usual = 0.29, gathers = moves.some((m) => m.verb === 'gather'), apart = gathers ? 0.6 : 0.5, TOUCHING = 0.3;
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.1, upright ? 6.5 : 12.6, upright ? 8.6 : 7.2, -2));

  const picture = fibre(toneOf(opts.strands ?? '')), strands = Array.from({ length: N }, (_, i) => {
    const strip = new Strip(PIECES, picture, { rim: 0 });
    strip.material.color.setScalar([1, 0.86, 0.94][i % 3]!);
    strip.group.position.z = -0.5 + 0.07 * ((i * 5) % N);
    group.add(strip.group);
    return { strip, x: new Float32Array(PIECES + 1), y: new Float32Array(PIECES + 1), w: new Float32Array(PIECES + 1) };
  });
  const linked = moves.some((m) => m.verb === 'link'), rungs = linked ? new Swarm(rung(), (N - 1) * RUNGS) : null;
  const between = opts.between ? new Swarm(ctx.paper(opts.between), 18) : null, sweep = glow('#fff0b8', upright ? 3 : 3.6);
  for (const swarm of [rungs, between]) if (swarm) group.add(swarm.mesh);
  group.add(sweep);
  const holders = (['left', 'right'] as const).filter((part) => opts[part]).map((part) => {
    const art = ctx.paper(opts[part]!);
    group.add(art.group);
    return { art, side: part === 'left' ? -1 : 1 };
  });
  const name = ctx.label(opts.strands ?? ''), legend = opts.between ? new Legend(ctx, group, opts.between) : null;
  group.add(name.group);

  // ---------------------------------------------------------------- what the moves do
  const first = moves[0]?.verb, heaped = first === 'pull' || first === 'tangle', pulled = new Track(heaped ? 0 : 1), writhe = new Track(0), long = new Track(1), thick = new Track(1), curl = new Track(0), slid = new Track(0), bridges = new Track(0), near = new Track(0);
  const plucks: number[] = [], sweeps: number[] = [];
  let torn = Infinity;
  const whole: View = { x: 0, y: upright ? 3.95 : 3.05, w: upright ? 5.5 : 11.4, h: upright ? 8 : 5.9 }, eye = new Eye(ctx, whole);
  const straight = (a: number, b: number) => pulled.end < 1 && pulled.to(a, b, 1);
  moves.forEach((m, i) => {
    const lasts = m.b - m.a, end = m.a + lasts * 0.9, noise = (n: Cue['noise'], t = m.a, gain = 1) => n && cues.push({ t, noise: n, gain });
    let look: View = { ...whole, w: whole.w * 0.92, h: whole.h * 0.9 };
    if (m.verb === 'tangle') {
      if (pulled.end > 0) pulled.to(m.a, end, 0, ease.both);
      writhe.to(m.a, m.b + 0.3, writhe.end + 1, ease.soft);
      curl.to(m.a, end, 0);
      long.to(m.a, end, 1);
      thick.to(m.a, end, 1);
      noise('squeeze'), noise('slide-down', m.a + 0.2, 0.6);
    }
    if (m.verb === 'pull') {
      const done = m.a + lasts * 0.72;
      pulled.to(m.a, done, 1, ease.line);
      curl.to(m.a, done, 0);
      slid.to(m.a, done, 0);
      long.to(m.a, done, Math.max(1, long.end));
      thick.to(m.a, done, Math.min(1, thick.end));
      plucks.push(done);
      sweeps.push(done);
      noise('stretch'), noise('slide-up', m.a + 0.2, 0.8), noise('sparkle', done);
      look = whole;
    }
    if (m.verb === 'stretch') {
      straight(m.a, m.a + lasts * 0.4);
      curl.to(m.a, end, 0);
      long.to(m.a, end, Math.min(1.32, long.end * 1.32), heavy);
      thick.to(m.a, end, Math.max(0.42, thick.end * 0.55), heavy);
      plucks.push(end);
      noise('stretch'), noise('slide-up', m.a + 0.3, 0.6);
      look = whole;
    }
    if (m.verb === 'snap' && torn === Infinity) {
      straight(m.a, m.a + lasts * 0.25);
      curl.to(m.a, m.a + lasts * 0.25, 0);
      bridges.to(m.a, m.a + lasts * 0.3, 0);
      torn = m.a + lasts * 0.34;
      noise('stretch');
      for (const j of [0, 2, 4, 6]) noise('crack', torn + tearing(j), 0.8);
    }
    if (m.verb === 'curl') {
      straight(m.a, m.a + lasts * 0.4);
      curl.to(m.a, end, 1);
      noise('slide-down'), noise('boing', m.a + lasts * 0.6, 0.6);
    }
    if (m.verb === 'link') {
      straight(m.a, m.a + lasts * 0.4);
      bridges.to(m.a + lasts * (pulled.at(m.a) < 1 ? 0.35 : 0.05), end, 1, ease.line);
      for (const j of [0, 1, 2, 3]) noise('click', m.a + lasts * (0.2 + 0.18 * j), 0.7);
      look = { x: 0, y: cy, w: upright ? 4.4 : 7, h: 4.2 };
    }
    if (m.verb === 'gather' || m.verb === 'part') {
      straight(m.a, m.a + lasts * 0.4);
      curl.to(m.a, m.a + lasts * 0.4, 0);
      near.to(m.a + lasts * 0.1, end, m.verb === 'gather' ? 1 : 0, heavy);
      noise(m.verb === 'gather' ? 'squeeze' : 'stretch'), noise(m.verb === 'gather' ? 'slide-down' : 'slide-up', m.a + 0.2, 0.6);
      if (m.verb === 'gather') noise('click', end, 0.8);
      look = whole;
    }
    if (m.verb === 'unlink') bridges.to(m.a, end, 0, ease.line), noise('pop', m.a + 0.2), noise('pop', m.a + 0.6, 0.7);
    if (m.verb === 'slide') {
      straight(m.a, m.a + lasts * 0.4);
      slid.to(m.a, end, slid.end > 0 ? -1 : 1);
      noise('whoosh', m.a, 0.7);
      look = whole;
    }
    if (m.verb === 'swell') thick.to(m.a, end, Math.min(1.85, thick.end * 1.85), heavy), noise('bubble'), noise('squeeze', m.a + 0.3, 0.6);
    if (m.verb === 'shrink') {
      long.to(m.a, end, long.end * 0.58, heavy);
      thick.to(m.a, end, Math.min(1.7, thick.end * 1.35), heavy);
      noise('squeeze'), noise('slide-down', m.a + 0.2, 0.6);
    }
    eye.follow(m, look, moves[i + 1]);
  });

  // ---------------------------------------------------------------- where everything is
  /** Writes down the middle line and the width of strand i. `s` runs along the strands, `t` across. */
  const trace = (i: number, u: number) => {
    const { x, y, w } = strands[i]!, seed = i * 7.3 + 1, half = LONG * long.at(u) * (1 - 0.2 * curl.at(u)), far = pulled.at(u), curled = curl.at(u), fat = thick.at(u), offset = (i % 2 ? 1 : -1) * 0.85 * slid.at(u);
    const row = (i - (N - 1) / 2) * Math.max(mix(apart, TOUCHING, near.at(u)), usual * fat * 0.98), rip = torn + tearing(i), tear = u - rip, open = tear > 0 ? ease.out(clamp(tear / 0.55)) : 0, neck = clamp((u - torn + 0.55) / 0.55) * 0.7, at = (hash(seed + 0.9) - 0.5) * 1.3;
    let shiver = 0;
    for (const p of plucks) if (u > p) shiver += 0.13 * Math.exp(-(u - p) * 3) * Math.sin((u - p) * 30 + i);
    const [f, g, h, l] = [1.05 + 0.6 * hash(seed), 1.3 + 0.7 * hash(seed + 0.1), 2.6 + hash(seed + 0.2), 2.3 + 1.2 * hash(seed + 0.3)], [a, b, c, d] = [hash(seed + 0.4) * TAU + 1.3 * writhe.at(u), hash(seed + 0.5) * TAU + 1.7 * writhe.at(u), hash(seed + 0.6) * TAU, hash(seed + 0.7) * TAU];
    for (let j = 0; j <= PIECES; j++) {
      const k = j / PIECES, left = j <= PIECES / 2, q = left ? 2 * k : 2 * (1 - k); // 0 at the end that is held, 1 in the middle
      // side by side
      let s = mix(left ? -half : half, tear > 0 ? at : 0, q) + offset, t = row + 0.03 * Math.sin(k * 11 + u * 1.2 + i * 2) + shiver * Math.sin(k * TAU);
      const turn = k * TAU * (upright ? 5 : 7) + i * 1.9 + 0.12 * Math.sin(u * 1.6), r = 0.36 * curled;
      s += r * Math.sin(turn);
      t += r * Math.cos(turn);
      if (open) {
        // the torn end springs back and rolls up
        const from = 0.6, e = ramp(q, from, 1 - from, ease.line), side = left ? -1 : 1, bow = e * TAU * (0.8 + 0.3 * hash(seed + side)) * (1 + 0.16 * Math.exp(-tear * 2.2) * Math.sin(tear * 15)), round = 0.4 * (1 - 0.45 * e);
        const stop = at + side * (1.25 + 0.5 * hash(seed + 0.8 * side));
        s = mix(s, mix(side * half, stop, Math.min(1, q / from)) - side * round * Math.sin(bow) + offset, open);
        t += (i % 2 ? 1 : -1) * round * (1 - Math.cos(bow)) * open;
      }
      // in the heap; the two ends stick out of it
      if (far < 1) {
        const free = ramp(Math.min(k, 1 - k), 0, 0.14), p = ease.both(clamp(far * 1.6 - 0.6 * q)), breathe = 0.05 * Math.sin(u * 1.1 + k * 5 + i);
        const hs = HEAP * (0.74 * Math.sin(TAU * f * k + a) + 0.24 * Math.sin(TAU * h * k + c)) + breathe, ht = HIGH * (0.76 * Math.sin(TAU * g * k + b) + 0.24 * Math.sin(TAU * l * k + d)) + breathe;
        s = mix(mix((left ? -1 : 1) * LONG * 0.68, hs, free), s, p);
        t = mix(mix(row * 0.55, ht, free), t, p);
      }
      x[j] = upright ? t : s;
      y[j] = upright ? cy - s : cy + t;
      const tip = Math.min(1, 0.35 + 0.65 * Math.min(k, 1 - k) * 40), ripped = tear > 0 ? clamp(((1 - q) * PIECES * 0.5 - 1) / 5) : 1 - neck * ramp(q, 0.75, 0.25);
      w[j] = usual * fat * tip * ripped * (1 + 0.1 * Math.sin(k * 23 + i * 2)) * (1 + 0.12 * (1 - far));
    }
  };
  const lay = (i: number) => {
    const { strip, x, y, w } = strands[i]!;
    let j = 0;
    strip.lay((_, o) => {
      // the direction comes from the same side of a tear
      const cut = PIECES / 2, a = Math.max(j > cut ? cut + 1 : 0, j - 1), b = Math.min(j <= cut && torn < Infinity ? cut : PIECES, j + 1), dx = x[b]! - x[a]!, dy = y[b]! - y[a]!, d = Math.max(1e-5, Math.hypot(dx, dy)), h = w[j]! / 2;
      o[0] = x[j]! - (dy / d) * h;
      o[1] = y[j]! + (dx / d) * h;
      o[2] = x[j]! + (dy / d) * h;
      o[3] = y[j]! - (dx / d) * h;
      j++;
    });
  };
  /** Halfway between a strand and its neighbour. */
  const gap = (i: number, j: number) => {
    const p = strands[i]!, q = strands[i + 1]!, dx = q.x[j]! - p.x[j]!, dy = q.y[j]! - p.y[j]!;
    return { x: (p.x[j]! + q.x[j]!) / 2, y: (p.y[j]! + q.y[j]!) / 2, far: Math.hypot(dx, dy), turn: Math.atan2(dy, dx) };
  };

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), there = ramp(u, 0.1, 0.6, ease.out), far = pulled.at(u);
      strands.forEach(({ strip }, i) => {
        trace(i, u);
        lay(i);
        strip.reveal(there);
        strip.material.surface.glow.value = sweeps.reduce((sum, t) => sum + 0.3 * pulse(u, t + 0.07 * i, 0.6), 0);
      });
      if (rungs) {
        for (let n = 0; n < rungs.n; n++) {
          const i = n % (N - 1), column = Math.floor(n / (N - 1)), j = Math.round(((column + 0.35 + 0.35 * (i % 2)) / RUNGS) * PIECES), g = gap(i, j), k = clamp((bridges.at(u) * 1.6 - 0.6 * hash(n * 3.1)) * 1.3) * (g.far < 1.1 ? 1 : 0);
          // between strands that touch there is no room: there the bridge lies over both like a clamp
          const clamps = g.far < apart * 0.8;
          rungs.put(n, g.x, g.y, clamps ? 0.06 : -0.58, k > 0.01 ? (g.far + 0.12) * ease.back(k) : 0, g.turn);
        }
        rungs.done();
      }
      if (between) {
        for (let n = 0; n < between.n; n++) {
          const i = (n * 3) % (N - 1), j = Math.round((0.08 + 0.84 * ((n + 0.5 * hash(n)) / between.n)) * PIECES), g = gap(i, j), p = ease.both(far);
          const hs = HEAP * 0.95 * (hash(n + 0.1) * 2 - 1), ht = HIGH * 0.95 * (hash(n + 0.2) * 2 - 1), swim = 0.06 * Math.sin(u * 1.4 + n * 2);
          between.put(n, mix(upright ? ht : hs, g.x, p) + swim, mix(cy + (upright ? hs : ht), g.y, p) + swim, 0.2 + 0.01 * (n % 5), 0.46 * there, 0.2 * Math.sin(u + n));
        }
        between.done();
      }
      // a light runs along them when they lie in line
      const run = sweeps.findLast((t) => u >= t), q = run === undefined ? 1 : clamp((u - run) / 1.1);
      sweep.visible = q < 1;
      sweep.position.set(upright ? 0 : mix(-LONG, LONG, q), upright ? cy + mix(LONG, -LONG, q) : cy, 0.5);
      sweep.material.opacity = 0.55 * Math.sin(q * Math.PI);
      holders.forEach(({ art, side }) => {
        const j = side < 0 ? 0 : PIECES, middle = strands.reduce((sum, s) => sum + (upright ? s.y[j]! : s.x[j]!), 0) / N, k = (1.7 / Math.max(art.w, art.h)) * ramp(u, 0.3, 0.6, ease.back), strain = 0.03 * Math.sin(u * 24) * pulse(far, 0.02, 0.96);
        const x = upright ? 0 : middle + side * 0.45, y = upright ? middle - side * 0.45 : cy;
        art.set({ x: x + strain, y: y - (art.h * k) / 2, z: 0.4, k, rz: side * 0.12 * pulse(far, 0, 1) }, u);
      });
      const high = cy + (upright ? (held ? 4.1 : 3.55) : 2.35), beside = legend && !upright, tag = eye.inside(beside ? -2.6 : 0, high + (legend && upright ? 1.05 : 0), 0.8, name, cam);
      name.set({ x: tag.x, y: tag.y, z: 0.8, k: tag.k * ramp(u, 0.5, 0.5, ease.back) });
      legend?.draw(u, beside ? 2.6 : 0, high, eye, cam);
      return cam;
    },
  };
};
/** They do not tear all at once: seconds after the first one. */
const tearing = (i: number) => 0.07 * ((i * 3) % N);
