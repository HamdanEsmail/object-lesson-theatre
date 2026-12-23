import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { TAU, clamp, ease, hash, mix, ramp } from '../math';
import { backdrop } from './backdrop';
import { Beam, type Shape } from './beam';
import type { Spot } from './cord';
import { Strip, cardboard, glow, place } from './cut';
import { Eye } from './eye';
import { boardOf, matterOf } from './matter';
import { Swarm } from './swarm';
import { PAINT, mergeColour } from './tints';
import { Track, heavy } from './track';

const FAN = ['red', 'orange', 'yellow', 'green', 'blue', 'violet'] as const;
/** Red light has long waves, violet light has short ones. */
const LONG: Record<string, number> = { red: 1.15, orange: 1.0, yellow: 0.88, green: 0.76, blue: 0.62, violet: 0.52, white: 0.84, gold: 0.88, brown: 0.95, grey: 0.84 };
const tone = (colour?: string) => PAINT[(colour ?? 'white') as keyof typeof PAINT] ?? PAINT.white;

/** One wave of the scene: where it runs, when it sets out, when it is there, when it goes out. */
interface Ray { beam: Beam; a: Spot; b: Spot; start: number; there: number; off: number; long: number; high: number; damp: number; wide: number; /** On which side of the middle it runs. */ side?: 'front' | 'behind'; /** The wave whose way it continues. */ after?: Ray }

/** What `weaken` leaves of the height, and how much wider `thicken` makes the thing in the middle. */
const WEAK = 0.33, THICK = 3;

/** A name that hangs too far from its thing goes away; a tiny one is worse than none. */
const vanishing = (k: number) => (k < 0.35 ? 0 : clamp(k));
const MARKS = 40, matrix = new THREE.Matrix4();

