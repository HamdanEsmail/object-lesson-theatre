import * as THREE from 'three';
import type { Cue, Label, MakeRig } from '../api';
import { clamp, ease, hash, mix, ramp } from '../math';
import { backdrop } from './backdrop';
import { cardboard, glow, place, sheet, sheetOfPicture } from './cut';
import { Eye } from './eye';
import { Swarm } from './swarm';
import { Track, springy } from './track';

const SHOWN = 20;
/** One place on a shelf. Whoever comes from somewhere else hops, everybody else falls from above. */
interface Stay { on: number; off: number; from?: { row: number; slot: number }; gone?: 'hop' | 'up' }
interface Row { name: string; value: number; steps: { t: number; value: number }[]; slots: Stay[][]; lit: Track }

/** Rows of things on shelves with their number in front. */
export const count: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  const ids = [1, 2, 3].filter((i) => opts[`r${i}`] && opts[`p${i}`]), start = ids.map((i) => Math.max(0, Number(opts[`n${i}`]) || 0)), rowOf = (word?: string) => Math.max(0, ids.indexOf(Number(word?.slice(1) ?? 1)));

  // the numbers are played through once, so that the size of a piece can be chosen: 5000 people are twenty papers
  const values = [...start];
  let most = Math.max(1, ...start);
  const after = moves.map((m) => {
    const r = rowOf(m.args[0]), n = Number(m.args[m.verb === 'move' ? 2 : 1]) || 0;
    if (m.verb === 'set') values[r] = n;
    if (m.verb === 'add') values[r] = values[r]! + n;
    if (m.verb === 'take') values[r] = Math.max(0, values[r]! - n);
    if (m.verb === 'double') values[r] = values[r]! * 2;
    if (m.verb === 'move') {
      const to = rowOf(m.args[1]), much = Math.min(n, values[r]!);
      values[r] = values[r]! - much;
      values[to] = values[to]! + much;
    }
    most = Math.max(most, ...values);
    return [...values];
  });
  const unit = [1, 2, 5].flatMap((d) => Array.from({ length: 15 }, (_, e) => d * 10 ** e)).sort((a, b) => a - b).find((x) => most / x <= SHOWN) ?? 1, papers = (v: number) => (v <= 0 ? 0 : clamp(Math.round(v / unit), 1, SHOWN));

  // ---------------------------------------------------------------- where everything stands
  const n = ids.length, W = upright ? 4.7 : 9.4, H = upright ? 6.7 : 4.95, floor = upright ? 0.55 : 0.8, each = H / n, field = upright ? { x: -W / 2 + 0.15, w: W - 0.3, h: each - 1.25 } : { x: -W / 2 + 2.35, w: W - 2.5, h: each - 0.55 };
  const shown = papers(most);
  let columns = 1, size = 0;
  for (let c = 1; c <= shown; c++) {
    const s = Math.min(field.w / c, field.h / Math.ceil(shown / c) / 0.92, upright ? 1.5 : 1.7);
    if (s > size + 1e-6) [columns, size] = [c, s];
  }
  const shelf = (r: number) => floor + (n - 1 - r) * each;
  const spot = { x: 0, y: 0 }, stand = (r: number, slot: number) => {
    const line = Math.floor(slot / columns), wide = Math.min(size, 1.7);
    spot.x = field.x + ((slot % columns) + 0.5) * wide + (upright ? (field.w - columns * wide) / 2 : 0);
    spot.y = shelf(r) + 0.06 + line * size * 0.92 + size * 0.47;
    return spot;
  };

  // ---------------------------------------------------------------- what the moves do
  const rows: Row[] = ids.map((id, r) => ({ name: opts[`r${id}`]!, value: start[r]!, steps: [{ t: -9, value: start[r]! }], lit: new Track(0), slots: Array.from({ length: SHOWN }, (_, j) => (j < papers(start[r]!) ? [{ on: -9, off: Infinity }] : [])) }));
  const filled = (r: Row) => r.slots.filter((s) => s.at(-1)?.off === Infinity).length;
  const change = (r: Row, value: number, a: number, long: number, from?: (j: number) => Stay['from'], gone: Stay['gone'] = 'up') => {
    const had = filled(r), want = papers(value), steps = Math.max(1, Math.min(Math.abs(want - had) || 1, 12)), old = r.value, times: number[] = [];
    for (let j = 0; j < Math.abs(want - had); j++) {
      const t = a + (long * (j + 0.4)) / Math.abs(want - had);
      times.push(t);
      if (want > had) r.slots[had + j]!.push({ on: t, off: Infinity, from: from?.(j) });
      else Object.assign(r.slots[had - 1 - j]!.at(-1)!, { off: t - (gone === 'hop' ? 0.45 : 0), gone });
    }
    for (let s = 1; s <= steps; s++) r.steps.push({ t: a + (long * (s - 0.4)) / steps, value: s === steps ? value : Math.round(mix(old, value, s / steps)) });
    r.value = value;
    return times;
  };
  const pages: { a: number; b: number; label: Label }[] = [];
  const eye = new Eye(ctx, { x: 0, y: floor + H / 2 - 0.05, w: W + (upright ? 0.6 : 1.5), h: H + (upright ? 0.75 : 1.15) });
  moves.forEach((m, i) => {
    const long = m.b - m.a, row = rows[rowOf(m.args[0])]!, r = rows.indexOf(row), goal = after[i]!;
    let look = { x: 0, y: shelf(r) + each / 2, w: W * 1.08, h: each * 1.25 };
    const light = (x: Row) => x.lit.to(m.a, m.a + 0.25, 1).to(m.b + 0.35, m.b + 1.1, m.verb === 'mark' ? 0.55 : 0);
    const clicks = (times: number[], noise: Cue['noise']) => times.forEach((t, j) => (j < 6 || j % 2) && noise && cues.push({ t, noise, gain: 0.55 }));
    if (m.verb === 'date') {
      const label = ctx.label(m.args[0] ?? m.text ?? '');
      group.add(label.group);
      pages.push({ a: m.a, b: Math.max(m.b + 0.5, m.a + 2), label });
      cues.push({ t: m.a, noise: 'fold' }, { t: m.a + 0.35, noise: 'stamp', gain: 0.6 });
      look = { x: 0, y: floor + H * 0.56, w: W * 0.75, h: 3.8 };
    } else light(row);
    if (m.verb === 'mark') cues.push({ t: m.a, noise: 'ding' });
    if (m.verb === 'set') clicks(change(row, goal[r]!, m.a + 0.15, long * 0.6), 'click'), cues.push({ t: m.a, noise: 'flap' });
    if (m.verb === 'add') clicks(change(row, goal[r]!, m.a + 0.3, long * 0.65), 'coin');
    if (m.verb === 'take') clicks(change(row, goal[r]!, m.a + 0.1, long * 0.65), 'pop');
    if (m.verb === 'double') {
      const had = Math.max(1, filled(row));
      clicks(change(row, goal[r]!, m.a + 0.4, long * 0.45, (j) => ({ row: r, slot: j % had })), 'pop');
      cues.push({ t: m.a + 0.2, noise: 'sparkle' });
    }
    if (m.verb === 'move') {
      const to = rowOf(m.args[1]), other = rows[to]!, had = filled(row);
      light(other);
      change(row, goal[r]!, m.a + 0.55, long * 0.6, undefined, 'hop');
      clicks(change(other, goal[to]!, m.a + 0.55, long * 0.6, (j) => ({ row: r, slot: Math.max(0, had - 1 - j) })), 'coin');
      look = { x: 0, y: floor + H / 2, w: W * 1.1, h: H };
    }
    eye.follow(m, look, moves[i + 1], 0.12, 0.3);
  });

  // ---------------------------------------------------------------- the paper
  group.add(backdrop(ctx.kind, 0, floor + H / 2 - 0.05, W + (upright ? 1.4 : 2.6), H + 1.7, -1.4));
  const wood = ctx.kind === 'soap' ? ['#8c3f5e', '#c96a8a', '#f0a0b4'] : ['#6e4a24', '#a9773f', '#d9a869'];
  const views = rows.map((row, r) => {
    const y = shelf(r), board = place(sheetOfPicture(cardboard(wood[2]!, wood[1]!, { colour: 'rgba(60,20,20,.14)', n: 60, size: 3 }, 1024, 30), W + 0.3), 0, y - 0.13, 0.35), edge = place(sheetOfPicture(cardboard(wood[1]!, wood[0]!, undefined, 1024, 10), W + 0.3), 0, y - 0.31, 0.34);
    const plank = place(sheetOfPicture(cardboard(wood[0]!, wood[1]!, undefined, 1024, 34), W + 0.3), 0, y + 0.14, -0.3), halo = place(glow('#ffe08a', 1), 0, y + each * 0.42, -0.5);
    halo.scale.set(W * 1.25, each * 1.5, 1);
    const swarm = new Swarm(ctx.paper(opts[`p${ids[r]}`]!), SHOWN * 2), name = ctx.label(row.name), numbers = new Map<number, Label>();
    for (const s of row.steps) if (!numbers.has(s.value)) numbers.set(s.value, ctx.label(s.value.toLocaleString('en-US')));
    group.add(plank, board, edge, halo, swarm.mesh, name.group, ...[...numbers.values()].map((l) => l.group));
    return { row, r, y, halo, swarm, name, numbers };
  });
  const calendar = pages.length ? sheet('<rect x="6" y="14" width="288" height="206" rx="16" fill="#d8c7a4"/><rect x="6" y="10" width="288" height="204" rx="16" fill="#fffaf0"/><path d="M6 62V26Q6 10 22 10H278Q294 10 294 26V62Z" fill="#e0453b"/><g fill="#7d1f1c"><circle cx="70" cy="34" r="9"/><circle cx="150" cy="34" r="9"/><circle cx="230" cy="34" r="9"/></g><g fill="#cfd4dc"><rect x="62" y="0" width="16" height="34" rx="8"/><rect x="142" y="0" width="16" height="34" rx="8"/><rect x="222" y="0" width="16" height="34" rx="8"/></g><path d="M294 176L254 214H278Q294 214 294 198Z" fill="#d8c7a4"/>', 300, 224, upright ? 4.1 : 4.6) : null;
  if (calendar) group.add(calendar);

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u);
      for (const { row, r, y, halo, swarm, name, numbers } of views) {
        const lit = row.lit.at(u), arrive = (j: number) => ramp(u, 0.15 + r * 0.15 + j * 0.03, 0.55, ease.back);
        for (let j = 0; j < SHOWN; j++) {
          // two papers for each place: one may still be leaving while the next one is coming
          swarm.hide(j);
          swarm.hide(SHOWN + j);
          row.slots[j]!.forEach((s, k) => {
            if (u < s.on - 0.45 || u > s.off + 0.45) return;
            const home = stand(r, j), hx = home.x, hy = home.y, q = u - s.on, coming = s.on < 0 ? 1 : ramp(u, s.on - 0.45, 0.45, s.from ? ease.soft : ease.in), leaving = s.gone === 'up' ? ramp(u, s.off, 0.45, ease.in) : u > s.off ? 1 : 0;
            if (leaving >= 1) return;
            let x = hx, yy = hy;
            if (s.from) {
              const f = stand(s.from.row, s.from.slot);
              x = mix(f.x, hx, coming);
              yy = mix(f.y, hy, coming) + Math.sin(coming * Math.PI) * (s.from.row === r ? 0.5 : 0.9);
            } else yy += (1 - coming) * 3.4;
            const squash = s.on > 0 && q > 0 ? 0.35 * Math.exp(-q * 7) * Math.cos(q * 22) : 0, hop = 0.12 * lit * Math.max(0, Math.sin(u * 7 - j * 0.6));
            const shownAt = s.on < 0 ? arrive(j) : s.from ? 1 : ramp(u, s.on - 0.45, 0.12);
            swarm.put(j + (k % 2) * SHOWN, x, yy + hop + leaving * 2.6, 0.1 + 0.012 * (j % 7) + (coming < 1 || leaving > 0 ? 0.5 : 0) + Math.floor(j / columns) * -0.03, size * 0.94 * shownAt * (1 - 0.7 * leaving), (hash(j + r * 31) - 0.5) * 0.1 + leaving * 1.5, { squash, glow: 0.16 * lit });
          });
        }
        swarm.done();
        halo.visible = lit > 0.01;
        halo.material.opacity = 0.5 * lit;
        let now = row.steps[0]!;
        for (const s of row.steps) if (u >= s.t) now = s;
        const bump = now.t > 0 ? Math.exp(-(u - now.t) * 6) : 0;
        for (const [value, l] of numbers) {
          const on = value === now.value, k = Math.min(2.5, (upright ? 2.2 : 2.15) / l.w, (each * 0.5) / l.h);
          l.set({ x: upright ? -W / 2 + (l.w * k) / 2 + 0.05 : -W / 2 + 1.1, y: upright ? y + each - 0.62 : y + Math.min(each * 0.55, 1.6), z: 0.6, k: on ? k * ramp(u, 0.3 + r * 0.15, 0.4, ease.back) * (1 + 0.16 * bump) : 0, lit });
        }
        const k = Math.min(1.1, (upright ? 2.1 : 2.2) / name.w);
        name.set({ x: upright ? W / 2 - (name.w * k) / 2 - 0.05 : -W / 2 + 1.1, y: upright ? y + each - 0.62 : Math.max(y - 0.05, (name.h * k) / 2 + 0.06), z: 0.7, k: k * ramp(u, 0.5 + r * 0.15, 0.4, ease.back), lit });
      }
      if (calendar) {
        const p = pages.find((x) => u >= x.a - 0.05 && u <= x.b + 0.5) ?? pages[0]!, come = ramp(u, p.a, 0.75, springy), go = ramp(u, p.b, 0.5, ease.in), there = u >= p.a && u <= p.b + 0.5, x = 0, y = floor + H * 0.56 + (1 - come) * 5 + go * 6;
        calendar.visible = there;
        place(calendar, x, y, 1.1, 0.03 * Math.sin(u * 1.4) + 0.2 * (1 - come) - 0.3 * go);
        for (const q of pages) q.label.set({ x, y: y - 0.45, z: 1.35, k: q === p && there ? Math.min(1.7, (upright ? 3.6 : 4) / q.label.w) : 0 });
      }
      return cam;
    },
  };
};
