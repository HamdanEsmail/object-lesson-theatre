import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { clamp, ease, hash, mix, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { Strip, cardboard, glow, place, sheet } from './cut';
import { Eye } from './eye';
import { boardOf, matterOf } from './matter';
import { COLD, mergeColour } from './tints';
import { Track, heavy, springy, tremble } from './track';

const N = 84, CRACK = 1.5;

/** A slice through something: two to four layers of thick cardboard on top of each other, l1 is the uppermost. */
export const layers: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  const words = [1, 2, 3, 4].map((i) => opts[`l${i}`]).filter((w): w is string => !!w), n = Math.max(1, words.length);
  const W = upright ? 4.5 : 8.6, H = upright ? 4.9 : 3.95, floor = 0.42, through = !!opts.through || moves.some((m) => m.verb === 'pass' || m.verb === 'bounce');
  const middle = floor + H / 2;
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.15, upright ? 6.5 : 12, upright ? 8.6 : 7.3, -2));

  const all = words.map((word, i) => {
    const matter = matterOf(word, i), strip = new Strip(N, boardOf(matter), { rim: 0.06, thick: 0.03 });
    // behind the cut one sees a little of the surface: that makes a block out of a strip
    const top = new Strip(N, cardboard('#ffffff', '#ffffff'), { rim: 0, shadow: false }), z = 0.05 + (n - i) * 0.08;
    top.material.color.set(matter.top).multiplyScalar(0.94);
    strip.group.position.z = z;
    top.group.position.z = z - 0.34;
    const halo = glow('#ff7a2a', 1), label = ctx.label(word), crack = sheet(jag(i), 160, 200, CRACK, { rim: 3 });
    group.add(top.group, strip.group, halo, crack, label.group);
    return {
      matter, strip, top, halo, label, crack, z,
      thick: new Track(1), dip: new Track(0), folds: new Track(0), aside: new Track(0), torn: new Track(0), warm: new Track(0), cold: new Track(0), melted: new Track(0), lit: new Track(0), dents: [] as number[], shakes: [] as [number, number][],
    };
  });
  const index = (word?: string) => clamp(Number(word?.slice(1) ?? 1) - 1, 0, n - 1);

  // ---------------------------------------------------------------- what the moves do
  /** Height of the traveller: 0 far above the block, i + 0.5 in the middle of layer i, n + 1 below everything. */
  const place_ = new Track(-0.95), shown = new Track(0);
  let passes = 0;
  const share = 1 / n, layerY = (i: number) => floor + H * (1 - (i + 0.5) * share);
  const eye = new Eye(ctx, { x: 0, y: middle + (through ? 0.35 : 0.1), w: W + (upright ? 0.8 : 2.3), h: H + (through ? 2.1 : 1.5) });
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.9, at = index(m.args[0]), l = all[at]!;
    let look = { x: 0, y: layerY(at), w: upright ? W * 0.86 : W * 0.72, h: Math.max(2.6, H * share * 2.2) };
    const noise = (name: Cue['noise'], t = m.a, gain = 1) => name && cues.push({ t, noise: name, gain });
    const lit = () => l.lit.to(m.a, m.a + 0.25, 1).to(m.b + 0.2, m.b + 0.9, 0);
    if (m.verb !== 'pass') lit();
    if (m.verb === 'point') noise('ding');
    if (m.verb === 'pull') l.dip.to(m.a, end, Math.min(1.4, l.dip.end + 1), heavy), noise('stretch');
    if (m.verb === 'shrink') l.thick.to(m.a, end, Math.max(0.24, l.thick.end * 0.42), heavy), noise('squeeze');
    if (m.verb === 'swell') l.thick.to(m.a, end, Math.min(2.1, l.thick.end < 0.8 ? 1 : l.thick.end * 1.6), springy), noise('stretch');
    if (m.verb === 'fold') l.folds.to(m.a, end, 1, springy), noise('fold');
    if (m.verb === 'smooth') {
      l.folds.to(m.a, end, 0);
      // whatever pulled it down from below lets go as well
      for (const q of all.slice(at)) q.dip.to(m.a, end, 0);
      l.torn.to(m.a, end, 0);
      l.aside.to(m.a, end, 0);
      l.thick.to(m.a, end, 1);
      noise('slide-up', m.a, 0.7);
    }
    if (m.verb === 'slide') l.aside.to(m.a, end, l.aside.end + (m.args[1] === 'left' ? -1 : 1), heavy), noise('whoosh');
    if (m.verb === 'crack') l.torn.to(m.a + long * 0.25, m.a + long * 0.6, 1, springy), l.shakes.push([m.a, m.a + long * 0.5]), noise('crack', m.a + long * 0.25);
    if (m.verb === 'heat') l.warm.to(m.a, end, 1), l.cold.to(m.a, m.a + long * 0.4, 0), noise('sizzle');
    if (m.verb === 'cool') l.cold.to(m.a, end, 1), l.warm.to(m.a, m.a + long * 0.4, 0), noise('freeze');
    if (m.verb === 'melt') l.melted.to(m.a, m.a + long * 1.25, 1, ease.soft), noise('drip', m.a + 0.2), noise('drip', m.a + long * 0.7, 0.8);
    if (m.verb === 'pass' || m.verb === 'bounce') {
      const up = m.args[0] === 'up', goal = m.verb === 'bounce' ? at - 0.12 : m.args[1] ? index(m.args[1]) + 0.5 : up ? -0.8 : n + 0.75;
      if (!passes++ || shown.end < 0.5) {
        place_.to(m.a - 0.02, m.a - 0.01, up ? n + 0.75 : -0.95);
        shown.to(m.a - 0.01, m.a + 0.2, 1, ease.back);
      }
      if (m.verb === 'bounce') {
        const hit = m.a + long * 0.45;
        place_.to(m.a, hit, goal, ease.in).to(hit, end, -0.95, ease.out);
        l.dents.push(hit);
        for (let j = 0; j < at; j++) all[j]!.dents.push(m.a + long * 0.3);
        noise('boing', hit);
        shown.to(end + 0.35, end + 0.75, 0);
        look = { x: 0, y: layerY(at) + 0.8, w: W * 0.7, h: 3.6 };
      } else {
        const from = place_.at(m.a + 0.01);
        place_.to(m.a + 0.05, end, goal, ease.soft);
        all.forEach((q, j) => {
          const k = (j - from) / (goal - from);
          if (k > 0 && k < 1) q.dents.push(mix(m.a, end, 0.12 + 0.76 * k)), q.lit.to(mix(m.a, end, k), mix(m.a, end, k) + 0.15, 0.8).to(m.b, m.b + 0.7, 0);
        });
        if (!m.args[1]) shown.to(end + 0.3, end + 0.7, 0);
        noise(up ? 'slide-up' : 'slide-down');
        look = { x: 0, y: middle, w: W * 0.8, h: H * 0.95 };
      }
    }
    eye.follow(m, look, moves[i + 1], m.verb === 'bounce' ? 0.08 : 0.3, m.verb === 'bounce' ? 0.4 : 0.94);
  });
  const traveller = through ? ctx.paper(opts.through ?? 'arrow') : null, shine = glow('#fff0b0', 1.7);
  if (traveller) group.add(traveller.group, shine);

  // ---------------------------------------------------------------- the edges between the layers
  const edges = Array.from({ length: n + 1 }, () => new Float32Array(N + 1)), names = new Float32Array(n);
  const bell = (x: number, wide = 0.42) => Math.exp(-((x / wide) ** 2));
  /** Wrinkles: broad hills and narrow valleys, as in a fingertip that was too long in the bath. */
  const wrinkle = (x: number) => Math.abs(Math.cos(x * (upright ? 8 : 13) + 0.6)) ** 0.5 - 0.62;
  const layEdges = (u: number) => {
    let high = 0;
    for (const l of all) high += l.thick.at(u) * (1 - 0.985 * l.melted.at(u));
    const unit = (H * share) * Math.min(1, (n * 1.45) / Math.max(high, 0.1));
    for (let q = 0; q <= N; q++) {
      const x = (q / N) * 2 - 1;
      let y = floor;
      edges[n]![q] = y;
      let bend = 0, rough = 0;
      for (let i = n - 1; i >= 0; i--) {
        const l = all[i]!, melted = l.melted.at(u), t = unit * l.thick.at(u) * (1 - 0.985 * melted), dip = l.dip.at(u);
        y += t;
        // what pulls on a layer bends it, and everything above goes along
        bend += dip * 0.5 * Math.min(1, unit * 0.75) * bell(x);
        let dent = 0;
        for (const d of l.dents) dent += pulse(u, d - 0.12, 0.7) * 0.2;
        rough = rough * 0.92 + l.folds.at(u) * Math.min(0.42, unit * 0.36) * wrinkle(x);
        const alive = l.matter.alive ? 0.035 * Math.sin(x * 9 + u * 2.1 + i) + 0.02 * Math.sin(x * 17 - u * 1.4) : 0.008 * Math.sin(x * 11 + i * 2);
        const drip = melted * (1 - melted) * 0.55 * Math.sin(x * 13 + i) * Math.sin(x * 5.3);
        edges[i]![q] = y - bend - dent * bell(x, 0.16) + rough + alive + drip;
      }
    }
  };
  const near = (i: number, x: number) => edges[clamp(i, 0, n)]![clamp(Math.round(((x / W) * 2 * 0.5 + 0.5) * N), 0, N)]!;

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u);
      layEdges(u);
      all.forEach((l, i) => {
        const upper = edges[i]!, lower = edges[i + 1]!, build = ramp(u, 0.1 + (n - 1 - i) * 0.17, 0.6, ease.back), fall = (1 - build) * 3.5;
        let shiver = 0;
        for (const [a, b] of l.shakes) shiver += 0.06 * tremble(u, a, b, 46);
        const off = l.aside.at(u) * W * 0.24 + shiver, wide = W * (1 + 0.012 * Math.sin(i * 2.3)), warm = l.warm.at(u), cold = l.cold.at(u), lit = l.lit.at(u);
        l.strip.lay((k, out) => {
          const q = Math.min(N, Math.round(k * N)), x = (k - 0.5) * wide + off;
          out[0] = x + 0.05 * (hash(i) - 0.5);
          out[1] = upper[q]! + fall;
          out[2] = x;
          out[3] = Math.min(lower[q]! + 0.02, upper[q]! - 0.03) + fall;
        });
        l.top.lay((k, out) => {
          const q = Math.min(N, Math.round(k * N)), x = (k - 0.5) * wide + off;
          out[0] = x * 0.955 + 0.16;
          out[1] = upper[q]! + 0.27 + fall;
          out[2] = x;
          out[3] = upper[q]! - 0.05 + fall;
        });
        l.top.group.visible = i === 0 || Math.abs(off) > 0.3 || all[i - 1]!.melted.at(u) > 0.5 || Math.abs(all[i - 1]!.aside.at(u)) > 0.1;
        const s = l.strip.material.surface, c = mergeColour(warm > 0.01 ? '#ff5a10' : cold > 0.01 ? COLD : '#ffe27a');
        s.tint.value.set(c.r, c.g, c.b, warm > 0.01 ? 0.88 * warm : cold > 0.01 ? 0.8 * cold : 0.16 * lit);
        s.glow.value = 0.16 * warm + 0.4 * lit + warm * 0.06 * Math.sin(u * 6);
        s.frost.value = 0.35 * cold;
        l.top.material.surface.tint.value.copy(s.tint.value);
        l.top.material.surface.glow.value = s.glow.value;
        const cy = (near(i, 0) + near(i + 1, 0)) / 2, high = near(i, 0) - near(i + 1, 0);
        l.halo.visible = warm > 0.02;
        place(l.halo, off, cy, l.z + 0.1);
        l.halo.scale.set(W * 1.25, Math.max(1, high * 2.6), 1);
        l.halo.material.opacity = 0.22 * warm * (0.92 + 0.08 * Math.sin(u * 5));
        const torn = l.torn.at(u);
        l.crack.visible = torn > 0.01 && l.melted.at(u) < 0.9;
        l.strip.group.visible = l.melted.at(u) < 0.98;
        // on an upright phone the names take the right half, so the cracks are on the left
        place(l.crack, off + (upright ? -W * 0.31 : i % 2 ? 0.5 : -0.35), (near(i, 0) + near(i + 1, 0)) / 2 + 0.02, l.z + 0.03);
        l.crack.scale.set(Math.max(0.01, torn * (upright ? 1.25 : 2.9)), Math.max(0.01, (high * 1.04) / (CRACK * 1.25)), 1);
        names[i] = (edges[i]![N - 6]! + edges[i + 1]![N - 6]!) / 2;
      });
      // names of thin layers must not lie on top of each other
      for (let round = 0; round < 3; round++) for (let i = n - 2; i >= 0; i--) {
        const room = 0.62 - (names[i]! - names[i + 1]!);
        if (room > 0) [names[i], names[i + 1]] = [names[i]! + room / 2, names[i + 1]! - room / 2];
      }
      all.forEach((l, i) => {
        const at = eye.inside(W / 2 - l.label.w * (upright ? 0.36 : 0.1), names[i]!, l.z + 0.4, l.label, cam);
        l.label.set({ x: at.x, y: at.y, z: l.z + 0.4, k: at.k * ramp(u, 0.7 + i * 0.12, 0.4, ease.back) * clamp((0.55 - Math.abs(at.y - names[i]!)) * 10), lit: l.lit.at(u) });
        // what has melted away has no name any more
        if (l.melted.at(u) > 0.6) l.label.group.visible = false;
      });
      if (traveller) {
        const v = place_.at(u), k = shown.at(u) * (1.15 / Math.max(traveller.w, traveller.h)), x = upright ? -0.5 : -0.4;
        const j = clamp(Math.floor(v), 0, n - 1), y = v <= 0 ? mix(near(0, x), floor + H + 0.8, clamp(-v)) : v >= n ? floor - (v - n) * 1.6 : mix(near(j, x), near(j + 1, x), v - j);
        let hit = 0;
        for (const l of all) for (const d of l.dents) hit += pulse(u, d - 0.05, 0.4);
        traveller.set({ x: x + 0.06 * Math.sin(u * 2.2), y: y - 0.5 * traveller.h * k + (v < 0 ? 0.1 * Math.sin(u * 3) : 0), z: 0.62, k, squash: 0.3 * hit, rz: 0.08 * Math.sin(u * 2.6), glow: 0.15, hidden: k < 0.01 }, u);
        shine.visible = k > 0.01;
        place(shine, x, y, 0.6);
        shine.material.opacity = 0.35 * clamp(shown.at(u));
      }
      return cam;
    },
  };
};

/** Three cracks from the upper edge, the longest one in the middle. */
function jag(seed: number): string {
  return [[74, 200, 12], [28, 120, 7], [126, 145, 8]].map(([middle, deep, width], c) => {
    const left: string[] = [], right: string[] = [];
    for (let i = 0; i <= 8; i++) {
      const x = middle! + (i % 2 ? 8 : -8) * (0.5 + hash(seed + c * 9 + i)), wide = width! * (1 - i / 8.6);
      left.push(`${x - wide} ${(i * deep!) / 8}`);
      right.unshift(`${x + wide} ${(i * deep!) / 8}`);
    }
    return `<path d="M${left.join('L')}L${right.join('L')}Z" fill="#24102c"/>`;
  }).join('');
}
