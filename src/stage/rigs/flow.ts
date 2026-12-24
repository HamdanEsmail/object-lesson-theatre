import * as THREE from 'three';
import { ARTS } from '@shared/words';
import type { Cue, MakeRig } from '../api';
import { clamp, ease, hash, mix, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { Path, type Spot } from './cord';
import { type Sheet, Strip, cardboard, place, sheet } from './cut';
import { Eye } from './eye';
import { Legend } from './legend';
import { Stream } from './stream';
import { Swarm } from './swarm';
import { mergeColour } from './tints';
import { Track, heavy, springy } from './track';

const SPEED: Record<string, number> = { slow: 0.75, steady: 1.7, fast: 4.4, stop: 0, back: -1.9 };
const MUCH: Record<string, number> = { little: 0.34, half: 0.54, nearly: 0.74 };
/** Walls and inside of the channel by what it is. */
const KINDS: [RegExp, { wall: [string, string]; inside: [string, string] }][] = [
  [/vein|vessel|arter|blood|heart|body|throat|gut|nose|lung|mouth|tongue/i, { wall: ['#f5897f', '#c23b48'], inside: ['#8c1f35', '#5a1230'] }],
  [/wire|cable|electr|copper/i, { wall: ['#f3a45c', '#b3591f'], inside: ['#4a2a1c', '#2d1813'] }],
  [/road|street|way|bridge/i, { wall: ['#8fce6a', '#4b8f3d'], inside: ['#5d6472', '#3f4552'] }],
  [/pipe|tap|drain|tube|hose|straw|nozzle/i, { wall: ['#b9c7d6', '#6c7f95'], inside: ['#1f6187', '#123a5c'] }],
  [/air|wind|window|door|room|chimney/i, { wall: ['#f0dfc0', '#b98f5b'], inside: ['#5aa9c9', '#2d6f99'] }],
];

/** So fast the last of it runs out that the channel is empty when the move is over. */
const EMPTYING = 9;
/** How fast everything behind a tight neck moves on when nothing comes through it any more. */
const RUNNING_OUT = 3.2;

/** A channel, cut open along its length. Something streams through it. */
export const flow: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], verbs = moves.map((m) => m.verb);
  const R = upright ? 0.86 : 1.12, WALL = upright ? 0.36 : 0.42, middle = upright ? 3.9 : 2.95;
  const points: Spot[] = upright ? [[-3.6, 5.75], [-1.5, 5.55], [0, 3.9], [1.5, 2.25], [3.6, 2.05]] : [[-7.4, 2.75], [-3.6, 3.12], [0, 2.95], [3.6, 2.78], [7.4, 3.1]];
  const path = new Path(points), look = KINDS.find(([re]) => re.test(`${opts.tube} ${opts.stuff}`))?.[1] ?? { wall: ctx.kind === 'soap' ? ['#f2b04a', '#c26a1e'] : ['#f0a350', '#b9581c'], inside: ctx.kind === 'soap' ? ['#5a2a72', '#3a1750'] : ['#1f4f78', '#123250'] } as const;
  const GATE = 0.34, PLUG = 0.5, HOLE = upright ? 0.66 : (opts.to ?? '') in ARTS ? 0.59 : 0.64;
  group.add(backdrop(ctx.kind, 0, upright ? 4 : 3.1, upright ? 6.4 : 12.4, upright ? 8.6 : 7.2, -2.1));

  // ---------------------------------------------------------------- what the moves do
  const speed = new Track(SPEED.steady!), tight = new Track(0), plugged = new Track(0), shut = new Track(0), hole = new Track(0), press = new Track(0), dried = new Track(0), melted = new Track(0);
  const firstRun = moves.find((m) => m.verb === 'run')?.args[0];
  if (firstRun === 'fast') speed.to(-1, -0.9, SPEED.slow!);
  const firstDoor = verbs.find((v) => v === 'open' || v === 'close'), gated = !!opts.gate || !!firstDoor;
  if (firstDoor === 'open') shut.to(-1, -0.9, 1);
  const drains: number[] = [], runs: number[] = [];
  /** A neck that is nearly shut lets only the middle lane through, and when all stops there, what had already passed it runs out. */
  const pinched = new Track(0), choked = new Track(0);
  const eye = new Eye(ctx, { x: 0, y: middle - (upright ? 0 : 0.1), w: upright ? 5.3 : 10.6, h: upright ? 7 : 5.3 });
  const at = (k: number, w: number, h = w * 0.55) => ({ x: path.x(k), y: path.y(k), w, h });
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.9;
    let view = { x: 0, y: middle, w: upright ? 4.4 : 8.4, h: 4.2 };
    const noise = (n: Cue['noise'], t = m.a, gain = 1) => n && cues.push({ t, noise: n, gain });
    if (m.verb === 'run') {
      const v = SPEED[m.args[0] ?? 'steady'] ?? 1.7, neck = v === 0 && tight.end >= MUCH.half!;
      speed.to(m.a, m.a + long * 0.4, neck ? RUNNING_OUT : v);
      choked.to(m.a, m.a + 0.1, neck ? 1 : 0);
      // out of a tight nozzle it shoots all the faster: there nothing is held back
      if (v > 2) pinched.to(m.a, m.a + 0.1, 0);
      runs.push(m.a);
      if (dried.end > 0) dried.to(m.a, m.a + long * 0.7, 0);
      noise(v > 2 ? 'whoosh' : v < 0 ? 'slide-down' : v === 0 ? 'thud' : 'hum', m.a, 0.7);
    }
    if (m.verb === 'narrow') tight.to(m.a, end, MUCH[m.args[0] ?? 'half'] ?? 0.54, heavy), pinched.to(m.a + long * 0.4, m.a + long * 0.5, m.args[0] === 'nearly' ? 1 : 0), noise('squeeze'), (view = at(0.5, upright ? 3.6 : 5));
    if (m.verb === 'widen') pinched.to(m.a, m.a + 0.1, 0), choked.to(m.a, m.a + 0.1, 0), tight.to(m.a, end, tight.end > 0.1 && !m.args[0] ? 0 : -0.62 * (MUCH[m.args[0] ?? 'half'] ?? 0.54), heavy), noise('stretch'), (view = at(0.5, upright ? 3.8 : 5.6));
    if (m.verb === 'block') {
      const bang = m.a + long * 0.4;
      plugged.to(m.a, bang, 1, ease.in);
      press.to(bang, bang + 2.4, 1);
      noise('thud', bang);
      view = at(0.46, upright ? 4 : 6);
    }
    if (m.verb === 'clear') {
      plugged.to(m.a, m.a + long * 0.45, 0, ease.in);
      press.to(m.a + long * 0.2, m.a + long * 0.7, 0, springy);
      noise('pop');
      view = at(0.52, upright ? 4 : 6.4);
    }
    if (m.verb === 'open' || m.verb === 'close') {
      shut.to(m.a, m.a + long * 0.6, m.verb === 'close' ? 1 : 0, m.verb === 'close' ? ease.bounce : heavy);
      noise('door');
      view = at(GATE + 0.03, upright ? 3.6 : 5);
    }
    if (m.verb === 'leak') hole.to(m.a, m.a + long * 0.5, 1, springy), noise('crack'), noise('drip', m.a + long * 0.6), (view = { ...at(HOLE, upright ? 3.7 : 5.2), y: path.y(HOLE) - 0.7 });
    if (m.verb === 'dry') {
      dried.to(m.a, end, 1, ease.line);
      speed.to(m.a, end, SPEED.slow!);
      noise('slide-down', m.a, 0.7);
      for (const j of [0, 1, 2]) noise('drip', m.a + long * (0.15 + 0.3 * j ** 1.4), 0.8 - 0.2 * j);
    }
    if (m.verb === 'dissolve') melted.to(m.a, end, 1, ease.line), noise('bubble'), noise('sparkle', m.a + long * 0.4, 0.5);
    if (m.verb === 'load' && melted.end > 0) melted.to(m.a, m.a + 0.1, 0);
    if (m.verb === 'load') noise('pop'), (view = at(upright ? 0.3 : 0.28, upright ? 4 : 6.4));
    if (m.verb === 'unload') noise('pop', m.a + 0.2), (view = { ...at(upright ? 0.76 : 0.78, upright ? 4 : 5.6), y: path.y(0.78) - 0.6 });
    if (m.verb === 'drain') {
      drains.push(m.a);
      speed.to(m.a, m.a + 0.4, EMPTYING);
      noise('slide-down');
    }
    eye.follow(m, view, moves[i + 1]);
  });
  const loads = moves.filter((m) => m.verb === 'load'), unloads = moves.filter((m) => m.verb === 'unload');
  // things that are to be unloaded but were never loaded came along from the beginning
  if (unloads.length && !loads.length) loads.push({ ...unloads[0]!, a: -9, b: -8 });

  const bell = (k: number, wide = 0.13) => Math.exp(-(((k - 0.5) / wide) ** 2));
  /** Half the width of the channel at a place, as a share of the usual one. */
  const share = (k: number, t: number) => {
    const n = tight.at(t), p = press.at(t);
    return 1 - n * bell(k, n < 0 ? 0.3 : 0.13) + p * 0.13 * ramp(k, 0.12, 0.2) * (1 - ramp(k, PLUG - 0.07, 0.06));
  };
  const lanes = 3, size = upright ? 0.56 : 0.72, n = upright ? 33 : 42;
  /** Blood is dark until it has got its oxygen. */
  const dark = /blood/i.test(opts.stuff ?? '') && !!opts.carry;
  const stream = new Stream({
    length: ctx.length, long: path.long, size, n, lanes, speed: (t) => speed.at(t), width: share,
    walls: [{ k: PLUG, shut: (t) => plugged.at(t) > 0.85 }, { k: 0.46, shut: (t, lane) => choked.at(t) > 0.5 || (pinched.at(t) > 0.5 && lane !== 1) }, { k: GATE + 0.035, shut: (t) => gated && shut.at(t) > 0.6 }],
    hole: { k: HOLE, open: (t) => hole.at(t) > 0.5 },
    drained: (t) => drains.some((d) => t >= d && !runs.some((r) => r > d && t >= r)), loads, unloads,
  });

  // ---------------------------------------------------------------- the paper
  const tube = (pair: readonly [string, string], specks: string) => cardboard(pair[0], pair[1], { colour: specks, n: 46, size: 4 }, 1024, 72);
  const inside = new Strip(80, cardboard(look.inside[1], look.inside[0], { colour: 'rgba(255,255,255,.07)', n: 70, size: 5 }, 1024, 160), { rim: 0, shadow: false });
  const lining = [1, -1].map((side) => ({ side, strip: new Strip(80, tube([look.wall[1], look.wall[1]], 'rgba(0,0,0,.08)'), { rim: 0 }) }));
  const walls = [1, -1].map((side) => ({ side, strip: new Strip(80, tube(side > 0 ? look.wall : [look.wall[1], look.wall[0]], 'rgba(255,255,255,.16)'), { rim: 0.055 }) }));
  inside.group.position.z = -0.7;
  lining.forEach((l) => ((l.strip.group.position.z = -0.35), l.strip.material.color.setScalar(0.62)));
  walls.forEach((w) => (w.strip.group.position.z = 0.3));
  const stuff = new Swarm(ctx.paper(opts.stuff!), n), cargo = opts.carry ? new Swarm(ctx.paper(opts.carry), n + 34) : null;
  group.add(inside.group, ...lining.map((l) => l.strip.group), ...walls.map((w) => w.strip.group), stuff.mesh);
  if (cargo) group.add(cargo.mesh);
  const cut = sheet('<path d="M6 52L22 16L40 30L58 6L80 28L104 8L122 30L144 14L158 48L140 82L116 70L96 94L72 72L48 90L28 74Z" fill="#1c0f24"/>', 164, 100, R * 1.15, { rim: 4 });
  group.add(cut);
  const leaf = () => {
    const pivot = new THREE.Group(), flap: Sheet = sheet('<path d="M8 22Q8 6 26 6H170Q194 10 194 28Q194 46 170 50H26Q8 50 8 34Z" fill="#c98a12"/><path d="M12 20Q12 10 28 10H168Q186 13 187 24Q120 34 12 30Z" fill="#ffd257"/><circle cx="24" cy="28" r="9" fill="#8a5a08"/>', 200, 56, R * 1.2);
    flap.position.x = R * 0.55;
    pivot.add(flap);
    group.add(pivot);
    return pivot;
  };
  const leaves = gated ? [leaf(), leaf()] : [];
  const plugId = moves.find((m) => m.verb === 'block')?.args[0], plug = plugId ? ctx.paper(plugId) : null;
  const cork = plug ? null : sheet('<path d="M30 22Q100 2 170 22L156 178Q100 198 44 178Z" fill="#8a5a30"/><path d="M34 26Q100 8 160 24L148 172Q96 188 50 172Z" fill="#c98f52"/><g fill="#8a5a30"><circle cx="70" cy="60" r="7"/><circle cx="120" cy="90" r="9"/><circle cx="82" cy="128" r="8"/><circle cx="128" cy="146" r="6"/><circle cx="104" cy="44" r="5"/></g>', 200, 200, R * 1.7);
  if (plug) group.add(plug.group);
  if (cork) group.add(cork);
  // an end that is a picture needs no name
  const names = (['tube', 'gate', 'from', 'to'] as const).filter((p) => opts[p] && !(p !== 'tube' && p !== 'gate' && opts[p]! in ARTS)).map((part) => {
    const label = ctx.label(opts[part]!), k = part === 'tube' ? (gated && !upright ? 0.6 : 0.5) : part === 'gate' ? GATE : part === 'from' ? (upright ? 0.17 : 0.2) : upright ? 0.83 : 0.8;
    group.add(label.group);
    return { part, label, k, up: part === 'tube' || part === 'gate' ? 1 : -1 };
  });
  // what streams there, what it carries and what is stuck in it: nobody should have to guess
  const legends = [opts.stuff, opts.carry].filter((id) => id !== undefined).map((id) => new Legend(ctx, group, id)), stuckName = plugId ? ctx.label(plugId) : null;
  if (stuckName) group.add(stuckName.group);
  /** Ends that are things stand there as pictures, in front of the two mouths of the channel: a pot, a finger, the lungs. */
  const ends = (['from', 'to'] as const).flatMap((part) => {
    const word = opts[part];
    if (!word || !(word in ARTS)) return [];
    const picture = ctx.paper(word);
    group.add(picture.group);
    return [{ part, picture, face: /finger|person|baby|cat|dog|hand|foot/.test(word) }];
  });
  /** A point beside the middle line. */
  const beside = (k: number, aside: number, out: { x: number; y: number }) => {
    const turn = path.turn(k);
    out.x = path.x(k) - Math.sin(turn) * aside;
    out.y = path.y(k) + Math.cos(turn) * aside;
    return out;
  };
  const p = { x: 0, y: 0 };
  /** Where the things that wait or were unloaded lie: a little heap. */
  const heap = (i: number, right: boolean) => {
    const row = i < 5 ? 0 : i < 9 ? 1 : i < 12 ? 2 : 3, first = [0, 5, 9, 12][row]!, wide = 5 - row, s = size * 0.62;
    p.x = (right ? ((opts.to ?? '') in ARTS ? (upright ? 0.45 : 1.3) : upright ? 1.45 : 3.5) : upright ? -1.45 : -3.5) + ((Math.min(i, 13) - first) - (wide - 1) / 2) * s;
    p.y = (upright && !right ? path.y(0.2) - R - WALL - 1.75 : upright ? 0.12 : 0.5) + row * s * 0.8 + s * 0.4;
    return p;
  };

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), t = clamp(u, 0, ctx.length), beat = 0.012 * Math.sin(u * 5);
      const wide = (k: number) => R * (share(k, t) + beat * Math.sin(k * 20 - u * 3));
      const across = (from: (k: number) => number, to: (k: number) => number) => (k: number, out: [number, number, number, number]) => {
        beside(k, from(k), p);
        [out[0], out[1]] = [p.x, p.y];
        beside(k, to(k), p);
        [out[2], out[3]] = [p.x, p.y];
      };
      const dry = dried.at(u), melt = melted.at(u);
      for (const strip of [inside, ...lining.map((l) => l.strip), ...walls.map((w) => w.strip)]) {
        const c = mergeColour('#e9d3b4'), s = strip.material.surface;
        s.tint.value.set(c.r, c.g, c.b, 0.62 * dry);
        s.wrinkle.value = 0.55 * dry;
      }
      inside.lay(across((k) => wide(k) + 0.1, (k) => -wide(k) - 0.1));
      for (const { side, strip } of lining) strip.lay(across((k) => side * (wide(k) + (side > 0 ? 0.2 : -0.16)), (k) => side * (wide(k) - (side > 0 ? 0.16 : -0.2) - (side > 0 ? 0 : 0.36))));
      for (const { side, strip } of walls) {
        // where the channel gets tight its wall gets thicker and dents from outside too
        const thick = (k: number) => WALL * (1 + 0.5 * Math.max(0, 1 - share(k, t)));
        strip.lay(side > 0 ? across((k) => wide(k) + thick(k), wide) : across((k) => -wide(k), (k) => -wide(k) - thick(k)));
      }

      const run = speed.at(t);
      for (let i = 0; i < n; i++) {
        const d = stream.at(i, t), lane = ((i % lanes) - (lanes - 1) / 2) * 0.62 + 0.1 * (hash(i + 0.7) - 0.5), w = share(d.k, t), grow = 0.88 + 0.24 * hash(i + 0.1);
        const s = size * grow * clamp(0.45 + 0.6 * w, 0.62, 1), aside = lane * Math.max(0.1, R * w - s * 0.36) * 1.35 + 0.05 * Math.sin(u * 2.3 + i * 1.7), turn = path.turn(d.k);
        beside(d.k, aside, p);
        let { x, y } = p, z = -0.12 + 0.05 * (i % 5), spin = turn + 0.22 * Math.sin(u * 1.7 + i * 2.1) + (d.k * path.long * 0.5) * (hash(i) - 0.5), k = s;
        if (d.out >= 0) {
          const q = d.out;
          beside(HOLE, -R - WALL * 0.4, p);
          x = mix(x, p.x, Math.min(1, q * 5)) + (hash(i + 0.9) - 0.5) * 1.1 * q;
          y = mix(y, p.y, Math.min(1, q * 5)) - 3.6 * q * q;
          z = 0.48;
          spin += q * 4 * (hash(i) - 0.5);
          k *= 1 - ramp(q, 1.05, 0.4);
        }
        const left = clamp(((1 - dry) * 1.2 - hash(i + 0.33)) * 5), inView = d.k > -0.05 && d.k < 1.05 && left > 0, gone = clamp(melt * 1.7 - 0.7 * hash(i + 0.21));
        // what has melted in it can still be told from its light
        if (inView) stuff.put(i, x, y, z, k * left, spin, { squash: clamp(run * 0.03, -0.1, 0.14), tint: '#6a1238', tintK: dark ? 0.55 * (d.load < 0 ? 1 : 1 - ramp(d.load, 0.3, 0.4)) : 0, glow: d.load < 0 ? 0 : 0.35 * gone });
        else stuff.hide(i);
        if (!cargo) continue;
        if (d.load < 0 || !inView) cargo.hide(i);
        else {
          const q = d.load > ctx.length ? 1 : ramp(d.load, 0, 0.5, ease.soft), c = heap(i % 14, false);
          cargo.put(i, mix(c.x, x + s * 0.2, q), mix(c.y, y + s * 0.22, q) + Math.sin(q * Math.PI) * 0.6, q < 1 ? 0.6 : z + 0.03, size * 0.62 * (1 - gone) * left, spin * 0.5, { glow: 0.35 });
        }
      }
      stuff.done();
      if (cargo) {
        const taken = loads[0]!?.a > -5 ? ramp(t, loads[0]!.a, 1.2) : 1;
        for (let j = 0; j < 14; j++) {
          const c = heap(j, false);
          if (loads.length && loads[0]!.a > -5 && taken < 1 - j / 14) cargo.put(n + j, c.x, c.y + 0.02 * Math.sin(u * 2 + j), 0.1 + j * 0.006, size * 0.62 * ramp(u, 0.3 + j * 0.03, 0.4, ease.back), 0.3 * (hash(j) - 0.5));
          else cargo.hide(n + j);
        }
        for (let j = 0; j < 20; j++) {
          const e = stream.dropped[j];
          if (!e || t < e.t) {
            cargo.hide(n + 14 + j);
            continue;
          }
          const q = ramp(t, e.t, 0.7), c = heap(j % 14, true), cx = c.x, cy = c.y;
          beside(0.78, (e.lane - 1) * R * 0.5, p);
          cargo.put(n + 14 + j, mix(p.x, cx, q), mix(p.y, cy, ease.in(q)) + Math.sin(q * Math.PI) * 0.5, 0.62 - 0.4 * (q >= 1 ? 1 : 0) + j * 0.006, size * 0.62 * (j > 13 ? 1 - ramp(q, 0.8, 0.2) : 1), q * 2 * (hash(j) - 0.5));
        }
        cargo.done();
      }

      const torn = hole.at(u);
      cut.visible = torn > 0.01;
      beside(HOLE, -wide(HOLE) - WALL * 0.45, p);
      place(cut, p.x, p.y, 0.36, path.turn(HOLE));
      cut.scale.set(Math.max(0.01, torn), Math.max(0.01, torn), 1);
      const closed = shut.at(u);
      leaves.forEach((pivot, i) => {
        const side = i ? -1 : 1, flutter = (1 - closed) * 0.06 * Math.sin(u * 6 + i) * Math.min(1, Math.abs(run));
        beside(GATE, side * (wide(GATE) + 0.04), p);
        place(pivot, p.x, p.y, 0.34, path.turn(GATE) - side * (mix(0.14, 1.12, closed) + flutter));
      });
      const stuck = plugged.at(u), fall = ease.in(clamp(stuck)), w = 2 * wide(PLUG);
      const px = path.x(PLUG), py = path.y(PLUG) + (1 - fall) * 3.4, wobble = 0.05 * Math.sin(u * 7) * press.at(u), hit = pulse(u, moves.find((m) => m.verb === 'block')?.a ?? -9, 1.4) * 0.12;
      if (plug) {
        const k = (w * 1.12) / Math.max(plug.w, plug.h * 0.92);
        plug.set({ x: px, y: py - (plug.h * k) / 2, z: 0.16, k: k * (stuck > 0.01 ? 1 : 0), hidden: stuck < 0.01, rz: wobble + (upright ? 0.8 * path.turn(PLUG) : 0), squash: hit }, u);
      }
      if (cork) {
        cork.visible = stuck > 0.01;
        place(cork, px, py, 0.16, path.turn(PLUG) + wobble);
        cork.scale.setScalar(w / (2 * R));
      }
      const flowing = speed.at(u);
      ends.forEach(({ part, picture, face }, i) => {
        const side = part === 'from' ? -1 : 1, k = Math.min((upright ? 1.7 : 2.7) / picture.h, (upright ? 1.7 : 2.3) / picture.w);
        const reached = cargo ? loads.some((l) => u > l.b + 0.9) : u > 1.4, taking = flowing < -0.4;
        const [x, y] = upright ? [side * 1.75, side < 0 ? path.y(0.1) - R - WALL - 1.75 : 0.35] : [side < 0 ? -3.7 : 3.55, 0.55];
        picture.set({
          x: x + (face && reached ? 0.035 * Math.sin(u * 31) : 0), y: y + 0.03 * Math.sin(u * 2.1 + i), z: 0.85, k: k * ramp(u, 0.2 + i * 0.2, 0.5, ease.back),
          ...(face ? { face: { mood: !reached ? 'calm' as const : taking ? 'scared' as const : 'shocked' as const, look: [-0.7, 0.2] as [number, number] }, tint: taking ? '#6fb7ff' : '#ff5a2a', tintK: reached ? 0.34 : 0 } : {}),
        }, u);
      });
      names.forEach(({ part, label, k, up }, i) => {
        beside(k, up * (wide(k) + WALL * 1.1 + 0.34), p);
        // names of ends stand beside the heap that lies there; upright there is room in the two free corners
        if (part === 'from' || part === 'to') {
          const way = part === 'from' ? 1 : -1;
          if (cargo) [p.x, p.y] = upright ? part === 'from' ? [-1.45, p.y + 0.2] : [-0.75, 0.55] : [-way * (3.5 - size * 1.6 - label.w / 2 - 0.1), p.y - 0.05];
          else if (upright) [p.x, p.y] = part === 'from' ? [-1.45, 2.5] : [p.x + 0.3, p.y];
        } else if (upright) [p.x, p.y] = part === 'gate' ? [1.3, 5.75] : gated ? [-1.4, 1.5] : [1.25, 5.7];
        const { x, y } = p, tag = eye.inside(x, y, 0.6, label, cam), off = part === 'tube' ? 0 : Math.hypot(tag.x - x, tag.y - y);
        const busy = (part === 'gate' && moves.some((m) => (m.verb === 'open' || m.verb === 'close') && u > m.a && u < m.b + 0.6)) || (part === 'tube' && moves.some((m) => ['narrow', 'widen'].includes(m.verb) && u > m.a && u < m.b + 0.6));
        label.set({ x: tag.x, y: tag.y, z: 0.6, k: tag.k * ramp(u, 0.6 + i * 0.18, 0.4, ease.back) * clamp((2.2 - off) * 5), lit: busy ? 0.8 : 0 });
      });
      legends.forEach((legend, i) => legend.draw(u, upright ? -1.35 : i ? 3.6 : -3.6, upright ? 7.1 - i * 0.95 : 5.1, eye, cam));
      if (stuckName) {
        beside(PLUG, -(wide(PLUG) + WALL * 1.1 + 0.36), p);
        const tag = eye.inside(upright ? -1.45 : p.x, upright ? 1.75 + (gated ? 0.6 : 0) : p.y, 0.6, stuckName, cam);
        stuckName.set({ x: tag.x, y: tag.y, z: 0.62, k: tag.k * ease.back(ramp(plugged.at(u), 0.7, 0.3)), lit: 0.8 });
      }
      return cam;
    },
  };
};
