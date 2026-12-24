import * as THREE from 'three';
import type { Cue, MakeRig, PaperSprite } from '../api';
import { type Ease, TAU, clamp, ease, hash, mix, pulse, ramp } from '../math';
import { backdrop } from './backdrop';
import { Ball, ballOf } from './ball';
import { Cord, Path, roundish } from './cord';
import { Strip, glow, place, sheet } from './cut';
import { Eye } from './eye';
import { Track, heavy } from './track';

/** Seen through the round window every shape of the Moon gets its time. */
const evenly: Ease = (p) => p ** 1.25;
/** How much is missing after a lap that is `nearly` done. In truth it is a quarter of a day; nobody would see that. */
const MISSING = 0.3;
const TURN: Record<string, number> = { quarter: TAU / 4, half: TAU / 2, full: TAU };
type Vec = [x: number, y: number, z: number];

/** One of the three: a ball of paper, or whatever else goes round there. */
interface Body { r: number; ball: Ball | null; art: PaperSprite | null }

/** The Sun, the Earth and the Moon as paper balls. The path lies flat; one looks at it from slightly above. */
export const orbit: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [], verbs = moves.map((m) => m.verb);
  // `out` leads from the middle to the planet at the beginning, `side` is where the path comes towards us
  // Who travels round the Sun is seen from further above and from further away, so that one sees all of the way.
  const trip = moves.some((m) => m.verb === 'circle' && m.args[0] === 'planet'), short = trip && moves.some((m) => m.args[1] === 'nearly'), below = upright && !trip;
  const O: Vec = trip ? [0, upright ? 4.1 : 3.2, 0] : upright ? [0, 4.3, 0] : [-0.9, 3.15, 0], A = trip ? (upright ? 2.05 : 4) : upright ? 2.45 : 4.1, near = trip ? 0.1 : upright ? 1.3 : 1.55;
  // One looks from the north, where everything turns against the clock: whoever has passed the side of the Sun comes towards us first.
  const out = below ? [0, -1] as const : [1, 0] as const, side = trip ? [0, upright ? 1.05 : 0.46] as const : upright ? [0.5, 0] as const : [0, 0.3] as const, behind = below ? 1 : -1;
  const R = trip ? { middle: upright ? 0.72 : 0.84, planet: upright ? 0.46 : 0.56, moon: upright ? 0.19 : 0.22 } : { middle: upright ? 0.86 : 1.12, planet: upright ? 0.74 : 0.92, moon: upright ? 0.27 : 0.34 }, D = trip ? (upright ? 0.8 : 1) : upright ? 1.22 : 1.72;
  group.add(backdrop(ctx.kind, 0, upright ? 3.95 : 3.1, upright ? 6.6 : 13, upright ? 8.8 : 7.3, -2.4, { middle: '#3d4f9e', edge: '#130f38', ray: 'rgba(255,255,255,.035)', dot: 'rgba(255,250,220,.75)' }));

  const make = (part: 'middle' | 'planet' | 'moon'): Body | null => {
    const id = opts[part];
    if (!id) return null;
    const label = ballOf(id) ?? ballOf(ctx.paper(id).id) ?? (part === 'middle' && !/house|person/i.test(id) ? 'sun' : null), ball = label ? new Ball(label, R[part]) : null, art = ball ? null : ctx.paper(id);
    group.add(ball ? ball.group : art!.group);
    return { r: R[part], ball, art };
  };
  const middle = make('middle')!, planet = make('planet')!, moon = make('moon');
  const names = (['middle', 'planet', 'moon'] as const).filter((p) => opts[p]).map((part) => {
    const label = ctx.label(opts[part]!);
    group.add(label.group);
    return { part, label };
  });

  // ---------------------------------------------------------------- what the moves do
  /** The round window stays open while the Moon goes round, so that one sees its shape come and go: then it makes room for the others. */
  const watched = (i: number) => (moves[i]?.args[0] === 'moon' ? moves.findIndex((m, j) => j > i && m.verb === 'circle' && m.args[0] === 'moon') : -1);
  const watching = moves.some((m, i) => m.verb === 'look' && watched(i) > 0);
  /** A lap that is not quite finished begins at the top, where nothing hides the start. */
  const START = short ? TAU / 4 + 0.2 : below ? 0.25 : -0.3, MOON = below ? (watching ? 3.3 : 1.3) : 2.75, a = new Track(START), b = new Track(MOON), spin = new Track(0.1), tilt = new Track(0), light = new Track(0), lined = new Track(0), drawn = new Track(0), look = new Track(0), lit = { middle: new Track(0), planet: new Track(0), moon: new Track(0) };
  let seen: 'middle' | 'moon' = 'moon', eclipse: 'sun' | 'moon' = 'sun';
  // a line in which the Moon is looked at afterwards is an eclipse of the Moon: then the planet stands between
  if (moves.find((m) => m.verb === 'look')?.args[0] === 'moon') eclipse = 'moon';
  seen = moves.find((m) => m.verb === 'look')?.args[0] === 'middle' ? 'middle' : 'moon';
  if (!verbs.includes('shine')) light.to(-1, -0.9, 1);
  const at = (angle: number, from: Vec, long: number, deep: number, to: Vec, open = 1): Vec => {
    const c = Math.cos(angle) * long, s = Math.sin(angle) * long;
    to[0] = from[0] + out[0] * c + side[0] * s * open;
    to[1] = from[1] + out[1] * c + side[1] * s;
    to[2] = from[2] + (s / long) * deep * behind;
    return to;
  };
  /** On a phone the little path is seen from further above, so that the Moon does not hide the planet. */
  const wideOpen = below ? 2 : 1;
  const P: Vec = [0, 0, 0], M: Vec = [0, 0, 0], L: Vec = [0, 0, 0], W: Vec = watching ? (upright ? [0.95, 6.15, 2.2] : [-3.5, 3.75, 2.2]) : upright ? [0.55, 5.35, 2.2] : [-3.05, 3.55, 2.2], glass = watching ? (upright ? 1.4 : 1.75) : upright ? 1.75 : 1.95;
  const eye = new Eye(ctx, { x: 0, y: upright ? 3.95 : trip ? 3.15 : 3.05, w: upright ? 5.5 : 11.4, h: upright ? 7.3 : trip ? 6.2 : 5.9 });
  /** Next time the angle is a whole turn plus `rest`. */
  const ahead = (now: number, rest: number) => rest + TAU * Math.ceil((now - rest + 0.35) / TAU);
  /**
   * When a lap is over. A whole month goes on while somebody talks about it: whoever says that we see more of the bright
   * half and then less should say it while the moon grows and shrinks, not when it is dark again.
   */
  const lapEnds = (i: number) => {
    const m = moves[i]!, next = moves[i + 1]?.a ?? Infinity, month = (m.args[1] ?? 'full') === 'full';
    return m.args[0] === 'moon' && (month || again(i)) ? Math.max(m.b, Math.min(m.a + (month ? 10 : 5), next, ctx.length - 0.8)) : Math.min(m.b + 0.4, next);
  };
  /** Once one has looked at the Moon from the ground, the window comes back whenever the Moon travels on. */
  const again = (i: number) => moves[i]!.verb === 'circle' && moves[i]!.args[0] === 'moon' && moves.slice(0, i).some((m) => m.verb === 'look' && m.args[0] === 'moon') && !moves.slice(i).some((m) => m.verb === 'line');
  /** When the window that is open during this lap is shut: it does not blink between two laps in a row. */
  const shuts = (i: number): number => {
    const end = lapEnds(i) + 1, next = moves.findIndex((m, j) => j > i && m.a < end + 0.6 && again(j));
    return next > 0 ? shuts(next) : end;
  };
  /** When the round window is shut again. */
  let open = 0;
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.95, who = m.args[0];
    let view = { x: 0, y: upright ? 3.95 : 3.05, w: upright ? 5 : 9.6, h: upright ? 6.4 : 4.8 };
    const noise = (n: Cue['noise'], t = m.a, gain = 1) => n && cues.push({ t, noise: n, gain });
    const shine = (p: 'middle' | 'planet' | 'moon') => lit[p].to(m.a, m.a + 0.25, 1).to(m.b + 0.3, m.b + 1, 0);
    const close = () => (at(a.end, O, A, near, P), { x: P[0], y: upright ? Math.max(P[1], 3) : P[1], w: trip ? 3.2 : 4.4, h: trip ? 2.8 : 3.8 });
    if (m.verb === 'shine') light.to(m.a, end, 1), shine('middle'), noise('lamp'), noise('sparkle', m.a + 0.2, 0.7);
    if (m.verb === 'spin') spin.to(m.a, m.b + 0.35, spin.end + 1, ease.both), shine('planet'), noise('whoosh', m.a, 0.7), (view = close());
    if (m.verb === 'tilt') tilt.to(m.a, end, tilt.end > 0.1 ? 0 : 0.41, heavy), shine('planet'), noise('boing', m.a, 0.6), (view = close());
    if (m.verb === 'circle') {
      const much = short && m.args[1] === 'nearly' ? TAU - MISSING : TURN[m.args[1] ?? 'full'] ?? TAU;
      // a lap is over before the next one begins, so that one sees where it ended
      const over = lapEnds(i);
      if (again(i) && open <= m.a) {
        open = shuts(i);
        look.to(m.a - 0.1, m.a + 0.4, 1, ease.back).to(open, open + 0.5, 0);
      }
      if (who === 'moon') b.to(m.a, over, b.end + much, open > m.a ? evenly : ease.both), shine('moon'), (view = open > m.a ? { x: 0, y: upright ? 3.95 : 3.05, w: upright ? 5.5 : 11.4, h: upright ? 7.3 : 5.9 } : { ...close(), w: 5.2, h: 4.4 });
      else a.to(m.a, over, a.end + much, ease.both), shine('planet'), (spin.to(m.a, over, spin.end + much / TAU * 2, ease.both));
      lined.to(m.a, m.a + 0.3, 0);
      noise('whoosh', m.a, 0.7);
    }
    if (m.verb === 'catchup') {
      // the piece that was missing in all the laps since the planet stood at the start
      const rest = TAU - ((((a.end - START) % TAU) + TAU) % TAU || TAU);
      a.to(m.a, end, a.end + rest, heavy);
      shine('planet');
      noise('slide-up'), noise('ding', end);
      at(START, O, A, near, P);
      view = { x: 0, y: P[1] - (upright ? 1.4 : 1.2), w: upright ? 5 : 8.6, h: 4.6 };
    }
    if (m.verb === 'line') {
      a.to(m.a, end, ahead(a.end, 0), heavy);
      b.to(m.a, end, ahead(b.end, eclipse === 'sun' ? Math.PI : 0), heavy);
      lined.to(m.a + long * 0.7, m.b + 0.2, 1);
      noise('slide-up');
      noise('ding', end);
      view = { x: (O[0] + out[0] * A * 1.0) / (upright ? 1 : 1.4), y: upright ? 3.2 : 3.1, w: upright ? 4.6 : 7.6, h: 5 };
    }
    if (m.verb === 'look') {
      if (who === 'middle' || who === 'moon') shine(who);
      const lap = watched(i);
      open = Math.min(lap > 0 ? shuts(lap) : m.b + 1.4, moves.slice(i + 1).find((x) => x.verb === 'look')?.a ?? Infinity);
      look.to(m.a, m.a + long * 0.5, 1, ease.back).to(open, open + 0.5, 0);
      noise('pop');
      view = { x: W[0], y: W[1], w: 4.6, h: 4.5 };
    }
    if (m.verb === 'pull') drawn.to(m.a, m.a + long * 0.4, 1).to(m.b + 0.8, m.b + 1.5, 0), noise('stretch'), noise('hum', m.a + 0.2, 0.6), (view = moon ? { ...close(), w: 5.4, h: 4.4 } : view);
    if (m.verb === 'circle' && who === 'moon' && open > m.a) {
      // the round window stays whole, also when somebody who speaks takes a part of the picture
      eye.go(m.a - 0.5, m.a + 0.8, upright ? view : { ...view, x: -1.15, w: 12.2 }).go(open, open + 1.1, eye.whole);
      return;
    }
    // a journey round the middle and the round window need the whole picture
    eye.follow(m, view, moves[i + 1], (m.verb === 'circle' && who !== 'moon') || m.verb === 'look' ? 0.08 : 0.38, m.verb === 'look' ? 0.3 : 0.94);
  });
  const looks = moves.filter((m) => m.verb === 'look');

  // ---------------------------------------------------------------- light, paths, shadow
  const halo = place(glow('#ffc24a', R.middle * 5.4), O[0], O[1], -0.35), rays = place(sheet(Array.from({ length: 16 }, (_, i) => `<path d="M100 ${i % 2 ? 6 : 18}L92 46H108Z" fill="${i % 2 ? '#ffb52e' : '#ffe07a'}" transform="rotate(${i * 22.5} 100 100)"/>`).join(''), 200, 200, R.middle * 3.7, { rim: 3, pixels: 500 }), O[0], O[1], -0.12);
  group.add(halo, rays);
  const dots = (n: number, size: number, colour: number) => {
    const mesh = new THREE.InstancedMesh(new THREE.CircleGeometry(size, 10), new THREE.MeshBasicMaterial({ color: colour }), n);
    mesh.frustumCulled = false;
    return mesh;
  };
  const way = dots(64, 0.035, 0xfff0c0), little = moon ? dots(26, 0.024, 0xcdd6f2) : null, matrix = new THREE.Matrix4();
  for (let i = 0; i < 64; i++) {
    at((i / 64) * TAU, O, A, near, P);
    way.setMatrixAt(i, matrix.makeTranslation(P[0], P[1], P[2] - 0.12));
  }
  if (trip) way.position.z = -0.25;
  group.add(way);
  if (little) {
    const zero: Vec = [0, 0, 0];
    for (let i = 0; i < 26; i++) {
      at((i / 26) * TAU, zero, D, 0.5, M, wideOpen);
      little.setMatrixAt(i, matrix.makeTranslation(M[0], M[1], M[2] - 0.08));
    }
    group.add(little);
  }
  // the way the planet has come since it set out, the post at the start, and in red what is missing up to it
  const trail = trip ? new Strip(72, roundish('#c47a10', '#ffc93c', '#fff0a8'), { rim: 0.03 }) : null, missing = short ? new Strip(24, roundish('#8e1210', '#f0382c', '#ff9a80'), { rim: 0.045 }) : null;
  const post = missing ? sheet('<path d="M30 146V10" stroke="#fff6e8" stroke-width="10" stroke-linecap="round"/><path d="M34 12H118L98 38L118 64H34Z" fill="#ef4136"/><path d="M34 12H62V38H34ZM62 38H90V64H62ZM90 12H118L108 25L98 38H90Z" fill="#fff6e8"/>', 130, 150, 0.8, { rim: 4 }) : null;
  // nobody would see a quarter of a day on this path, and nobody should believe the red piece
  const honest = missing ? ctx.label('gap drawn far too big') : null;
  if (honest) group.add(honest.group);
  for (const strip of [trail, missing]) if (strip) group.add(strip.group);
  if (post) group.add(post);
  /** A band along the path from one angle to another. */
  const band = (strip: Strip, from: number, to: number, wide: number) => {
    strip.group.visible = to - from > 0.02;
    if (!strip.group.visible) return;
    strip.lay((k, o) => {
      const q = mix(from, to, k), h = wide / 2;
      at(q - 0.01, O, A, near, L);
      const [x0, y0] = L;
      at(q + 0.01, O, A, near, L);
      const dx = L[0] - x0, dy = L[1] - y0, d = Math.hypot(dx, dy) || 1, x = (x0 + L[0]) / 2, y = (y0 + L[1]) / 2;
      [o[0], o[1], o[2], o[3]] = [x - (dy / d) * h, y + (dx / d) * h, x + (dy / d) * h, y - (dx / d) * h];
    });
  };
  const axis = sheet('<rect x="8" y="2" width="12" height="296" rx="6" fill="#e0453b"/><circle cx="14" cy="14" r="12" fill="#ffd257"/>', 28, 300, 0.26, { rim: 3, pixels: 400 }), showAxis = verbs.includes('tilt') || verbs.includes('spin');
  axis.scale.setScalar((R.planet * 2.9) / (0.26 * (300 / 28)));
  if (showAxis) group.add(axis);
  const flag = verbs.includes('spin') || verbs.includes('look') ? sheet('<path d="M46 96V8" stroke="#3a2a4a" stroke-width="8" stroke-linecap="round"/><path d="M48 8L94 26L48 46Z" fill="#ff4d3d"/>', 100, 100, 0.62, { rim: 4 }) : null;
  if (flag) group.add(flag);
  const shade = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x07051c, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide })), cone = new Float32Array(12);
  shade.geometry.setAttribute('position', new THREE.BufferAttribute(cone, 3).setUsage(THREE.DynamicDrawUsage));
  shade.geometry.setIndex([0, 1, 2, 2, 1, 3]);
  shade.frustumCulled = false;
  group.add(shade);
  const ties = [0, 1].map(() => new Cord(new Path([[0, 0], [1, 0]]), 0.12, roundish('#ffb52e', '#ffe07a', '#ffffff'), 60, 0));
  ties.forEach((t) => group.add(t.group));
  const tide = verbs.includes('pull') && planet.ball ? sheet('<circle cx="100" cy="100" r="96" fill="#7cc8ff"/><circle cx="100" cy="100" r="86" fill="#49a5f0"/>', 200, 200, R.planet * 2.3, { rim: 3 }) : null;
  if (tide) group.add(tide);

  // ---------------------------------------------------------------- the round window: what one sees from the ground
  const pane = new THREE.Group(), day = seen === 'middle', hills = day ? ['#5fae4c', '#3f8a3c'] : ['#28356b', '#1a2350'];
  const stars = Array.from({ length: 24 }, (_, i) => `<circle cx="${100 + Math.cos(i * 2.4) * (30 + 50 * hash(i))}" cy="${84 + Math.sin(i * 2.4) * (24 + 40 * hash(i + 0.5))}" r="${1 + hash(i + 0.2) * 1.6}" fill="#fff6d0"/>`).join('');
  const sky = (sunny: boolean) => sheet(`<circle cx="100" cy="100" r="98" fill="#b8791a"/><circle cx="98" cy="98" r="93" fill="#ffd257"/><circle cx="100" cy="100" r="86" fill="${sunny ? '#7cc9f2' : '#1b2258'}"/><circle cx="100" cy="92" r="70" fill="${sunny ? '#9ad8f7' : '#26307a'}"/>${sunny ? '' : stars}<path d="M27 146Q60 128 104 146T173 146A86 86 0 0 1 27 146Z" fill="${hills[0]}"/><path d="M47 168Q80 152 112 166T153 168A86 86 0 0 1 47 168Z" fill="${hills[1]}"/>`, 200, 200, glass * 2, { rim: 5, pixels: 620 });
  const night = sky(false), noon = day ? sky(true) : null, face = new Ball(day || !moon ? 'sun' : 'moon', glass * 0.46), cover = day && moon ? new Ball('moon', glass * 0.47, false) : null, corona = glow('#fff0c0', glass * 2.2);
  /** The white wreath of the Sun, which one sees only when the Moon covers all of it. */
  const crown = place(sheet(Array.from({ length: 22 }, (_, i) => `<path d="M100 ${i % 2 ? 14 : 2}L95 40H105Z" fill="#fff3cf" transform="rotate(${(i * 360) / 22} 100 100)"/>`).join(''), 200, 200, glass * 1.45, { rim: 0, pixels: 420 }), 0, glass * 0.18, 0.06);
  crown.visible = false;
  night.castShadow = false;
  pane.add(night, crown, corona, place(face.group, 0, glass * 0.18, 0.08));
  if (noon) pane.add(place(noon, 0, 0, 0.02));
  if (cover) pane.add(cover.group);
  if (looks.length) group.add(pane);
  /** Whose view it is stands on the hills at the bottom of the window. */
  const whose = looks.length && planet.ball && ballOf(opts.planet!) === 'earth' ? ctx.label('seen from Earth') : null;
  if (whose) group.add(whose.group);
  // the Moon on its way and the window have to stay in sight while somebody talks
  const matter = moon ? [{ group: new THREE.Group(), w: R.moon * 2, h: R.moon * 2 }] : [];
  if (looks.length) matter.push({ group: new THREE.Group(), w: glass * 1.6, h: glass * 1.6 });
  matter.forEach((m) => group.add(m.group));
  const top = { at: [W[0], W[1] + glass, W[2]] as Vec, much: 0 };

  const pose = (body: Body, to: Vec, u: number, k: number, stretch = 0) => {
    if (body.ball) {
      body.ball.group.position.set(to[0], to[1], to[2]);
      body.ball.group.scale.set(k * (1 + stretch), k * (1 - stretch * 0.6), 1);
    } else {
      const s = ((body.r * 2.1) / Math.max(body.art!.w, body.art!.h)) * k;
      body.art!.set({ x: to[0], y: to[1] - (body.art!.h * s) / 2, z: to[2], k: s, rz: 0.06 * Math.sin(u * 1.3) }, u);
    }
  };
  const towards = (angle: number, back: 1 | -1): Vec => {
    // the light comes from the middle; seen from above, not squeezed like the drawn path
    const c = Math.cos(angle) * back, s = Math.sin(angle) * back;
    L[0] = out[0] * c + side[0] * s;
    L[1] = out[1] * c + side[1] * s;
    L[2] = s * (trip ? 0.12 : 0.92) * behind; // the map shows the day on the side of the Sun
    return L;
  };

  return {
    group, cues, matter, top,
    draw(u) {
      const cam = eye.at(u), angle = a.at(u) + 0.02 * Math.sin(u * 0.7), round = b.at(u) + (1 - lined.at(u)) * 0.05 * Math.sin(u * 0.9), day_ = light.at(u), row = lined.at(u), draw_ = drawn.at(u), arrive = (i: number) => ramp(u, 0.1 + i * 0.2, 0.7, ease.back);
      at(angle, O, A, near, P);
      at(round, P, D, 0.5, M, wideOpen);
      pose(middle, O, u, arrive(0) * (1 + 0.015 * Math.sin(u * 2.2) + 0.08 * pulse(u, moves.find((m) => m.verb === 'shine')?.a ?? -9, 0.8)));
      middle.ball?.set({ spin: u * 0.03, night: 0 });
      halo.material.opacity = (0.16 + 0.5 * day_) * arrive(0) * (0.95 + 0.05 * Math.sin(u * 3));
      halo.scale.setScalar(0.6 + 0.55 * day_);
      rays.visible = !!middle.ball && day_ * arrive(0) > 0.02;
      rays.scale.setScalar(Math.max(0.01, (0.72 + 0.28 * day_) * arrive(0)));
      rays.rotation.z = u * 0.12;

      const spinning = spin.at(u), lean = tilt.at(u), pulling = moon ? 0.05 * draw_ * (1 + 0.3 * Math.sin(u * 5)) : 0;
      pose(planet, P, u, arrive(1), upright ? -pulling : pulling);
      const shadowed = eclipse === 'sun' && moon ? row : 0;
      planet.ball?.set({ light: towards(angle, -1), spin: spinning + u * 0.006, tilt: lean, night: day_, shadow: [-out[0] * 0.72, -out[1] * 0.72, 0.27, shadowed] });
      if (moon) {
        pose(moon, M, u, arrive(2));
        moon.ball?.set({ light: towards(angle, -1), night: day_, red: eclipse === 'moon' ? 0.85 * row : 0, shadow: [0, 0, 1.6, eclipse === 'moon' ? row * 0.55 : 0] });
        matter[0]!.group.position.set(M[0], M[1] - R.moon, M[2]);
        little!.position.set(P[0], P[1], P[2]);
        little!.visible = arrive(2) > 0.5;
      }
      way.visible = arrive(1) > 0.4;
      // where the planet passed the start for the last time, and how far it is to the next time
      const passed = START + TAU * Math.max(0, Math.ceil((angle - START - 0.03) / TAU) - 1), left = passed + TAU - angle;
      if (trail) {
        band(trail, passed, angle, 0.13);
        trail.group.position.z = -0.24;
      }
      if (missing && post) {
        const gap = left < TAU / 3 && left > 0.04;
        band(missing, angle, gap ? angle + left : angle, 0.24);
        missing.group.position.z = -0.22;
        at(START, O, A, near, L);
        place(post, L[0] + 0.26, L[1] + 0.52, -0.2, 0.03 * Math.sin(u * 2)).scale.setScalar(Math.max(0.01, ramp(u, 0.7, 0.5, ease.back)));
        honest!.set({ x: L[0] + (upright ? 0 : 1.75), y: L[1] + (upright ? 1.5 : 0.55), z: 0.3, k: 0.72 * (gap ? clamp((left - 0.04) * 4) : 0) });
      }
      if (showAxis) {
        const k = ramp(u, 0.9, 0.5, ease.back);
        place(axis, P[0], P[1], P[2] - 0.05, -lean);
        axis.visible = k > 0.01;
        axis.scale.y = ((R.planet * 2.9) / (0.26 * (300 / 28))) * k;
      }
      if (flag) {
        // somebody stands on the planet and is carried round from day into night
        const lon = (spinning + u * 0.006) * TAU + 0.5, x = Math.sin(lon) * R.planet * 0.86, front = Math.cos(lon), up = 0.3 * R.planet, c = Math.cos(lean), s = Math.sin(lean);
        flag.visible = front > -0.12 && arrive(1) > 0.8;
        place(flag, P[0] + x * c + up * s, P[1] - x * s + up * c + 0.2, P[2] + 0.12, -lean + Math.sin(lon) * -0.5);
      }
      // the shadow behind whoever stands in the light
      shade.visible = row > 0.02 && !!moon;
      if (shade.visible) {
        const [f, g, rf, rg] = eclipse === 'sun' ? [M, P, R.moon * 0.95, R.moon * 0.62] : [P, M, R.planet * 0.97, R.planet * 0.7], nx = -out[1], ny = out[0], far = eclipse === 'sun' ? 0.7 : 1.35, gx = f[0] + (g[0] - f[0]) * mix(0, far, row), gy = f[1] + (g[1] - f[1]) * mix(0, far, row), z = Math.min(f[2], g[2]) - 0.04;
        cone.set([f[0] + nx * rf, f[1] + ny * rf, z, f[0] - nx * rf, f[1] - ny * rf, z, gx + nx * rg, gy + ny * rg, z, gx - nx * rg, gy - ny * rg, z]);
        shade.geometry.attributes.position!.needsUpdate = true;
      }
      ties.forEach((t, i) => {
        const from = i ? O : moon ? M : O, r1 = i || !moon ? R.middle : R.moon, wide = draw_ * (i && moon ? 0.6 : 1), dx = P[0] - from[0], dy = P[1] - from[1], long = Math.hypot(dx, dy), ux = dx / long, uy = dy / long, begin = r1 + 0.06, finish = long - R.planet - 0.06;
        t.group.visible = wide > 0.02 && finish > begin && (i === 0 || !!moon);
        if (!t.group.visible) return;
        t.strip.lay((k, o) => {
          const d = mix(begin, finish, k), y = 0.09 * Math.sin((k - 0.5) * (finish - begin) * 11) * Math.cos(u * 6) * Math.min(1, 6 * Math.min(k, 1 - k)), h = 0.085 * wide;
          const px = from[0] + ux * d - uy * y, py = from[1] + uy * d + ux * y;
          [o[0], o[1], o[2], o[3]] = [px - uy * h, py + ux * h, px + uy * h, py - ux * h];
        });
        t.group.position.z = Math.max(P[2], from[2]) + 0.05;
      });
      if (tide) {
        const turn = moon ? Math.atan2(M[1] - P[1], M[0] - P[0]) : Math.atan2(O[1] - P[1], O[0] - P[0]);
        tide.visible = draw_ > 0.01;
        place(tide, P[0], P[1], P[2] - 0.03, turn);
        tide.scale.set((0.92 + 0.32 * draw_), 0.92 + 0.05 * draw_, 1);
      }

      const open = look.at(u);
      pane.visible = looks.length > 0 && open > 0.01;
      top.much = looks.length ? clamp(open) : 0;
      if (looks.length) {
        matter.at(-1)!.group.visible = pane.visible;
        matter.at(-1)!.group.position.set(W[0], W[1] - glass * 0.8, W[2]);
      }
      whose?.set({ x: W[0], y: W[1] - glass * 0.72, z: W[2] + 0.2, k: ((glass * 1.25) / whose.w) * Math.max(0.01, open), alpha: clamp(open) });
      if (pane.visible) {
        pane.position.set(...W);
        pane.scale.setScalar(Math.max(0.01, open));
        pane.rotation.z = 0.25 * (1 - open) + 0.012 * Math.sin(u);
        // how far the Moon has gone since it stood in front of the Sun
        const phase = round - (angle + Math.PI);
        const slid = day && cover ? row * ramp(u, (looks[0]?.a ?? 0) + 0.5, 1.6, ease.soft) : 0, covered = clamp((slid - 0.8) * 6);
        face.set({ light: [Math.sin(phase), 0, -Math.cos(phase)], night: day ? 0 : 1, spin: day ? u * 0.03 : 0.2, red: eclipse === 'moon' ? 0.85 * row : 0, shadow: [0, 0, 1.7, eclipse === 'moon' ? 0.45 * row : 0] });
        corona.visible = day;
        place(corona, 0, glass * 0.18, 0.05);
        corona.material.opacity = 0.7 + 0.3 * covered;
        crown.visible = covered > 0.01;
        crown.scale.setScalar(Math.max(0.01, 0.7 + 0.3 * covered));
        crown.rotation.z = u * 0.05;
        if (noon) noon.visible = covered < 0.5;
        if (cover) {
          const away = (1 - slid) * 1.42;
          cover.group.visible = row > 0.02 && slid > 0.02;
          place(cover.group, away * glass, glass * 0.18, 0.12);
          cover.set({ light: [0, 0, -1], night: 1, clip: [-away / 0.47, -0.18 / 0.47, 0.86 / 0.47] });
        }
      }

      names.forEach(({ part, label }, i) => {
        const to = part === 'middle' ? O : part === 'planet' ? P : M, r = R[part] * (part === 'middle' ? 1.35 : 1);
        let x = to[0], y = to[1] - r - 0.3;
        if (part === 'moon') {
          if (below) {
            // beside the Moon while it is in the middle, below it on the right and above it on the left, where the name of the planet hangs
            const off = ramp(Math.abs(M[0] - P[0]), 0.5, 0.5, ease.soft), above = clamp((P[0] - M[0]) * 2);
            x += (1 - off) * (r + label.w * 0.5 + 0.15);
            y = to[1] + off * mix(-1, 1, above) * (r + 0.32);
          } else y = mix(P[1] + R.planet + 0.72, y, ramp(Math.abs(M[0] - P[0]), R.planet + 0.15, 0.4, ease.soft)); // above the planet when it passes in front of it
        } else if (below && part === 'middle') [x, y] = [to[0] - 1.5, to[1] + 1.15];
        else if (below) {
          // the name of the planet slips below it where the Sun is in the way
          const free = ramp(Math.hypot(P[0] - r - label.w * 0.5 - O[0], P[1] - 0.45 - O[1]), R.middle * 1.35 + 0.5, 0.5, ease.soft);
          [x, y] = [to[0] - free * (r + label.w * 0.5 - 0.1), mix(to[1] - r - 0.3, to[1] - 0.45, free)];
        }
        if (trip && part === 'planet') {
          // at the top it hangs beside the planet: below is the Sun, to the right the flag
          const top = ramp(P[1] - O[1], 0.5, 0.8, ease.soft) * ramp(P[0], upright ? -1.2 : -3, 0.5, ease.soft);
          [x, y] = [to[0] - top * (r + label.w * 0.62 + 0.05), mix(to[1] - r - 0.3, to[1] + (moon ? 0.5 : 0.12), top)];
        }
        if (trip && part === 'moon') {
          const aside = clamp((M[0] - P[0]) * 3, -1, 1);
          [x, y] = [to[0] + aside * (r + label.w * 0.75), to[1] + (1 - Math.abs(aside)) * (R.planet + 0.55)];
        }
        const tag = eye.inside(x, y, to[2] + 0.4, label, cam), off = Math.hypot(tag.x - x, tag.y - y);
        // a name goes away when its thing is out of the picture, and the Sun's when the planet passes in front of it
        // on the upright map of a journey the Moon is tiny and its name would lie on the Sun
        const room = trip && upright && part === 'moon' ? 0 : 1;
        const seen = room * clamp((part === 'moon' ? 0.55 : 1.2) * 4 - off * 4) * (part === 'middle' ? clamp((Math.hypot(P[0] - x, P[1] - y) - R.planet - 0.25) * 4) : 1);
        label.set({ x: tag.x, y: tag.y, z: to[2] + 0.4, k: tag.k * arrive(i) * (seen < 0.35 ? 0 : seen) * (1 - clamp(open)), lit: lit[part].at(u) });
      });
      return cam;
    },
  };
};
