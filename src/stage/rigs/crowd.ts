import * as THREE from 'three';
import type { Cue, MakeRig, PaperSprite, TimedMove } from '../api';
import type { Colour } from '@shared/words';
import { TAU, clamp, ease, hash, mix, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { Strip, cardboard, glow, place, sheet } from './cut';
import { Eye } from './eye';
import { Halos, Swarm, apart } from './swarm';
import { Legend } from './legend';
import { COLD, HOT, PAINT } from './tints';
import { Track, springy, tremble } from './track';

const MOST = 46;
/** In these the tiny things keep their places, whatever happens; they can only tremble. */
const SOLID = /spoon|fork|knife|metal|pan|wood|ice|solid|crystal|iron|copper|steel|silver|gold|rock|stone|glass|handle|plate|cup|mug|wall/i;
const PALE = /bubble|steam|air|ice|snow|cloud|bub/i;
/** Crowds that do not glow when they run: a rush of people is not hot. */
const NEVER_HOT = /person|people|coin|money|car|blood|bee|germ|virus|letter|phone|star|smell|baby|bird|fish|cell|seed|dust/i;

/** What points somewhere keeps its place and only turns: jumbled means every which way, in order means all the same way. */
const AIMS = /arrow|magnet|needle|compass/i;

/** How somebody looks who no longer works. */
const ASLEEP = '#8a8798';
/** A box that has been opened is no longer called closed. */
const CLOSED = /\b(?:(?:still|tightly|firmly) )?(?:closed|sealed|unopened|shut|locked|corked)\b/i;

/** One kind of tiny things: where they live, how wild they are, what has become of them. */
class Kind {
  readonly swarm: Swarm;
  /** The room in which they live: its middle and half its size, in shares of the box from -1 to 1. */
  readonly x: Track; readonly y: Track; readonly w: Track; readonly h: Track;
  readonly there: Track;
  /** 0 when they are out of work: grey and still. */
  readonly awake = new Track(1);
  /** The way that they have run, sixty times a second. */
  run = new Float32Array(1);
  readonly turned: { swarm: Swarm; at: number; long: number }[] = [];
  readonly escapes: { m: TimedMove; from: number; to: number }[] = [];
  readonly colours: { css: string; at: number; long: number }[] = [];
  readonly arrivals: { m: TimedMove; from: number }[] = [];
  /** Its first place in the lists of everybody. */
  first = 0;
  n: number;
  readonly aims: boolean;
  constructor(readonly paper: PaperSprite, n: number, side: number, x: number, w: number) {
    this.n = n;
    this.aims = AIMS.test(paper.id);
    this.swarm = new Swarm(paper, MOST);
    this.x = new Track(x);
    this.w = new Track(w);
    this.y = new Track(0);
    this.h = new Track(1);
    this.there = new Track(1);
    this.seed = side * 100;
  }
  readonly seed: number;
  home(a: number, b: number, x: number, y: number, w: number, h: number): void {
    this.x.to(a, b, x);
    this.y.to(a, b, y);
    this.w.to(a, b, w);
    this.h.to(a, b, h);
  }
}

/** Rows that are full, as far as the shape of the room allows it. */
function columnsFor(n: number, wide: number): number {
  let best = 1, least = Infinity;
  for (let c = 1; c <= n; c++) {
    const rows = Math.ceil(n / c), off = Math.abs(Math.log(c / rows / wide)) + ((rows * c - n) / c) * 0.7;
    if (off < least) [best, least] = [c, off];
  }
  return best;
}

/** A box seen from the inside. Tiny things stand in rows, drift, race, gather, rise, escape. */
export const crowd: MakeRig = (ctx) => {
  const { opts, moves, aspect } = ctx, upright = aspect < 1;
  const group = new THREE.Group(), cues: Cue[] = [];
  const W = upright ? 5.3 : 8.2, H = upright ? 5.9 : 4.7, floor = 0.35, middle = floor + H / 2;
  const shell = opts.shell ?? 'closed', boxed = shell !== 'none', warm = !NEVER_HOT.test(`${opts.a} ${opts.box}`), solid = SOLID.test(opts.box ?? '');
  const count = (word: string | undefined, usual: number) => clamp(Number(word ?? usual) || usual, 1, 36);
  const two = !!opts.b, na = count(opts.na, 14), nb = two ? count(opts.nb, 8) : 0;
  const a = new Kind(ctx.paper(opts.a!), na, 1, 0, 1), b = two ? new Kind(ctx.paper(opts.b!), nb, 2, 0, 1) : null, kinds = b ? [a, b] : [a];
  const kindOf = (word?: string) => (word === 'b' && b ? b : a);
  const most = kinds.reduce((sum, k) => sum + k.n, 0) + moves.reduce((sum, m) => sum + (m.verb === 'add' ? Number(m.args[1]) || 3 : 0), 0);
  const size = clamp(Math.sqrt((W * H) / most) * (two ? 0.74 : 0.82), 0.5, 1.35);

  // ---------------------------------------------------------------- the box
  const set = new THREE.Group();
  group.add(backdrop(ctx.kind, 0, 3.3, upright ? 7 : 11, upright ? 8 : 7.4, -2.2), set);
  const wood = (dark: string, light: string) => cardboard(light, dark, { colour: 'rgba(255,255,255,.12)', n: 40, size: 3 }, 640, 96);
  const tones = ctx.kind === 'soap' ? { back: '#3e1746', deep: '#6b2a6e', wall: '#c84f7a', dark: '#8c2a5c' } : { back: '#0f2c4a', deep: '#1f5478', wall: '#d98b3a', dark: '#9a5418' };
  const back = place(sheet(`<rect x="0" y="0" width="200" height="${(200 * H) / W}" fill="${tones.back}"/>${Array.from({ length: 5 }, (_, i) => `<rect x="${8 + i * 9}" y="${8 + i * 6}" width="${184 - i * 18}" height="${(200 * H) / W - 16 - i * 12}" rx="${14}" fill="${tones.deep}" opacity=".${18 + i * 5}"/>`).join('')}`, 200, (200 * H) / W, W, { rim: 0, pixels: 600 }), 0, middle, -1.1);
  const fire = place(glow('#ff6a1f', 1), 0, floor + 0.4, -0.95);
  fire.scale.set(W * 1.5, H * 1.2, 1);
  set.add(fire);
  if (boxed) set.add(back);
  const walls = [-1, 1].map((side) => ({ side, strip: new Strip(24, wood(tones.dark, tones.wall), { rim: 0.06 }) }));
  /** Two kinds that are kept apart until the box bursts or somebody mixes them: a wall stands between them from the start. */
  const apartFirst = two && boxed && moves[0]?.verb === 'sort' && moves.some((m) => m.verb === 'burst' || m.verb === 'mix');
  const between = apartFirst ? new Strip(12, wood(tones.dark, tones.wall), { rim: 0.05 }) : null;
  const base = new Strip(24, wood(tones.dark, tones.wall), { rim: 0.06 }), lid = new Strip(24, wood(tones.dark, tones.wall), { rim: 0.06 });
  const jambs = [-1, 1].map((side) => ({ side, strip: new Strip(12, wood('#000000', tones.dark), { rim: 0, shadow: false }) }));
  if (boxed) set.add(base.group, ...walls.map((w) => w.strip.group), ...jambs.map((j) => j.strip.group));
  if (boxed && shell === 'closed') set.add(lid.group);
  for (const s of [base, lid, ...walls.map((w) => w.strip)]) s.group.position.z = 0.32;
  for (const j of jambs) j.strip.group.position.z = -0.9;
  if (!boxed) base.group.visible = false;
  if (between) set.add(between.group), (between.group.position.z = 0.2);
  for (const k of kinds) set.add(k.swarm.mesh);
  const name = ctx.label(opts.box ?? ''), called = CLOSED.test(opts.box ?? '') ? ctx.label(opts.box!.replace(CLOSED, 'open')) : null;
  if (opts.box) group.add(name.group);
  if (called) group.add(called.group);
  const legends = new Map(kinds.map((k) => [k, new Legend(ctx, group, k === a ? opts.a! : opts.b!)]));

  // ---------------------------------------------------------------- what the moves do
  const loose = new Track(0), speed = new Track(0.25), bulge = new Track(0), open = new Track(0), fallen = new Track(0), paired = new Track(0), heat = new Track(0);
  /** Before the heat comes the crowd looks cold, so that one sees the difference. */
  const chilly = warm && moves.some((m) => m.verb === 'rush') && moves.some((m) => m.verb === 'calm') ? 0.34 : 0;
  /** From when on the box is open. */
  let opened = Infinity;
  let spreading: { a: number; long: number } | null = null, wild: 'calm' | 'wander' | 'rush' = 'wander';
  if ((moves[0]?.verb === 'calm' && !a.aims) || apartFirst) wild = 'calm';
  else {
    // unless somebody calls for order the crowd is already on its way
    const first = moves.find((m) => ['calm', 'wander', 'rush'].includes(m.verb));
    if (first?.verb === 'rush') wild = 'calm';
  }
  const wall = new Track(apartFirst ? 1 : 0);
  if (apartFirst) for (const [q, side] of [[a, -1], [b!, 1]] as const) q.home(-1, -0.9, upright ? 0 : 0.52 * side, upright ? -0.5 * side : 0, upright ? 1 : 0.44, upright ? 0.44 : 1);
  loose.to(-1, -0.9, wild === 'calm' ? 0 : 1);
  speed.to(-1, -0.9, wild === 'calm' ? 0.2 : 0.55);
  /** The box stands a little above the middle of the picture: below it is the room for the captions. */
  const LOW = -0.05;
  const eye = new Eye(ctx, { x: 0, y: middle + LOW, w: W + (upright ? 0.5 : 1.8), h: H + 2.3 });
  const mayEscape = boxed && shell === 'closed';
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.92, k = kindOf(m.args[0]), all = m.args.length ? [k] : kinds;
    let look = { x: 0, y: middle + LOW, w: W * 0.9, h: H * 1.25 };
    const noise = (n: Cue['noise'], gain = 1, t = m.a) => n && cues.push({ t, noise: n, gain });
    if (m.verb === 'calm') {
      loose.to(m.a, end, 0);
      speed.to(m.a, end, 0.2);
      heat.to(m.a, end, 0);
      wild = 'calm';
      noise('slide-down', 0.6);
    } else if (m.verb === 'wander') {
      loose.to(m.a, end, 1);
      speed.to(m.a, end, 0.55);
      heat.to(m.a, end, 0.12 * (heat.end > 0 ? 1 : 0));
      wild = 'wander';
      noise('bubble', 0.5);
    } else if (m.verb === 'rush') {
      if (wild === 'calm') spreading = { a: m.a, long: long * 0.85 };
      loose.to(m.a, end, wild === 'calm' && solid ? 0.1 : wild === 'calm' ? 0.7 : 1);
      speed.to(m.a, end, 2.6);
      heat.to(m.a, end, 1);
      wild = 'rush';
      noise(warm ? 'sizzle' : 'whoosh', 0.8);
    } else if (m.verb === 'spread') {
      for (const q of all) q.home(m.a, end, 0, 0, 1, 1);
      noise('whoosh', 0.6);
    } else if (m.verb === 'huddle') {
      for (const q of all) q.home(m.a, end, two && !m.args.length ? (q === a ? -0.42 : 0.42) : 0, -0.1, 0.4, 0.46);
      noise('squeeze', 0.6);
    } else if (m.verb === 'rise' || m.verb === 'sink') {
      const up = m.verb === 'rise' ? 1 : -1;
      k.home(m.a, end, 0, 0.68 * up, 1, 0.3);
      if (b) (k === a ? b : a).home(m.a, end, 0, -0.34 * up, 1, 0.62);
      noise(up > 0 ? 'slide-up' : 'slide-down', 0.6);
    } else if (m.verb === 'escape') {
      const share = m.args[1] === 'few' ? 0.25 : m.args[1] === 'half' ? 0.5 : 1, gone = k.escapes.at(-1)?.to ?? 0;
      k.escapes.push({ m, from: gone, to: gone + (1 - gone) * share });
      if (mayEscape) open.to(m.a - 0.1, m.a + 0.5, Math.max(1, open.end), ease.back), (opened = Math.min(opened, m.a));
      noise('whoosh', 0.6);
      look = { x: 0, y: middle + H * 0.05, w: W * 0.9, h: H * 1.32 };
    } else if (m.verb === 'add') {
      const more = clamp(Number(m.args[1]) || 3, 1, MOST - k.n);
      k.arrivals.push({ m, from: k.n });
      k.n += more;
      for (let j = 0; j < Math.min(5, more); j++) noise('pop', 0.5, m.a + j * 0.14);
    } else if (m.verb === 'fade') {
      k.there.to(m.a, end, 0);
      noise('slide-down', 0.5);
    } else if (m.verb === 'sleep' || m.verb === 'wake') {
      const wakes = m.verb === 'wake';
      k.awake.to(m.a, end, wakes ? 1 : 0, ease.line);
      noise(wakes ? 'slide-up' : 'slide-down', 0.7);
      if (wakes) noise('sparkle', 0.6, m.a + long * 0.4);
    } else if (m.verb === 'mix') {
      for (const q of kinds) q.home(m.a, end, 0, 0, 1, 1);
      if (wild === 'calm') loose.to(m.a, end, 1);
      paired.to(m.a, end, 0);
      wall.to(m.a, m.a + 0.4, 0);
      noise('bubble');
    } else if (m.verb === 'sort') {
      a.home(m.a, end, upright ? 0 : -0.52, upright ? 0.5 : 0, upright ? 1 : 0.44, upright ? 0.44 : 1);
      b?.home(m.a, end, upright ? 0 : 0.52, upright ? -0.5 : 0, upright ? 1 : 0.44, upright ? 0.44 : 1);
      paired.to(m.a, end, 0);
      noise('slide-up', 0.5);
    } else if (m.verb === 'pair') {
      paired.to(m.a, end, 1, springy);
      noise('click', 1, m.a + long * 0.5);
    } else if (m.verb === 'turn' && m.args[1]) {
      const swarm = new Swarm(ctx.paper(m.args[1]), MOST);
      set.add(swarm.mesh);
      k.turned.push({ swarm, at: m.a, long });
      legends.get(k)!.turn(m.args[1], m.a + long * 0.5);
      noise('pop', 1, m.a + long * 0.4);
      noise('sparkle', 0.6, m.a + long * 0.5);
    } else if (m.verb === 'colour') {
      k.colours.push({ css: PAINT[m.args[1] as Colour] ?? PAINT.white, at: m.a, long });
      noise('slide-up', 0.5);
      noise('sparkle', 0.7, m.a + long * 0.4);
    } else if (m.verb === 'press') {
      bulge.to(m.a, end, 1, springy);
      speed.to(m.a, end, Math.max(1.6, speed.end));
      loose.to(m.a, end, 1);
      noise('stretch');
      look = { ...look, w: W, h: H };
    } else if (m.verb === 'burst') {
      const bang = m.a + long * (m.big ? 0.34 : 0.22), only = m.args.length > 0;
      opened = Math.min(opened, bang);
      wall.to(bang, bang + 0.3, 0);
      if (bulge.end < 1) bulge.to(m.a, bang, 1.25, ease.in);
      open.to(bang, bang + 0.9, 3, ease.out);
      if (only) {
        // the lid flies off, and out they shoot; the walls and the others stay
        bulge.to(bang, bang + 0.7, 0, springy);
        k.escapes.push({ m: { ...m, a: bang, b: bang + 1.7 }, from: k.escapes.at(-1)?.to ?? 0, to: 1 });
      } else {
        bulge.to(bang, bang + 0.05, 1.6);
        fallen.to(bang, bang + 0.9, 2, ease.out);
        for (const q of kinds) q.home(bang, bang + 1.1, 0, 0.35, 2.2, 2);
      }
      speed.to(bang, bang + 0.2, 2.2);
      loose.to(bang, bang + 0.2, 1);
      noise('stretch', 0.7);
      noise('burst', 1, bang);
      look = only ? { x: 0, y: middle + H * 0.08, w: W * 0.95, h: H * 1.36 } : { x: 0, y: middle + 0.3, w: W * 1.35, h: H * 1.25 };
      eye.go(m.a - 0.4, m.a + long * 0.3, { x: 0, y: middle, w: W * 0.9, h: H * 0.9 }).go(bang, bang + 0.5, look);
      return;
    }
    eye.follow(m, look, moves[i + 1]);
  });

  // The way that everybody has run, added up from the speed, sixty steps a second.
  const steps = Math.ceil((ctx.length + 2) * 60);
  for (const k of kinds) {
    k.run = new Float32Array(steps + 1);
    for (let i = 0; i < steps; i++) k.run[i + 1] = k.run[i]! + (speed.at(i / 60) * k.awake.at(i / 60)) / 60;
  }
  const phase = (k: Kind, u: number) => {
    const v = clamp(u * 60, 0, steps - 1), i = Math.floor(v);
    return mix(k.run[i]!, k.run[i + 1]!, v - i);
  };
  /** Nobody falls asleep at the same moment as the others: 0 is awake, 1 fast asleep. */
  const asleep = (k: Kind, u: number, late: number) => clamp((1 - k.awake.at(u)) * 2 - late);
  const room = () => new Float32Array(MOST * 2), X = room(), Y = room(), Z = room(), R = room(), K = room(), heats = room(), turns = room();
  const halos = new Halos(MOST * 2, '#ff6a1f');
  set.add(halos.mesh);
  const spot = { x: 0, y: 0, z: 0, k: 0, heat: 0, turn: 0 };
  /** Where number i of a kind is at second u. */
  const where = (k: Kind, i: number, u: number) => {
    const n = Math.max(1, k.n), s = k.seed + i, w = k.w.at(u), h = k.h.at(u), rx = Math.max(0.2, (W / 2) * w - size * 0.55), ry = Math.max(0.2, (H / 2) * h - size * 0.55);
    const columns = columnsFor(n, rx / ry), rows = Math.ceil(n / columns), row = Math.floor(i / columns), inRow = row === rows - 1 ? n - row * columns : columns;
    // two kinds that share a room stand in every second place of the same order
    const shift = two && k === b ? 0.5 : 0;
    const gx = columns > 1 ? (((i % columns) + 0.5 + shift * 0.9 + (columns - inRow) / 2) / columns) * 2 - 1 : 0, gy = rows > 1 ? ((row + 0.5 + shift * 0.5) / rows) * 2 - 1 : 0;
    // the unrest runs through the rows from one end to the other, everybody pushes the next one
    const wave = spreading ? clamp((u - spreading.a) / spreading.long * 1.5 - ((gx + 1) / 2) * 0.9 - ((gy + 1) / 2) * 0.1) : 1;
    const now = spreading && u < spreading.a + spreading.long ? ease.both(clamp(wave * 1.6)) : 1, l = loose.at(u) * (spreading && u >= spreading.a && u < spreading.a + spreading.long ? now / Math.max(0.001, ramp(u, spreading.a, spreading.long)) : 1);
    const go = phase(k, u), nap = asleep(k, u, hash(s + 0.6)), free = k.aims ? 0 : clamp(l), dx = 0.32 + 0.5 * hash(s + 0.1), dy = 0.3 + 0.5 * hash(s + 0.2);
    const bounce = (v: number) => 1 - Math.abs((((v % 4) + 4) % 4) - 2); // back and forth between two walls
    const fx = bounce(hash(s) * 4 + go * dx * (hash(s + 0.5) > 0.5 ? 1 : -1)), fy = bounce(hash(s + 0.3) * 4 + go * dy * (hash(s + 0.6) > 0.5 ? 1 : -1));
    const hot = heat.at(u) * now, buzz = (0.035 + 0.2 * hot * (1 - free)) * Math.min(1, size) * (1 - nap);
    spot.x = (k.x.at(u) * W) / 2 + mix(clamp(gx, -1, 1), fx, free) * rx + buzz * Math.sin(u * (5 + 24 * hot) + s * 3);
    spot.y = middle + (k.y.at(u) * H) / 2 + mix(clamp(gy, -1, 1), fy, free) * ry + buzz * Math.cos(u * (4.3 + 27 * hot) + s * 5);
    spot.z = -0.62 + 0.62 * hash(s + 0.8);
    spot.k = k.there.at(u);
    spot.heat = hot;
    spot.turn = mix((0.16 + 0.4 * free) * Math.sin(go * (1 + hash(s)) + s) + 0.12 * hot * Math.sin(u * 30 + s), hash(s + 0.4) > 0.5 ? 0.75 : -0.75, ease.both(nap));
    if (k.aims) {
      // no two neighbours point the same way, and nobody by chance the right one; order comes from one side to the other
      const way = 0.75 + (TAU - 1.5) * ((i * 0.382 + 0.3) % 1), astray = clamp(loose.at(u - 0.3 * (gx + 1)));
      spot.turn = mix(0.04 * Math.sin(u * 2 + s), (way > Math.PI ? way - TAU : way) + 0.22 * Math.sin(go * 1.7 + s), astray) + 0.3 * hot * Math.sin(u * 17 + s);
    }
    for (const e of k.arrivals) {
      if (i < e.from) continue;
      const q = ramp(u, e.m.a + ((i - e.from) / Math.max(1, n - e.from)) * (e.m.b - e.m.a) * 0.5, 0.7, ease.out);
      spot.y = mix(middle + H * 0.85, spot.y, q);
      spot.k *= clamp(q * 4);
    }
    for (const e of k.escapes) {
      const place = (hash(s + 0.77) * 0.999 + i) % 1, mine = place >= e.from && place < e.to;
      if (!mine) continue;
      const q = clamp((u - e.m.a - 0.55 * hash(s + 0.9) * (e.m.b - e.m.a)) / ((e.m.b - e.m.a) * 0.62)), up = ease.in(q) * 0.35 + q * 0.65;
      spot.x = mix(spot.x, spot.x * 0.6 + Math.sin(u * 2 + s) * 0.35, clamp(q * 2));
      spot.y += (middle + H * 0.98 - spot.y) * up;
      spot.k *= 1 - ramp(q, 0.8, 0.2);
    }
    return spot;
  };

  /** The colour that the script gave to one of a kind; they take it on one after the other. What they turn into has its own. */
  const colourOf = (k: Kind, u: number, late: number) => {
    const nap = asleep(k, u, late);
    if (nap > 0) return { tint: ASLEEP, tintK: 0.92 * nap, dull: true };
    const since = k.turned.findLast((t) => u >= t.at + t.long * 0.5)?.at ?? -1, seen = k.colours.filter((c) => c.at > since && u >= c.at);
    const [now, before] = [seen.at(-1), seen.at(-2)], q = now ? clamp(((u - now.at) / now.long) * 2 - late) : 0;
    return !now ? undefined : { tint: before && q < 0.5 ? before.css : now.css, tintK: before ? 0.92 : 0.92 * q, dull: false };
  };

  return {
    group, cues,
    draw(u) {
      const swell = bulge.at(u), off = open.at(u), flung = clamp(off - 1, 0, 2), gone = fallen.at(u), shake = swell > 0 && gone === 0 ? 0.03 * swell * Math.sin(u * 31) : 0, T = 0.26;
      const half = (y: number) => W / 2 + (0.34 * swell + shake) * Math.cos(y * Math.PI) * (gone ? 0.4 : 1); // y from -0.5 to 0.5
      for (const { side, strip } of walls) {
        strip.lay((k, out) => {
          const y = k - 0.5, x = side * half(y);
          out[side > 0 ? 2 : 0] = x + (side > 0 ? T : -T);
          out[side > 0 ? 0 : 2] = x;
          out[1] = out[3] = floor + k * H;
        });
        // falls outwards around its lower end
        const lean = -side * 0.72 * gone, fx = side * (W / 2), c = Math.cos(lean), n = Math.sin(lean);
        strip.group.rotation.z = lean;
        strip.group.position.x = fx - (fx * c - floor * n);
        strip.group.position.y = floor - (fx * n + floor * c);
      }
      for (const { side, strip } of jambs) {
        strip.lay((k, out) => {
          out[0] = side * half(k - 0.5);
          out[2] = side * (W / 2 - 0.42);
          out[1] = floor + k * H;
          out[3] = floor + 0.2 + k * (H - 0.4);
        });
        strip.group.visible = gone < 0.05;
      }
      base.lay((k, out) => {
        out[0] = out[2] = (k - 0.5) * (W + 2 * T);
        out[1] = floor - (0.2 * swell) * Math.cos((k - 0.5) * Math.PI) * (gone ? 0 : 1);
        out[3] = out[1] - T;
      });
      const stands = wall.at(u);
      if (between) {
        between.group.visible = stands > 0.01;
        between.lay((k, out) => {
          const t = 0.13 * stands, along = (k - 0.5) * (upright ? W : H) * stands;
          if (upright) (out[0] = out[2] = along), (out[1] = middle + t), (out[3] = middle - t);
          else (out[1] = out[3] = middle + along), (out[0] = -t), (out[2] = t);
        });
      }
      lid.lay((k, out) => {
        out[0] = out[2] = (k - 0.5) * (W + 2 * T);
        out[1] = floor + H + T + 0.26 * swell * Math.cos((k - 0.5) * Math.PI);
        out[3] = out[1] - T;
      });
      lid.group.position.set(-(W / 2) * clamp(off) * 0.55 - flung * 1.2, clamp(off) * 0.62 + flung * 1.6, 0.32);
      lid.group.rotation.z = 0.36 * clamp(off) + 0.7 * flung;

      const hot = warm ? heat.at(u) : 0;
      fire.visible = hot > 0.02;
      fire.material.opacity = (0.55 + 0.08 * Math.sin(u * 7)) * hot;
      const pairs = paired.at(u), stay = off < 0.05 && boxed ? { left: -half(0) + 0.05, right: half(0) - 0.05, low: floor, high: floor + H } : null;
      let all = 0;
      for (const k of kinds) {
        k.first = all;
        for (let i = 0; i < Math.min(MOST, k.n); i++, all++) {
          const p = where(k, i, u);
          [X[all], Y[all], Z[all], K[all], heats[all], turns[all]] = [p.x, p.y, p.z, p.k, p.heat, p.turn];
          R[all] = size * 0.47 * p.k * (k === b ? 1 - pairs : 1 + 0.55 * pairs);
        }
      }
      apart(all, X, Y, R, stay);
      let lights = 0;
      for (const k of kinds) {
        const turned = k.turned.filter((t) => u >= t.at), latest = turned.at(-1), q = latest ? clamp((u - latest.at) / latest.long) : 1;
        const shown = latest?.swarm ?? k.swarm, before = turned.at(-2)?.swarm ?? k.swarm, tinted = PALE.test(k.paper.id) ? 0.3 : 1;
        for (const s of [k.swarm, ...k.turned.map((t) => t.swarm)]) for (let i = 0; i < MOST; i++) s.hide(i);
        for (let i = 0; i < Math.min(MOST, k.n); i++) {
          const n = k.first + i, there = K[n]!;
          let [x, y, z, turn] = [X[n]!, Y[n]!, Z[n]!, turns[n]!];
          if (pairs > 0 && k === b) {
            // b goes to the a of the same number and holds on to its side
            const p = i % Math.min(MOST, a.n), angle = 0.5 + hash(i) * 0.8 + Math.floor(i / a.n) * 2.4, beside = size * 0.62;
            [x, y, z, turn] = [mix(x, X[p]! + Math.cos(angle) * beside, pairs), mix(y, Y[p]! + Math.sin(angle) * beside, pairs), mix(z, Z[p]! + 0.06, pairs), mix(turn, turns[p]!, pairs)];
          }
          const mine = latest ? clamp(q * 1.5 - hash(k.seed + i + 0.4) * 0.5) : 1, swarm = latest && mine < 0.5 ? before : shown, warmth = warm ? heats[n]! : 0, chill = chilly * (1 - warmth);
          const paint = colourOf(k, u, hash(k.seed + i + 0.6));
          swarm.put(i, x, y, z, size * there * (latest ? 0.25 + 0.75 * Math.abs(Math.cos(mine * Math.PI)) + 0.3 * pulse(mine, 0.5, 0.5) : 1) * (1 + 0.1 * warmth), turn, {
            ...(paint ?? { tint: warmth > 0.3 ? HOT : COLD, tintK: (warmth > 0.3 ? (warmth - 0.3) * 0.85 : chill) * tinted }), glow: warmth * 0.3 + (paint && !paint.dull ? 0.25 * paint.tintK : 0) + (latest ? 0.4 * pulse(q, 0, 1) : 0),
          });
          halos.put(lights++, x, y, z - 0.04, size * 1.9, warmth * 0.55 * there * (0.8 + 0.2 * Math.sin(u * 9 + n)));
        }
        for (const s of [k.swarm, ...k.turned.map((t) => t.swarm)]) s.done();
      }
      const cam = eye.at(u), high = floor + H + (upright ? 0.95 : 0.68), beside = kinds.reduce((sum, k) => sum + legends.get(k)!.wide(u) * 1.28 + 0.3, 0) < W + 1;
      // both names in one row above the box, or one above the other when they are too long for that
      const stacked = two && upright && !beside;
      let row = stacked ? high + 1.12 : high;
      kinds.forEach((k, i) => {
        const legend = legends.get(k)!, wide = legend.wide(u) * 1.28, side = i ? 1 : -1, paint = colourOf(k, u, 1);
        const below = legend.draw(u, two && beside ? side * (W / 2 - wide / 2 + 0.2) : two && !upright ? side * W : 0, row, eye, cam, { there: clamp(k.there.at(u) * 1.5), ...(paint ? { tint: paint.tint, tintK: paint.tintK } : {}) });
        if (stacked) row = below;
      });
      while (lights < halos.n) halos.put(lights++, 0, -50, 0, 1, 0);
      halos.done();
      set.position.x = moves.reduce((sum, m) => sum + (m.verb === 'burst' ? 0.1 * tremble(u, m.a + (m.b - m.a) * 0.25, m.a + (m.b - m.a) * 0.6) : 0), 0);
      if (opts.box) {
        const at = eye.inside(0, floor - 0.1, 0.75, name, cam);
        const y = Math.max(at.y, (name.h * at.k) / 2 + 0.06), new_ = called ? ramp(u, opened + 0.3, 0.4, ease.back) : 0;
        name.set({ x: 0, y, z: 0.75, k: new_ > 0 ? 0 : ramp(u, 0.4, 0.5, ease.back) * at.k });
        called?.set({ x: 0, y, z: 0.75, k: new_ * at.k, lit: 0.7 * (1 - ramp(u, opened + 1.5, 0.6)) });
      }
      return cam;
    },
  };
};
