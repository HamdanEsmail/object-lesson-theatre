import * as THREE from 'three';
import type { Cue, Label, MakeRig, PaperSprite, TimedMove } from '../api';
import { TAU, type Ease, clamp, ease, hash, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { type Sheet, place, sheet, sheetOfPicture } from './cut';
import { Eye } from './eye';
import { boardOf, matterOf } from './matter';
import { Track, springy } from './track';

const drops: Ease = (p) => p * p, climbs: Ease = (p) => 1 - (1 - p) ** 2;
const TURNS: Record<string, number> = { none: 0, quarter: TAU / 4, half: TAU / 2, full: TAU };
const TOLD: Record<string, string> = { quarter: 'a quarter turn', half: 'half a turn', full: 'one full turn' };
const ARROWS = { down: ['#a5261f', '#f0523c', -TAU / 4], up: ['#135d8f', '#36a7e0', TAU / 4], left: ['#a35a00', '#ffb02e', TAU / 2], right: ['#a35a00', '#ffb02e', 0] } as const;
type Way = keyof typeof ARROWS;

/** A pale copy that stays in the air where the thing was at time t. */
interface Ghost { art: PaperSprite; t: number; x: number; y: number; turn: number; until: number }
interface Force { way: Way; a: number; until: number; mesh: Sheet; label: Label; on: Body }
interface Body {
  art: PaperSprite; label: Label; holder: THREE.Group;
  /** Scale of the paper, and half of its size then. */
  k: number; hw: number; hh: number;
  /** The middle of the thing. */
  x: Track; y: Track; turn: Track;
  hits: { t: number; much: number }[]; busy: [number, number][]; ghosts: Ghost[]; told: { label: Label; a: number; until: number; x: number; y: number }[];
  /** Which way up it lies, in whole quarters. */
  lies: number; wet: Track; dry: Track;
}

/** Something on an edge above the ground or above water: slides, tips, falls, turns, bounces, floats, sinks. */
export const fall: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], soap = ctx.kind === 'soap';
  const two = !!opts.other, ground = opts.ground ?? 'the ground', pool = /water|sea|ocean|lake|river|pool|bath|tub|liquid|juice|soup|milk|oil/i.test(ground), ledge = !!opts.from, raises = moves.filter((m) => m.verb === 'higher');
  const S = upright ? (two ? 1.2 : 1.9) : two ? 1.7 : 2.1, wide = upright ? 5.5 : 10.4, G = 0.62, edge = ledge ? (upright ? (two ? 0.15 : -0.62) : -1.35) : -wide / 2, surface = pool ? (upright ? 2.95 : 2.6) : G;
  // The last `higher` takes the edge to the top of the picture, however many there are.
  const high = upright ? 5.3 : 3.95, level = (n: number) => G + (high - G) * (raises.length > 1 ? 0.5 + (0.5 * n) / raises.length : raises.length ? 0.6 + 0.4 * n : 1);
  // on an edge there has to be air above the thing for whatever flies up or hangs over it
  const air = !ledge ? 0 : Math.max(0, ...moves.map((m) => (m.verb === 'rise' ? 1.25 : m.verb === 'toss' ? 0.9 : m.verb === 'arrow' && m.args.includes('down') ? 0.7 : 0))) * S;
  const L = new Track(ledge ? level(0) : G), top = air + (ledge ? high : pool ? surface + 1.1 : upright ? 4.6 : 3.4) + S * (upright ? 1.05 : 0.95) + 0.5;
  const whole = { x: 0, y: (top + 0.05) / 2, w: wide - (upright ? 0.1 : 0.9), h: top + 0.25 }, eye = new Eye(ctx, whole);
  group.add(backdrop(ctx.kind, 0, top / 2 + 0.1, wide + (upright ? 1.1 : 1.6), top + 1.9, -1.6));

  // ---------------------------------------------------------------- the actors
  const bodyOf = (id: string, i: number): Body => {
    const art = ctx.paper(id), k = S / Math.max(art.w, art.h), hw = (art.w * k) / 2, hh = (art.h * k) / 2, holder = new THREE.Group(), label = ctx.label(id);
    holder.add(art.group);
    group.add(holder, label.group);
    const first = moves.find((m) => m.verb !== 'arrow' && acts(m, i))?.verb;
    const x = ledge ? edge - 0.35 - hw - i * (S + 0.15) : two ? (i ? 1 : -1) * (upright ? 1.25 : 1.9) : first === 'roll' || first === 'bounce' ? -wide * 0.22 : 0;
    const y = ledge ? L.at(0) + hh : pool ? (first === 'rise' ? G + hh : surface + hh * 0.3) : G + hh;
    return { art, label, holder, k, hw, hh, x: new Track(x), y: new Track(y), turn: new Track(0), hits: [], busy: [], ghosts: [], told: [], lies: 0, wet: new Track(pool && !ledge ? 1 : 0), dry: new Track(0) };
  };
  /** With two of them a move is for both, unless it names one. */
  const acts = (m: TimedMove, i: number) => !m.args.some((w) => w === 'thing' || w === 'other') || m.args.includes(i ? 'other' : 'thing');
  const bodies = [opts.thing!, ...(two ? [opts.other!] : [])].map(bodyOf);
  /** How far the middle is above whatever it lies on, for a thing that has turned. */
  const rest = (b: Body, turn: number) => Math.abs(Math.cos(turn)) * b.hh + Math.abs(Math.sin(turn)) * b.hw;
  const lands = (b: Body, i: number) => (ledge ? edge + (two ? (i ? 1.05 : 1.2 + S) * (upright ? 0.72 : 1) : upright ? 1.55 : 2.3) + b.hw * 0.3 : b.x.end);
  const forces: Force[] = [];

  // ---------------------------------------------------------------- what the moves do
  moves.forEach((m, i) => {
    const long = m.b - m.a, a = m.a, end = a + long * 0.92, noise = (n: Cue['noise'], t = a, gain = 1) => n && cues.push({ t, noise: n, gain });
    const quiet = m.verb === 'arrow';
    for (const f of forces) if (!quiet) f.until = Math.min(f.until, a);
    let look = { x: 0, y: 0, w: 0, h: 0 };
    bodies.forEach((b, j) => {
      if (!acts(m, j) || (quiet && j && !m.args.includes('other'))) return;
      const x = b.x.end, y = b.y.end, turn = b.turn.end;
      if (!quiet) b.busy.push([a, m.b]);
      for (const g of b.ghosts) g.until = Math.min(g.until, a);
      for (const t of b.told) t.until = Math.min(t.until, a);
      const frame = (x0: number, x1: number, y0: number, y1: number) => {
        const l = Math.min(x0, x1) - S * 0.8, r = Math.max(x0, x1) + S * 0.8, low = Math.min(y0, y1) - S * 0.75, up = Math.max(y0, y1) + S * 0.75;
        look = { x: (l + r) / 2, y: (low + up) / 2, w: r - l, h: up - low };
      };
      const hit = (t: number, much: number) => {
        b.hits.push({ t, much });
        if (pool && !(ledge && b.y.end > L.end)) noise('splash', t, 0.5 + much * 0.5);
        else noise('thud', t, much);
      };
      /** Pale copies at a few seconds of the way. */
      const trail = (times: number[]) => times.forEach((t) => {
        const art = b.art.clone();
        group.add(art.group);
        b.ghosts.push({ art, t, x: b.x.at(t), y: b.y.at(t), turn: b.turn.at(t), until: Infinity });
      });
      if (m.verb === 'slide') {
        // where both are pushed, the second one stops behind the first
        const to = ledge ? edge + b.hw * 0.06 - (j && acts(m, 0) ? S + 0.15 : 0) : x + (upright ? 1.5 : 2.6);
        b.x.to(a, end, to, ease.soft);
        noise('stretch', a, 0.6);
        frame(x, to, y, y);
      }
      if (m.verb === 'tip' && ledge && !(j && acts(m, 0))) {
        // turns around the edge, and slips over it a little
        const lean = -0.62, out = b.hw * 0.36, from = b.x.end;
        if (from < edge) b.x.to(a, a + long * 0.3, edge + b.hw * 0.05, ease.soft);
        b.x.to(a + long * 0.3, end, edge + out * Math.cos(lean) - b.hh * Math.sin(lean), drops);
        b.y.to(a + long * 0.3, end, L.end + out * Math.sin(lean) + b.hh * Math.cos(lean), drops);
        b.turn.to(a + long * 0.3, end, b.lies * (TAU / 4) + lean, drops);
        noise('stretch', a + long * 0.2);
        frame(edge, edge, y, y);
      }
      if (m.verb === 'fall') {
        const much = TURNS[m.args.find((w) => w in TURNS) ?? 'none']!, goal = b.lies * (TAU / 4) - much, floor = a + long * (pool ? 0.6 : 0.7), to = lands(b, j), bottom = pool ? surface + 0.1 : G + rest(b, goal);
        const begin = a;
        if (ledge && b.x.end < edge && turn === b.lies * (TAU / 4)) b.y.to(begin, begin + long * 0.16, y + 0.35, climbs);
        b.x.to(begin, floor, to, ease.line);
        b.y.to(b.y.end > y ? begin + long * 0.16 : begin, floor, bottom, drops);
        b.turn.to(begin, floor, goal, ease.line);
        b.lies = Math.round(goal / (TAU / 4));
        noise('slide-down', begin, 0.8);
        hit(floor, 1);
        const steps = upright ? [0.42, 0.68, 0.88] : [0.3, 0.55, 0.74, 0.9];
        trail(steps.map((s) => begin + (floor - begin) * s));
        if (pool) b.y.to(floor, floor + long * 0.14, surface - b.hh * 0.7, climbs).to(floor + long * 0.14, m.b, surface + b.hh * 0.3, springy), b.wet.to(floor, floor + 0.1, 1);
        const words = m.args.map((w) => TOLD[w]).find(Boolean);
        if (words && !(j && acts(m, 0))) {
          const label = ctx.label(words), t = begin + (floor - begin) * 0.6;
          group.add(label.group);
          b.told.push({ label, a: floor - 0.1, until: Infinity, x: b.x.at(t) + (upright ? 0.9 : 1.5) + b.hw * 0.4, y: b.y.at(t) + 0.55 });
        }
        frame(edge, to, L.end + S * 0.3, bottom);
      }
      if (m.verb === 'drift') {
        const to = lands(b, j), bottom = pool ? surface + b.hh * 0.2 : G + rest(b, b.lies * (TAU / 4)), n = 5;
        for (let s = 1; s <= n; s++) {
          const p = s / n, sway = s === n ? 0 : (s % 2 ? 1 : -1) * 0.75;
          b.x.to(a + (long * (s - 1)) / n, a + (long * s) / n, to + sway, ease.soft);
          b.turn.to(a + (long * (s - 1)) / n, a + (long * s) / n, b.lies * (TAU / 4) + sway * 0.42, ease.soft);
          b.y.to(a + (long * (s - 1)) / n, a + (long * s) / n, y + (bottom - y) * p, ease.line);
        }
        b.wet.to(m.b - 0.1, m.b, pool ? 1 : 0);
        trail([0.3, 0.55, 0.8].map((s) => a + long * s));
        noise('wind', a, 0.6);
        frame(x, to, y, bottom);
      }
      if (m.verb === 'toss') {
        const much = TURNS[m.args.find((w) => w in TURNS) ?? 'full']!, goal = turn - much, up = Math.min(top - S * 0.55, y + S * 1.5), base = y - rest(b, turn) + rest(b, goal);
        b.y.to(a, a + long * 0.42, up, climbs).to(a + long * 0.42, a + long * 0.84, base, drops);
        b.turn.to(a, a + long * 0.84, goal, ease.line);
        b.lies = Math.round(goal / (TAU / 4));
        trail([0.12, 0.3, 0.52, 0.7].map((s) => a + long * s));
        noise('whoosh');
        hit(a + long * 0.84, ledge ? 0.35 : 0.8);
        frame(x, x, y, up);
      }
      if (m.verb === 'bounce') {
        const base = pool ? surface + b.hh * 0.3 : G + rest(b, turn), far = upright ? 0.35 : 0.75;
        let t = a;
        if (y > base + 0.2) b.y.to(a, (t = a + long * 0.24), base, drops), hit(t, 1);
        [[0.34, 1.5], [0.24, 0.72], [0.14, 0.26]].forEach(([share, hop]) => {
          const next = t + long * share!;
          b.x.to(t, next, b.x.end + far * share! * 3, ease.line);
          b.y.to(t, (t + next) / 2, base + S * hop! * 0.85, climbs).to((t + next) / 2, next, base, drops);
          noise('boing', t, 0.4 + hop! * 0.4);
          b.hits.push({ t: next, much: 0.3 + hop! * 0.4 });
          t = next;
        });
        frame(x, b.x.end, base, base + S * 1.2);
      }
      if (m.verb === 'roll') {
        const way = m.args.includes('left') ? -1 : 1, far = way * (upright ? 1.7 : 3.2), to = clamp(x + far, -wide / 2 + S * 0.6, wide / 2 - S * 0.6);
        b.x.to(a, end, to, ease.soft);
        b.turn.to(a, end, turn - (to - x) / Math.max(0.3, Math.min(b.hw, b.hh)), ease.soft);
        noise('hum', a, 0.5);
        frame(x, to, y, y);
      }
      if (m.verb === 'float') {
        const to = surface + b.hh * 0.3;
        b.y.to(a, a + long * 0.7, to, springy);
        b.wet.to(a, a + 0.2, 1);
        noise('bubble', a, 0.7);
        frame(x, x, to, to);
      }
      if (m.verb === 'sink') {
        const bottom = G + rest(b, turn) + 0.02;
        b.wet.to(a, a + 0.1, 1);
        b.y.to(a, a + long * 0.8, bottom, ease.soft);
        b.turn.to(a, a + long * 0.5, turn + 0.16, ease.soft).to(a + long * 0.5, a + long * 0.85, turn, ease.soft);
        noise('bubble');
        noise('thud', a + long * 0.8, 0.4);
        frame(x, x, y, bottom);
      }
      if (m.verb === 'rise') {
        const to = pool && y < surface - 0.1 ? surface + b.hh * 0.3 : ledge ? y + S * 1.2 : top - S * 0.95;
        b.y.to(a, end, to, ease.soft);
        if (to > surface + b.hh) b.wet.to(a, a + long * 0.4, 0);
        noise('slide-up', a, 0.8);
        frame(x, x, y, to);
      }
      if (m.verb === 'again' || m.verb === 'higher') {
        const up = m.verb === 'higher' && ledge && !j ? level(raises.indexOf(m) + 1) : L.end, begin = a + (m.verb === 'higher' ? long * 0.35 : 0), home = ledge ? edge - 0.35 - b.hw - j * (S + 0.15) : b.x.at(0);
        if (up > L.end + 0.01) L.to(a, a + long * 0.4, up, ease.back), noise('slide-up', a), noise('click', a + long * 0.4, 0.6);
        b.dry.to(begin, begin + 0.22, 1, ease.in).to(begin + 0.24, begin + 0.5, 0, ease.pop);
        b.x.to(begin + 0.22, begin + 0.23, home);
        b.y.to(begin + 0.22, begin + 0.23, ledge ? up + b.hh : b.y.at(0));
        b.turn.to(begin + 0.22, begin + 0.23, 0);
        b.lies = 0;
        b.wet.to(begin + 0.22, begin + 0.23, b.wet.at(0));
        noise('pop', begin + 0.2);
        frame(home, edge, up + b.hh, up);
      }
      if (quiet) {
        const way = (m.args.find((w) => w in ARROWS) ?? 'down') as Way, [dark, light] = ARROWS[way], label = ctx.label(m.text ?? '');
        const mesh = sheet(`<path d="M8 62H176V14L292 100L176 186V138H8Q24 100 8 62Z" fill="${dark}"/><path d="M22 72H188V38L272 100L188 162V128H22Q34 100 22 72Z" fill="${light}"/>`, 300, 200, S * 0.86, { rim: 6 });
        for (const f of forces) if (f.on === b && f.way === way) f.until = Math.min(f.until, a);
        group.add(mesh, label.group);
        forces.push({ way, a, until: Infinity, mesh, label, on: b });
        noise('whoosh', a, 0.6);
        // all arrows that can be seen by then belong into the picture, with their words
        const ways = forces.filter((f) => f.on === b && f.until > a).map((f) => f.way), out = S * (upright ? 1.6 : 1.15);
        frame(x - (ways.includes('right') ? out : 0), x + (ways.includes('left') ? out : 0) + S * 0.8, y - (ways.includes('up') ? out : 0), y + (ways.includes('down') ? out : 0));
      }
    });
    if (look.w) eye.follow(m, look, moves[i + 1], two && upright ? 0.1 : 0.3, two && upright ? 0.4 : 0.94);
  });

  // ---------------------------------------------------------------- the paper
  const span = wide + 0.5, soil = sheetOfPicture(boardOf(pool ? matterOf('sand') : matterOf(ground, 1), 1024, 200), span);
  place(soil, 0, G - 0.9 + 0.2, 0.42);
  soil.scale.y = 1.8 / ((span * 200) / 1024);
  const strip = sheet(`<path d="M0 6H1000V16H0Z" fill="#fff8ea"/>`, 1000, 20, span, { rim: 0 });
  place(strip, 0, G + 0.17, 0.44);
  group.add(soil, strip);
  const groundLabel = ctx.label(ground), fromLabel = ledge ? ctx.label(opts.from!) : null;
  group.add(groundLabel.group);
  let table: THREE.Group | null = null;
  if (ledge) {
    const words = opts.from!, legs = /table|desk|counter|shelf|chair|bench|bed|stool/i.test(words), m = matterOf(words, 0), known = /[a-z]/i.test(words) && !legs, from = -wide / 2 - 0.5, w = edge - from, tall = high + 1;
    const [light, dark] = known ? [m.top, m.low] : soap ? ['#e39a52', '#9c5423'] : ['#c98a4b', '#7d4822'], u = 100, W = w * u, H = tall * u;
    const plank = `<path d="M0 0H${W - 10}Q${W} 0 ${W} 12V30Q${W} 42 ${W - 10} 42H0Z" fill="${dark}"/><path d="M0 0H${W - 10}Q${W - 3} 0 ${W - 3} 10V20Q${W - 3} 28 ${W - 10} 28H0Z" fill="${light}"/>`;
    const under = legs
      ? `<path d="M${W * 0.62} 40H${W * 0.62 + 46}L${W * 0.62 + 38} ${H}H${W * 0.62 + 8}Z" fill="${dark}"/><path d="M${W * 0.62 + 6} 40H${W * 0.62 + 28}L${W * 0.62 + 24} ${H}H${W * 0.62 + 12}Z" fill="${light}"/><path d="M0 40H${W * 0.86}V84H0Z" fill="${dark}"/><path d="M0 40H${W * 0.86 - 8}V74H0Z" fill="${light}" opacity=".55"/>`
      : `<path d="M0 34H${W - 26}V${H}H0Z" fill="${dark}"/><path d="M0 34H${W - 44}V${H}H0Z" fill="${light}" opacity=".6"/>${Array.from({ length: 14 }, (_, i) => `<path d="M${hash(i) * W * 0.8} ${70 + hash(i + 0.4) * (H - 90)}h${30 + hash(i + 0.7) * 50}" stroke="${dark}" stroke-width="7" stroke-linecap="round" opacity=".5"/>`).join('')}`;
    table = new THREE.Group();
    const board = sheet(under + plank, W, H, w, { rim: 5 });
    place(board, from + w / 2, -tall / 2, -0.32);
    table.add(board, fromLabel!.group);
    group.add(table);
  }
  let water: Sheet | null = null;
  if (pool) {
    const left = ledge ? edge - 0.2 : -wide / 2 - 0.4, w = wide / 2 + 0.4 - left, h = surface - G + 0.35, W = 900, H = (900 * h) / w, m = matterOf(ground);
    const crest = `M0 26${Array.from({ length: 9 }, () => 'q25 -26 50 0t50 0').join('')}V${H}H0Z`;
    const behind = sheet(`<path d="${crest}" fill="${m.low}"/>`, W, H, w, { rim: 0 });
    water = sheet(`<path d="${crest}" fill="${m.top}"/><path d="${crest.replace(/V.*/, '')}" fill="none" stroke="#ffffff" stroke-width="7"/>`, W, H, w, { rim: 0 });
    water.material = Object.assign(water.material, { visible: false }); // only for its picture: paper cannot be seen through
    const clear = new THREE.Mesh(water.geometry, new THREE.MeshBasicMaterial({ map: water.material.map, transparent: true, opacity: 0.52, depthWrite: false }));
    clear.renderOrder = 3;
    water.add(clear);
    place(behind, left + w / 2, surface - h / 2 + 0.1, -0.42);
    place(water, left + w / 2, surface - h / 2, 0.36);
    group.add(behind, water);
  }
  // what flies up where something lands
  const puffs = Array.from({ length: 8 }, () => sheet(pool ? '<path d="M50 4Q88 54 88 74A38 38 0 0 1 12 74Q12 54 50 4Z" fill="#2f8fd8"/><path d="M50 22Q76 58 76 74A26 26 0 0 1 24 74Q24 58 50 22Z" fill="#8ad2f7"/>' : '<circle cx="60" cy="60" r="50" fill="#cbb08a"/><circle cx="55" cy="54" r="40" fill="#efdcb8"/>', pool ? 100 : 120, 120, pool ? 0.28 : 0.6, { rim: 4 }));
  group.add(...puffs);

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), level = L.at(u);
      if (table) {
        table.position.y = level;
        const tag = eye.inside(edge - (upright ? 1.05 : 1.7), level - 0.62, 0.3, fromLabel!, cam);
        // where the edge is almost out of the picture, its name goes as well
        const k = tag.k * 0.86, most = edge - 0.08 - fromLabel!.w * k * 0.5, gone = clamp((tag.x - most) / 0.25);
        fromLabel!.set({ x: Math.min(tag.x, most), y: tag.y - level, z: 0.3, k: k * ramp(u, 0.5, 0.4, ease.back) * (1 - gone) });
      }
      const under = eye.inside(ledge ? (upright ? 1.1 : 2.4) : 0, pool ? G + 0.38 : 0.32, 0.62, groundLabel, cam);
      groundLabel.set({ x: under.x, y: under.y, z: 0.62, k: under.k * 0.86 * ramp(u, 0.7, 0.4, ease.back) * (forces.some((f) => f.way === 'up' && u > f.a && u < f.until) ? 0 : 1) });
      if (water) water.rotation.z = 0.006 * Math.sin(u * 1.3);

      let splash = { t: -9, much: 0, x: 0, y: 0 };
      bodies.forEach((b, i) => {
        const wet = b.wet.at(u), free = b.busy.some(([x, y]) => u >= x && u < y) ? 0 : 1, small = 1 - b.dry.at(u), arrive = ramp(u, 0.15 + i * 0.2, 0.6, ease.back);
        const x = b.x.at(u), y = b.y.at(u) + wet * 0.07 * Math.sin(u * 2.1 + i * 2), turn = b.turn.at(u) + wet * 0.05 * Math.sin(u * 1.6 + i);
        let flat = 0;
        for (const h of b.hits) {
          if (u < h.t) continue;
          flat += 0.34 * h.much * Math.exp(-(u - h.t) * 7) * Math.cos((u - h.t) * 20);
          if (h.t > splash.t) splash = { t: h.t, much: h.much, x: b.x.at(h.t), y: ledge && b.y.at(h.t) > L.at(h.t) ? L.at(h.t) + 0.1 : pool ? surface : G + 0.1 };
        }
        const upend = Math.cos(turn) ** 2 - Math.sin(turn) ** 2, k = b.k * Math.max(0.001, arrive * small);
        place(b.holder, x, y - flat * b.hh * 0.4, 0.04 + 0.05 * i, turn);
        b.art.set({ x: 0, y: -b.art.h * k * 0.5, z: 0, k, squash: flat * upend, bend: 0.05 * Math.sin(u * 1.3 + i) }, u);
        for (const [n, g] of b.ghosts.entries()) {
          const there = ramp(u, g.t, 0.12) * (1 - ramp(u, g.until, 0.3));
          // the origin of a paper is the middle of its lower edge, so it is moved to turn around its own middle
          g.art.set({ hidden: there < 0.02, x: g.x + Math.sin(g.turn) * b.hh * 0.94 * there, y: g.y - Math.cos(g.turn) * b.hh * 0.94 * there, z: -0.3 + 0.025 * n - 0.14 * i, rz: g.turn, k: b.k * 0.94 * there, tint: soap ? '#f7c9d6' : '#b9e0df', tintK: 0.8 }, u);
        }
        for (const t of b.told) {
          const at = eye.inside(t.x, t.y, 0.7, t.label, cam);
          t.label.set({ x: at.x, y: at.y, z: 0.7, k: at.k * ramp(u, t.a, 0.35, ease.back) * (1 - ramp(u, t.until, 0.25)), lit: 1 });
        }
        // (upright there is only room for the words of the arrow)
        const pushed = forces.some((f) => (f.on === b || upright) && u > f.a - 0.2 && u < f.until) || b.ghosts.some((g) => u > g.t && u < g.until), above = eye.inside(x, y + rest(b, turn) + 0.42, 0.66, b.label, cam);
        // the second name goes above the first one where the two would cover each other
        const before = i ? bodies[0]!.label : null, close = before?.group.visible && Math.abs(before.group.position.x - above.x) < ((before.w + b.label.w) / 2) * above.k && Math.abs(before.group.position.y - above.y) < 0.6;
        b.label.set({ x: above.x, y: close ? before!.group.position.y + 0.62 * above.k : above.y, z: 0.66, k: above.k * 0.9 * ramp(u, 0.6 + i * 0.2, 0.4, ease.back) * free * (pushed ? 0 : 1) * small });
      });
      for (const f of forces) {
        const k = ramp(u, f.a, 0.45, ease.back) * (1 - ramp(u, f.until, 0.3)), b = f.on, [, , turn] = ARROWS[f.way], x = b.x.at(u), y = b.y.at(u), beat = 0.07 * Math.sin(u * 5);
        const reach = (f.way === 'up' || f.way === 'down' ? rest(b, b.turn.at(u)) : rest(b, b.turn.at(u) + TAU / 4)) + S * 0.5 + beat, dx = -Math.cos(turn) * reach, dy = -Math.sin(turn) * reach;
        f.mesh.visible = k > 0.01;
        place(f.mesh, x + dx, Math.max(0.6, y + dy), 0.6, turn);
        f.mesh.scale.setScalar(Math.max(0.01, k));
        // its words stand beside an upright arrow; on an upright phone there is only room behind its end
        const level_ = f.way === 'left' || f.way === 'right', behind = upright && !level_, up = level_ ? S * 0.5 : behind ? (f.way === 'up' ? -1 : 1) * S * 0.72 : 0;
        const at = eye.inside(x + dx + (level_ || behind ? 0 : S * 0.34 + f.label.w * 0.62), Math.max(0.6, y + dy) + up, 0.74, f.label, cam);
        f.label.set({ x: at.x, y: at.y, z: 0.74, k: at.k * k, lit: 0.6 });
      }
      const q = u - splash.t;
      puffs.forEach((p, i) => {
        p.visible = q >= 0 && q < 0.9;
        if (!p.visible) return;
        const way = (i / 7 - 0.5) * 2, up = pool ? 2.6 + 1.6 * hash(i) : 0.9, out = pool ? 1.7 : 2.2, fly = pool ? up * q - 4.6 * q * q : up * q * Math.exp(-q * 3);
        place(p, splash.x + way * (0.55 + out * (0.7 + 0.5 * hash(i + 0.6)) * (1 - Math.exp(-q * 3))), splash.y + fly + (pool ? 0 : 0.3 * hash(i + 0.2)), 0.5, pool ? 0 : way * q);
        p.scale.setScalar(Math.max(0.01, splash.much * (0.45 + 0.9 * hash(i + 0.8)) * (pool ? 1 : 0.6 + q) * (1 - ramp(q, 0.45, 0.45)) + 0.2 * pulse(q, 0, 0.2)));
      });
      return cam;
    },
  };
};