/** Light, sound or radio on its way from one thing to another, through something or back from it. */
export const wave: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], verbs = moves.map((m) => m.verb);
  const kind = opts.kind ?? 'light', plain = kind === 'light' ? tone('white') : kind === 'sound' ? '#ffb52e' : '#a06bff', length = kind === 'light' ? 1 : kind === 'sound' ? 1.25 : 1.6;
  // thrown back: both things stand on the same side, the surface on the other one
  const back = verbs.includes('bounce'), bent = verbs.includes('bend'), slab = !!opts.through || !!opts.stuff || back, thickens = verbs.includes('thicken') && !back;
  const at: { from: Spot; to: Spot; box: { x: number; y: number; w: number; h: number }; hit: Spot } = upright
    ? back
      ? { from: [-1.45, 5.75], to: [1.45, 5.75], box: { x: 0, y: 1.25, w: 4.6, h: 1.5 }, hit: [0, 2.0] }
      : { from: [bent ? -1.2 : -0.8, 6.15], to: [bent ? -0.55 : -0.8, 1.25], box: { x: 0, y: 3.75, w: 4.6, h: thickens ? 1.02 : 1.55 }, hit: [bent ? 0 : -0.8, 3.75] }
    : back
      ? { from: [-3.9, 4.5], to: [-3.9, 1.65], box: { x: 3.1, y: 3, w: 2.1, h: 4.3 }, hit: [2.05, 3.05] }
      : { from: [-4.4, bent ? 4.3 : 3.1], to: [4.4, bent ? 1.75 : 3.1], box: { x: 0, y: 3.25, w: thickens ? 1.9 : 2.3, h: 3.9 }, hit: [0, bent ? 3.45 : 3.1] };
  const { from: F, to: T, box, hit: P } = at, R = upright ? 1.7 : 2;
  const cx = 0, cy = upright ? 3.75 : 3.05;
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.1, upright ? 6.5 : 12.6, upright ? 8.6 : 7.2, -2));

  // ---------------------------------------------------------------- the thing in the way
  const matter = matterOf(opts.through ?? (back ? 'wall' : 'air'));
  const body = new Strip(24, boardOf(matter, 512, 512), { rim: 0.07, thick: 0.05 }), deep = new Strip(24, cardboard('#ffffff', '#ffffff'), { rim: 0, shadow: false });
  deep.material.color.set(matter.low).multiplyScalar(0.8);
  body.group.position.z = -0.55;
  deep.group.position.z = -0.8;
  const heat = place(glow('#ff6a1f', 1), box.x, box.y, 0.1), grains = opts.stuff && slab ? new Swarm(ctx.paper(opts.stuff), (upright ? 15 : thickens ? 15 : 18) * (thickens ? THICK : 1)) : null;
  heat.scale.set(box.w * 1.9, box.h * 1.7, 1);
  if (slab) group.add(deep.group, body.group, heat);
  if (grains) group.add(grains.mesh);
  // they have their places all over the thickest the thing will ever be; it uncovers them while it grows
  const full = { w: box.w * (thickens && !upright ? THICK : 1), h: box.h * (thickens && upright ? THICK : 1) };
  const grainAt = Array.from({ length: grains?.n ?? 0 }, (_, i): Spot => {
    const columns = upright ? 5 : thickens ? 3 * THICK : 3, rows = Math.ceil(grains!.n / columns), c = i % columns, r = Math.floor(i / columns);
    return [box.x + ((c + 0.5 + 0.5 * (hash(i) - 0.5)) / columns - 0.5) * full.w * 0.94, box.y + ((r + 0.5 + 0.5 * (hash(i + 0.5) - 0.5)) / rows - 0.5) * full.h * 0.92];
  });

  // ---------------------------------------------------------------- what the moves do
  const longer = new Track(1), higher = new Track(1), warm = new Track(0), shine = new Track(0), react = new Track(0), tint = new Track(0), thick = new Track(1), weak = new Track(1), rays: Ray[] = [], hops: number[] = [], sends: number[] = [];
  let colour: string | undefined, arrived = 'white', tinted = 'white';
  /** Before something gets weaker it is high, so that one sees the difference. */
  const usual = verbs.includes('weaken') ? 0.55 : 0.3;
  const ray = (hue: string, a: Spot, b: Spot, start: number, there: number, o: Partial<Ray> = {}): Ray => {
    const beam = new Beam(hue, 0.02 + (rays.length % 13) * 0.032, o.side ? 220 : 90), r: Ray = { beam, a, b, start, there, off: Infinity, long: length, high: usual, damp: 0, wide: 0.19, ...o };
    rays.push(r);
    group.add(beam.group);
    return r;
  };
  const dir = Math.atan2(P[1] - F[1], P[0] - F[0]), reach = Math.hypot(T[0] - P[0], T[1] - P[1]);
  /** A wave ends at the rim of the thing, otherwise it would cover it. */
  const rim: Spot = [T[0] + ((P[0] - T[0]) / reach) * R * 0.46, T[1] + ((P[1] - T[1]) / reach) * R * 0.46];
  const towards = (angle: number, far: number): Spot => [P[0] + Math.cos(angle) * far, P[1] + Math.sin(angle) * far];
  let out: Ray[] = [], incoming: Ray | undefined;
  /** What goes on behind the middle, in the same swing in which it came. */
  const onwards = (hue: string | undefined, start: number, there: number) => {
    out.push(ray(kind === 'light' ? tone(hue) : plain, P, back ? towards(dir, upright ? 2.4 : 3.4) : bent ? towards(dir, reach) : rim, start, there, { long: waveOf(hue), side: 'behind', ...(incoming ? { after: incoming } : {}) }));
    passed = hue ?? 'white';
  };
  let passed: string | null = null;
  const eye = new Eye(ctx, { x: cx, y: cy, w: upright ? 5.3 : 11.4, h: upright ? 7.1 : 5.6 });
  const waveOf = (c?: string) => length * (kind === 'light' ? LONG[c ?? 'white'] ?? 0.84 : 1);
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.85, c = m.args[0];
    let look = { x: cx, y: cy, w: upright ? 4.6 : 8.4, h: upright ? 5.6 : 4.6 };
    const noise = (n: Cue['noise'], t = m.a, gain = 1) => n && cues.push({ t, noise: n, gain });
    const stop = (list: Ray[]) => list.forEach((r) => (r.off = Math.min(r.off, m.a)));
    const slabLook = { x: P[0], y: P[1], w: upright ? 4.2 : 5.6, h: upright ? 3.6 : 3.9 };
    if (m.verb === 'send') {
      stop(rays);
      out = [];
      passed = null;
      colour = c;
      sends.push(m.a);
      incoming = ray(kind === 'light' ? tone(c) : plain, F, P, m.a + 0.1, end, { long: waveOf(c), side: 'front' });
      tint.to(m.a, m.a + 0.3, 0);
      noise(kind === 'light' ? 'lamp' : kind === 'sound' ? 'hum' : 'zap');
      if (c) arrived = c;
    }
    if (m.verb === 'split') {
      stop(out);
      out = FAN.map((f, j) => ray(tone(f), P, towards(dir + (0.38 - 0.152 * j), reach * 0.93), m.a + 0.05 * j, end + 0.03 * j, { long: LONG[f]! * 0.9, high: 0.09, wide: 0.17 }));
      arrived = 'white';
      noise('sparkle');
      look = { x: (P[0] + T[0]) / 2, y: (P[1] + T[1]) / 2, w: upright ? 4.6 : 6.6, h: 4.2 };
    }
    if (m.verb === 'scatter') {
      const hue = tone(c), far = thick.end > 1, n = far ? 14 : 10, half = (upright ? full.h : full.w) * 0.46;
      if (far) for (let j = 0; j < n; j++) {
        // all along the long way, to the one side and to the other
        const k = (j + 0.5) / n, along = towards(dir, (k * 2 - 1) * half), angle = dir + (j % 2 ? 1 : -1) * (0.8 + 1.5 * hash(j)), long = (upright ? 1.4 : 1.7) + 0.9 * hash(j + 0.3), start = m.a + 0.1 + k * (end - m.a) * 0.45;
        ray(hue, [along[0] + Math.cos(angle) * 0.3, along[1] + Math.sin(angle) * 0.3], [along[0] + Math.cos(angle) * long, along[1] + Math.sin(angle) * long], start, start + (end - m.a) * 0.5, { long: (LONG[c ?? 'blue'] ?? 0.7) * 0.85, high: 0.13, wide: 0.15, damp: 0.4 });
      }
      else for (let j = 0; j < n; j++) {
        const angle = dir + ((j + 0.5) / n - 0.5) * TAU * 0.88, far = 2.3 + 0.7 * hash(j);
        ray(hue, towards(angle, 0.35), towards(angle, upright ? Math.min(far, 2.3) : far), m.a + 0.12 + 0.05 * hash(j), end, { long: (LONG[c ?? 'blue'] ?? 0.7) * 0.85, high: 0.13, wide: 0.15, damp: 0.5 });
      }
      tint.to(m.a, end, 1);
      tinted = c ?? 'blue';
      if (!passed) arrived = tinted;
      noise('burst', m.a, 0.6);
      noise('sparkle', m.a + 0.2);
      look = { ...slabLook, w: upright ? 4.8 : far ? 9 : 6.6, h: far && upright ? 5.4 : 4.6 };
    }
    if (m.verb === 'pass') {
      const hue = c ?? colour;
      if (passed !== (hue ?? 'white')) onwards(hue, m.a, end);
      if (hue) arrived = hue;
      noise('whoosh');
      look = { x: (P[0] + T[0]) / 2, y: (P[1] + T[1]) / 2, w: upright ? 4.6 : 6.8, h: 4.2 };
    }
    if (m.verb === 'weaken') {
      if (!passed) onwards(colour, m.a, m.a + long * 0.6);
      weak.to(m.a + long * 0.15, end, WEAK, heavy);
      noise('squeeze');
      noise('slide-down', m.a + 0.2, 0.7);
      look = { ...look, w: upright ? 4.8 : 10 };
    }
    if (m.verb === 'thicken') {
      if (thickens) thick.to(m.a, end, THICK, heavy);
      noise('stretch');
      noise('slide-up', m.a + 0.2, 0.6);
      look = eye.whole;
    }
    if (m.verb === 'bend') {
      stop(out);
      out = [ray(kind === 'light' ? tone(colour) : plain, P, rim, m.a + 0.1, end, { long: waveOf(colour) * 0.8 })];
      noise('stretch');
      look = { x: (P[0] + T[0]) / 2, y: (P[1] + T[1]) / 2, w: upright ? 4.6 : 6.8, h: 4.4 };
    }
    if (m.verb === 'bounce') {
      // white light loses the colour that was swallowed; what comes back is the rest
      const hue = colour;
      out.push(ray(kind === 'light' ? tone(hue) : plain, P, rim, m.a, end, { long: waveOf(hue) }));
      noise('boing');
      look = { x: (P[0] + T[0]) / 2, y: (P[1] + T[1]) / 2, w: upright ? 4.8 : 7.4, h: 4.4 };
    }
    if (m.verb === 'soak') {
      const far = upright ? 1.3 : back ? 1.7 : 1.0;
      ray(kind === 'light' ? tone(c ?? colour) : plain, P, towards(dir, far), m.a, m.a + long * 0.6, { long: waveOf(c ?? colour) * 0.8, damp: 2.4 });
      warm.to(m.a + long * 0.3, m.b + 0.3, 1);
      if (!c) stop(out);
      noise('squeeze');
      noise('sizzle', m.a + long * 0.45, 0.6);
      look = slabLook;
    }
    if (m.verb === 'long') longer.to(m.a, end, Math.min(2.6, longer.end * 1.8), heavy), noise('stretch');
    if (m.verb === 'short') longer.to(m.a, end, Math.max(0.36, longer.end * 0.52), heavy), noise('slide-up');
    if (m.verb === 'loud') higher.to(m.a, end, Math.min(0.9 / usual, higher.end * 2), heavy), noise('hum', m.a, 1.4);
    if (m.verb === 'quiet') higher.to(m.a, end, Math.max(0.3, higher.end * 0.4), heavy), noise('slide-down', m.a, 0.6);
    if (m.verb === 'arrive') {
      const live = out.filter((r) => r.off === Infinity), bang = live.length ? m.a + 0.15 : m.a + long * 0.45;
      if (!live.length) out = [ray(kind === 'light' ? tone(arrived) : plain, P, rim, m.a, bang, { long: waveOf(arrived) })];
      hops.push(bang);
      shine.to(bang - 0.05, bang + 0.3, 1);
      react.to(bang, bang + 0.2, 1).to(m.b + 1.2, m.b + 2, 0.4);
      noise(kind === 'light' ? 'ding' : kind === 'sound' ? 'ding' : 'phone', bang);
      look = { x: T[0], y: T[1], w: 4.2, h: 3.7 };
    }
    eye.follow(m, look, moves[i + 1], m.verb === 'arrive' ? 0.03 : 0.14, 0.45);
  });

  // ---------------------------------------------------------------- the two things
  const ends = ([['from', F], ['to', T]] as const).map(([part, [x, y]]) => {
    const art = ctx.paper(opts[part]!), label = ctx.label(opts[part]!), halo = place(glow(part === 'to' ? tone(arrived) : plain, R * 2.3), x, y, -0.1);
    group.add(halo, art.group, label.group);
    return { part, x, y, art, label, halo };
  });
  /** Upright the names stand beside their things, so that they never cover them. */
  const beside = (part: 'from' | 'to') => upright && !back && !(bent && part === 'from');
  const name = opts.through ? ctx.label(opts.through) : null;
  if (name) group.add(name.group);
  // how high the wave was before it got weaker: a dotted line on both sides of the middle
  const marks = verbs.includes('weaken') ? new THREE.InstancedMesh(new THREE.CircleGeometry(0.035, 8), new THREE.MeshBasicMaterial({ color: 0xfff0c0 }), MARKS * 2) : null;
  if (marks) {
    marks.frustumCulled = false;
    group.add(marks);
  }
  const lift = upright ? 0.12 : 0.2;

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), stretch = longer.at(u), loud = higher.at(u), grow = ramp(u, 0.15, 0.7, ease.back), hot = warm.at(u), wide = thick.at(u), left = weak.at(u);
      const deepness = (upright ? box.h : box.w) * wide * 0.5; // half of the way through the middle
      if (slab) {
        const w = box.w * grow * (upright ? 1 : wide), h = box.h * (upright ? wide : 1), tremor = 0.012 * hot;
        body.lay((k, o) => {
          const x = box.x + (k - 0.5) * w, wobble = (s: number) => (matter.alive ? 0.05 : 0.012) * Math.sin(k * 9 + u * 1.7 + s) + tremor * Math.sin(k * 30 + u * 20);
          [o[0], o[1], o[2], o[3]] = [x, box.y + h / 2 + wobble(0), x, box.y - h / 2 + wobble(2)];
        });
        deep.lay((k, o) => {
          const x = box.x + (k - 0.5) * w + 0.16;
          [o[0], o[1], o[2], o[3]] = [x, box.y + h / 2 + 0.2, x, box.y - h / 2 + 0.2];
        });
        const s = body.material.surface, c = mergeColour(hot > 0.01 ? '#ff5a10' : tone(tinted)), k = hot > 0.01 ? 0.7 * hot : 0.4 * tint.at(u);
        s.tint.value.set(c.r, c.g, c.b, k);
        s.glow.value = 0.18 * hot + 0.15 * tint.at(u);
        heat.visible = hot > 0.01;
        heat.material.opacity = 0.4 * hot * (0.92 + 0.08 * Math.sin(u * 6));
      }
      if (grains) {
        const busy = Math.max(hot, tint.at(u)), size = upright ? 0.62 : 0.68;
        grainAt.forEach(([x, y], i) => {
          const there = !thickens ? 1 : clamp((deepness - Math.abs(upright ? y - box.y : x - box.x)) * 5);
          const s = u * (1.2 + 6 * hot) + i * 2.4, much = 0.04 + 0.07 * hot;
          grains.put(i, x + much * Math.sin(s), y + much * Math.cos(s * 1.13), -0.42 + 0.01 * (i % 4), size * grow * there * (0.85 + 0.3 * hash(i + 0.2)), 0.3 * Math.sin(s * 0.6), { tint: hot > 0.01 ? '#ff5a26' : tone(tinted), tintK: 0.55 * busy, glow: 0.3 * busy });
        });
        grains.done();
      }
      for (const r of rays) {
        const gone = r.off === Infinity ? 0 : ramp(u, r.off, 0.45), front = ramp(u, r.start, r.there - r.start, ease.line);
        const long = Math.hypot(r.b[0] - r.a[0], r.b[1] - r.a[1]), way = r.side === 'front' ? long : 0; // to the middle of the thing
        const shape: Shape = { long: r.long * stretch, high: r.high * loud, u, wide: r.wide * (1 - gone) * (r.side === 'behind' ? mix(0.6, 1, left) : 1), damp: r.damp };
        if (r.side) shape.height = (d) => mix(1, left, clamp((d - way + deepness) / (2 * deepness)));
        if (r.side === 'front') shape.goesOn = rays.some((other) => other.after === r && u > other.start + 0.05);
        if (r.after) shape.phase = (Math.hypot(P[0] - F[0], P[1] - F[1]) * TAU) / (r.after.long * stretch);
        r.beam.lay(r.a[0], r.a[1], r.b[0], r.b[1], 0, u < r.start ? 0 : front, shape);
      }
      if (marks) {
        const seen = 1 - (left - WEAK) / (1 - WEAK), high = usual * loud + 0.1;
        for (let i = 0; i < MARKS * 2; i++) {
          const k = (Math.floor(i / 2) + 0.5) / MARKS, along = mix(-reach + R * 0.5, reach - R * 0.5, k), aside = i % 2 ? high : -high;
          const [x, y] = upright ? [P[0] + aside, P[1] - along] : [P[0] + along, P[1] + aside];
          marks.setMatrixAt(i, matrix.makeScale(seen, seen, 1).setPosition(x, y, 0.6));
        }
        marks.visible = seen > 0.02;
        marks.instanceMatrix.needsUpdate = true;
      }
      ends.forEach(({ part, x, y, art, label, halo }, i) => {
        const arrive = ramp(u, 0.1 + i * 0.25, 0.7, ease.back), k = ((R * 0.95) / Math.max(art.w, art.h)) * arrive;
        let hop = 0, squash = 0;
        for (const t of part === 'to' ? hops : sends) if (u > t) {
          const q = u - t;
          hop += 0.42 * (part === 'to' ? mix(0.35, 1, (left - WEAK) / (1 - WEAK)) : 1) * Math.abs(Math.sin(q * 5.5)) * Math.exp(-q * 2.1);
          squash += 0.3 * Math.sin(q * 11) * Math.exp(-q * 3);
        }
        const lit = part === 'to' ? shine.at(u) : clamp(sends.reduce((s, t) => Math.max(s, ramp(u, t - 0.1, 0.25)), 0)) * 0.8, turn = part === 'to' ? 0.1 * react.at(u) * Math.sin(u * 9) : 0;
        halo.visible = lit > 0.01;
        halo.material.opacity = 0.6 * lit * (0.93 + 0.07 * Math.sin(u * 4));
        art.set({ x, y: y - (art.h * k) / 2 + lift + hop + 0.04 * Math.sin(u * 1.3 + i * 2), z: 0.5, k, squash, rz: turn, glow: 0.16 * lit, tint: tone(arrived), tintK: part === 'to' && kind === 'light' && arrived !== 'white' ? 0.18 * lit : 0 }, u);
        const tag = beside(part) ? eye.inside(x + R * (part === 'to' ? 0.7 : 0.55) + label.w * 0.5, y, 0.75, label, cam) : eye.inside(x, y - R * 0.5 - 0.12, 0.75, label, cam);
        label.set({ x: tag.x, y: tag.y, z: 0.75, k: arrive * tag.k * vanishing((1.1 - Math.hypot(tag.x - x, tag.y - y) + R * 0.5 + (beside(part) ? label.w * 0.5 + 0.6 : 0.3)) * 5), lit: lit * 0.7 });
      });
      if (name) {
        const tag = eye.inside(box.x + (upright ? box.w / 2 - name.w / 2 - 0.05 : 0), upright ? box.y - (box.h / 2) * wide + 0.12 : box.y - box.h / 2 + 0.1, 0.7, name, cam);
        name.set({ x: tag.x, y: tag.y, z: 0.7, k: tag.k * ramp(u, 0.8, 0.4, ease.back), lit: Math.max(hot, tint.at(u)) * 0.7 });
      }
      return cam;
    },
  };
};
