import * as THREE from 'three';
import type { Cue, Label, MakeRig, PaperSprite } from '../api';
import { paintedLater } from '../canvas';
import { clamp, ease, hash, pulse, ramp } from '../math';
import { sheetOf } from '../paper';
import { backdrop } from './backdrop';
import { Cord, Path, roundish } from './cord';
import { type Sheet, glow, place, sheet, sheetOfPicture } from './cut';
import { Eye } from './eye';
import { Track, heavy, springy, tremble } from './track';

/** Tiles of a jigsaw: a has a knob on its right side, b the hole for it on the left. The body is 180 of 280 units wide. */
const BODY = { top: 'M66 10H214A16 16 0 0 1 230 26', low: 'V174A16 16 0 0 1 214 190H66A16 16 0 0 1 50 174' };
const SHAPES = {
  knob: `${BODY.top}V80A26 26 0 1 1 230 120${BODY.low}V26A16 16 0 0 1 66 10Z`,
  hole: `${BODY.top}${BODY.low}V120A26 26 0 1 0 50 80V26A16 16 0 0 1 66 10Z`,
  wrong: `${BODY.top}${BODY.low}V136L84 118V82L50 64V26A16 16 0 0 1 66 10Z`,
  whole: `${BODY.top}${BODY.low}V26A16 16 0 0 1 66 10Z`,
};
const TILES = {
  a: ['#177b80', '#35b8b2'], b: ['#b8501a', '#f58a3a'], c: ['#6a3b9e', '#a36ad6'], rival: ['#b98200', '#ffcf3d'],
} as const;

type Name = 'a' | 'b' | 'c';
interface Piece { name: Name; holder: THREE.Group; tile: THREE.Group; whole: Sheet; halves: [Sheet, Sheet]; art: PaperSprite; label: Label; flip: Track; split: Track; there: Track }

/** Two or three pieces that fit together, or don't. */
export const lock: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  // somebody else takes the seat: c is built like a, comes to b first, and a stands outside
  const rival = !!opts.c && moves.some((m) => m.verb === 'take'), three = rival || (!!opts.c && moves.some((m) => m.verb === 'hold'));
  const S = rival ? (upright ? 1.85 : 2.3) : three ? (upright ? 2.15 : 2.65) : upright ? 2.85 : 3.1, middle = upright ? 3.85 : 2.75, TOUCH = S / 2, NEAR = S * 0.72, FAR = upright ? S * 0.86 : S * 1.08;
  const verbs = moves.map((m) => m.verb), fits = verbs.some((v) => v === 'fit' || v === 'become'), misses = verbs.indexOf('miss');
  // whoever has to turn round before it fits stands the wrong way at first
  const firstFit = verbs.findIndex((v) => v === 'fit' || v === 'become'), turns = moves.slice(0, firstFit < 0 ? undefined : firstFit).filter((m) => m.verb === 'flip').map((m) => m.args[0]);
  const shapeOf = (n: Name) => (n === 'a' || (n === 'c' && rival) ? SHAPES.knob : n === 'c' ? SHAPES.whole : misses >= 0 && !fits && !rival ? SHAPES.wrong : SHAPES.hole);

  const piece = (name: Name, id: string): Piece => {
    const [dark, light] = TILES[name === 'c' && rival ? 'rival' : name], shape = shapeOf(name), art = ctx.paper(id), label = ctx.label(id);
    const svg = `<path d="${shape}" fill="${dark}"/><path d="${shape}" fill="${light}" transform="translate(6 4.5) scale(.957)"/><rect x="72" y="32" width="136" height="136" rx="18" fill="#fff4de"/>`;
    const whole = sheet(svg, 280, 200, (S * 280) / 180, { pixels: 520, rim: 4 }), tile = new THREE.Group(), holder = new THREE.Group();
    // the same tile with its picture on it, as one sheet that can break
    const base = whole.material.map!.image as HTMLCanvasElement, front = sheetOf(art)!.cut.front;
    const both = paintedLater(base.width, base.height, (g) => {
      const k = (base.height * 0.6) / Math.max(front.width, front.height);
      g.drawImage(base, 0, 0);
      g.save();
      g.translate(base.width / 2, base.height / 2);
      if (upright) g.rotate(Math.PI / 2);
      g.drawImage(front, (-front.width * k) / 2, (-front.height * k) / 2, front.width * k, front.height * k);
      g.restore();
    });
    const halves = [sheetOfPicture(both, (S * 280) / 180), sheetOfPicture(both, (S * 280) / 180)] as [Sheet, Sheet];
    halves[0].material.surface.half.value = -1;
    halves[1].material.surface.half.value = 1;
    tile.add(whole, ...halves);
    if (upright) tile.rotation.z = -Math.PI / 2;
    holder.add(tile, art.group);
    group.add(holder, label.group);
    const flipped = turns.filter((t) => t === name).length % 2 === 1;
    return { name, holder, tile, whole, halves, art, label, flip: new Track(flipped ? 1 : 0), split: new Track(0), there: new Track(name === 'c' ? 0 : 1) };
  };
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.1, upright ? 6.6 : 11.4, upright ? 8.6 : 7));
  const a = piece('a', opts.a!), b = piece('b', opts.b!), c = opts.c ? piece('c', opts.c) : null, all = c ? [a, b, c] : [a, b];
  const pieceOf = (word?: string) => all.find((p) => p.name === word) ?? a;

  const apart = new Track(FAR), hold = new Track(0), spin = new Track(0), pulls = new Track(0), pushes = new Track(0), seat = new Track(0), back = new Track(0), hits: number[] = [], shakes: [number, number][] = [];
  const flash = place(glow('#fff2b0', S * 2.6), 0, middle, 0.7), rays = place(rayWheel(S * 2.5), 0, middle, -0.35);
  const flashes: { t: number; much: number }[] = [], shine = new Track(0);
  group.add(flash, rays);
  const eye = new Eye(ctx, { x: 0, y: middle - 0.12, w: upright ? S * 1.75 : S * (three ? 4 : 3.7), h: upright ? S * (three ? 3.7 : 3.05) : S * 1.78 });
  /** a in front of the taken seat: touching c with its knob, and waiting. */
  const KNOCK = S * 0.24, WAITS = S * 0.42;
  let taken = false;
  moves.forEach((m, i) => {
    const long = m.b - m.a, end = m.a + long * 0.92, p = pieceOf(m.args[0]);
    const noise = (n: Cue['noise'], t = m.a, gain = 1) => n && cues.push({ t, noise: n, gain });
    const span = Math.max(apart.end, m.verb === 'fit' || m.verb === 'become' ? 0 : NEAR);
    let look = { x: 0, y: middle, w: 0, h: 0 };
    if (rival && c && (taken || m.verb === 'take')) {
      const bang = m.a + long * (m.verb === 'take' ? 0.7 : 0.38);
      if (m.verb === 'take' && !taken) {
        apart.to(m.a, m.a + long * 0.4, S, heavy);
        back.to(m.a, m.a + long * 0.4, WAITS, heavy);
        c.there.to(m.a + long * 0.12, m.a + long * 0.3, 1, ease.back);
        seat.to(m.a + long * 0.36, bang, 1, ease.in);
        flashes.push({ t: bang, much: 0.75 });
        noise('whoosh', m.a + long * 0.3);
        noise('click', bang);
        taken = true;
      } else if (m.verb === 'free' || (m.verb === 'split' && m.args[0] === 'c')) {
        seat.to(m.a, m.a + long * 0.7, 0, ease.in);
        c.there.to(m.a + long * 0.62, m.a + long * 0.8, 0);
        noise('pop');
        taken = false;
      } else if (m.verb === 'flip') p.flip.to(m.a, end, p.flip.end + 1, ease.back), noise('flap');
      else if (m.verb !== 'push') {
        // whatever a tries, the seat is taken
        back.to(m.a, bang, KNOCK, ease.in).to(bang, end, WAITS, springy);
        shakes.push([bang, bang + 0.6]);
        noise('boing', bang);
      }
      if (m.verb !== 'flip' && m.verb !== 'free') hits.push(bang);
      const x = upright ? 0 : -S * 0.21, y = upright ? middle + S * 0.21 : middle;
      eye.follow(m, upright ? { x, y, w: S * 1.9, h: S * 4.9 } : { x, y, w: S * 4.7, h: S * 1.75 }, moves[i + 1]);
      return;
    }
    if (back.end > 0) back.to(m.a, m.a + long * 0.36, 0, ease.soft);
    const joined = apart.end <= TOUCH + 0.01;
    if (m.verb === 'meet') apart.to(m.a, end, NEAR, heavy), noise('slide-up', m.a, 0.6);
    if (m.verb === 'fit') {
      const click = m.a + long * 0.62;
      if (apart.end > NEAR + 0.05) apart.to(m.a, m.a + long * 0.3, NEAR * 1.04, ease.soft);
      apart.to(m.a + long * 0.36, click, TOUCH, ease.in);
      hits.push(click);
      flashes.push({ t: click, much: 0.75 });
      noise('click', click);
      noise('sparkle', click + 0.05, 0.6);
    }
    if (m.verb === 'miss') {
      const bang = m.a + long * 0.38;
      apart.to(m.a, bang, TOUCH + S * 0.12, ease.in).to(bang, end, FAR, springy);
      hits.push(bang);
      shakes.push([bang, bang + 0.6]);
      noise('boing', bang);
    }
    if (m.verb === 'pull') {
      pulls.to(m.a, m.a + long * 0.4, 1).to(m.a + long * 0.75, m.b + 0.4, 0);
      apart.to(m.a + long * 0.12, m.a + long * 0.8, TOUCH + S * 0.03, ease.in);
      hits.push(m.a + long * 0.8);
      noise('hum', m.a, 0.7);
      noise('thud', m.a + long * 0.8);
    }
    if (m.verb === 'push') {
      pushes.to(m.a, m.a + long * 0.25, 1).to(m.a + long * 0.7, m.b + 0.4, 0);
      apart.to(m.a + long * 0.1, end, FAR * 1.12, springy);
      hold.to(m.a, m.a + 0.3, 0);
      noise('whoosh');
    }
    if (m.verb === 'split') {
      p.split.to(m.a + long * 0.3, end, 1, springy);
      shakes.push([m.a, m.a + long * 0.4]);
      noise('crack', m.a + long * 0.3);
    }
    if (m.verb === 'flip') p.flip.to(m.a, end, p.flip.end + 1, ease.back), noise('flap');
    if (m.verb === 'free') {
      hold.to(m.a, m.a + long * 0.3, 0);
      apart.to(m.a + long * 0.15, end, c && c.there.end > 0.5 ? S * 1.28 : FAR, springy);
      noise('pop');
    }
    if (m.verb === 'hold' && c) {
      if (c.there.end < 1) c.there.to(m.a, m.a + long * 0.4, 1, ease.back);
      for (const q of [a, b]) if (q.there.end < 1) q.there.to(m.a, m.a + long * 0.4, 1, ease.back);
      apart.to(m.a, m.a + long * 0.45, FAR * 1.18, ease.soft).to(m.a + long * 0.55, end, S * 1.03, springy);
      hold.to(m.a + long * 0.35, m.a + long * 0.75, 1, ease.back);
      noise('stretch', m.a + long * 0.3);
      noise('click', m.a + long * 0.7);
      look = { x: 0, y: middle, w: upright ? S * 1.9 : S * 3.4, h: upright ? S * 3.4 : S * 1.6 };
    }
    if (m.verb === 'become' && c) {
      const bang = m.a + long * 0.52;
      if (!joined) apart.to(m.a, m.a + long * 0.2, TOUCH, ease.in);
      hits.push(m.a + long * 0.2);
      spin.to(m.a + long * 0.2, bang, 1, ease.in);
      for (const q of [a, b]) q.there.to(m.a + long * 0.3, bang, 0, ease.in);
      c.there.to(bang - 0.03, bang + 0.55, 1, ease.pop);
      shine.to(bang, bang + 0.4, 1).to(m.b + 1.6, m.b + 3, 0.86);
      flashes.push({ t: bang, much: 1.3 });
      noise('click', m.a + long * 0.2);
      noise('slide-up', m.a + long * 0.22);
      noise('tada', bang);
      look = { x: 0, y: middle, w: S * 1.5, h: S * 1.5 };
    }
    if (!look.w) {
      const far = Math.max(span, apart.end) * 2 + S * 1.12;
      look = upright ? { ...look, w: S * 1.4, h: far + 0.4 } : { ...look, w: far, h: S * 1.45 };
    }
    eye.follow(m, look, moves[i + 1]);
  });

  // lines of force between the two
  const waves = [-0.28, 0, 0.28].map((off) => ({ off, cord: new Cord(new Path([[-1, 0], [1, 0]]), 0.1, roundish('#ffd23f', '#ffe98a', '#ffffff'), 40, 0) }));
  waves.forEach((w) => group.add(w.cord.group));
  const arms = c ? [-1, 1].map((side) => ({ side, cord: new Cord(new Path([[0, 0], [1, 0]]), 0.24, roundish('#6a3b9e', '#a36ad6', '#d3b0f2'), 24), hand: sheet('<circle cx="100" cy="100" r="80" fill="#6a3b9e"/><circle cx="96" cy="96" r="68" fill="#c79aee"/>', 200, 200, 0.52) })) : [];
  arms.forEach((x) => group.add(x.cord.group, x.hand));

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), d = apart.at(u), turn = spin.at(u), held = hold.at(u);
      let bump = 0, shiver = 0;
      for (const t of hits) bump += pulse(u, t, 0.35);
      for (const [x, y] of shakes) shiver += tremble(u, x, y, 34);
      all.forEach((p, i) => {
        const side = p.name === 'a' ? -1 : p.name === 'b' ? 1 : 0, there = p.there.at(u), float = 0.05 * Math.sin(u * 1.5 + i * 2);
        const angle = turn * Math.PI * 2.5, outside = p.name === 'a' ? back.at(u) : 0, along = rival && side === 0 ? d - S : side * (d + outside) * (1 - 0.75 * turn);
        const px = upright ? -along * Math.sin(angle) : along * Math.cos(angle), py = upright ? -along * Math.cos(angle) : along * Math.sin(angle);
        const comes = rival && side === 0 ? 1 - seat.at(u) : 0, dx = upright ? comes * S * 1.25 : 0, dy = upright ? 0 : comes * S * 1.3;
        const arrive = ramp(u, 0.15 + i * 0.22, 0.7, ease.back);
        p.holder.visible = there * arrive > 0.01;
        place(p.holder, px + dx + (upright ? 0.06 * shiver : 0.03 * shiver), middle + py + dy + float * (rival ? 0.3 : d > TOUCH + 0.05 || side === 0 ? 1 : 0.2), side === 0 ? (rival ? 0 : 0.12) : 0.02 * i, angle + 0.05 * shiver + 0.02 * Math.sin(u * 1.1 + i));
        const squeeze = 1 - 0.08 * bump * (side ? 1 : 0), big = side === 0 && held < 0.01 && turn > 0.5 ? 1.16 : side === 0 && (held > 0 || hold.end > 0) ? 0.94 : 1;
        p.holder.scale.set(there * arrive * big * (upright ? 1 / squeeze : squeeze), there * arrive * big * (upright ? squeeze : 1 / squeeze), 1);
        const face = Math.cos(p.flip.at(u) * Math.PI), broken = p.split.at(u);
        p.tile.scale.x = Math.abs(face) < 0.03 ? 0.03 : face;
        p.whole.visible = broken < 0.01;
        p.halves.forEach((h, j) => {
          h.visible = broken >= 0.01;
          const out = (j ? 1 : -1) * broken;
          place(h, out * S * 0.17, -Math.abs(broken) * 0.04, 0.01 * j, -out * 0.13 - 0.02 * out * Math.sin(u * 1.7));
        });
        const thin = Math.abs(face), art = (S * 0.6) / Math.max(p.art.w, p.art.h);
        p.art.group.rotation.set(0, 0, 0);
        p.art.set({ x: 0, y: (-p.art.h * art) / 2, z: 0.07, k: art, bend: 0.1 * Math.sin(u * 1.3 + i * 2), squash: 0.1 * bump, hidden: broken >= 0.01, glow: side === 0 ? 0.2 * shine.at(u) : 0 }, u);
        if (upright) p.art.group.scale.y *= thin;
        else p.art.group.scale.x *= thin;
        const shown = ramp(u, 0.7 + i * 0.2, 0.4, ease.back) * clamp(there * 1.6 - 0.6) * (1 - clamp(turn * 6) * (side ? 1 : 0));
        // upright the name sticks out at the side, so that it never lies between two pieces
        const under = middle + py + dy - S * 0.5 * big - 0.02, tag = upright && (side !== 0 || rival) ? eye.inside(px + dx + S * 0.42 + p.label.w / 2, middle + py - S * 0.3, 0.55, p.label, cam) : upright && c && held + hold.end > 0 ? eye.inside(S * 0.42 + p.label.w / 2, middle - S * 0.3, 0.55, p.label, cam) : { x: px, y: under, k: 1 };
        p.label.set({ x: tag.x, y: tag.y, z: 0.55, k: shown * tag.k, lit: side === 0 ? shine.at(u) * 0.8 : 0 });
      });

      const gap = d - TOUCH, power = Math.max(pulls.at(u), pushes.at(u)), inwards = pulls.at(u) >= pushes.at(u) ? 1 : -1;
      waves.forEach(({ off, cord }, i) => {
        cord.group.visible = power > 0.02 && gap > 0.12;
        if (!cord.group.visible) return;
        cord.strip.lay((k, out) => {
          const at = (k * 2 - 1) * gap, beat = Math.sin(Math.abs(k - 0.5) * 30 + inwards * u * 16) * 0.075 * S * power * Math.min(1, 8 * Math.min(k, 1 - k)), half = 0.08 * power * (0.6 + 0.4 * hash(i)), side = off * S + beat;
          if (upright) [out[0], out[1], out[2], out[3]] = [side - half, middle - at, side + half, middle - at];
          else [out[0], out[1], out[2], out[3]] = [at, middle + side + half, at, middle + side - half];
        });
        cord.group.position.z = 0.3;
      });
      arms.forEach(({ side, cord, hand }) => {
        const long = held * (d - S * 0.5 + S * 0.1), from = S * 0.36;
        cord.group.visible = hand.visible = held > 0.02;
        if (!hand.visible) return;
        cord.strip.lay((k, out) => {
          const at = side * (from + (long - from + S * 0.02) * k), bow = 0.12 * Math.sin(k * Math.PI) * Math.sin(u * 1.6 + side);
          if (upright) [out[0], out[1], out[2], out[3]] = [bow - 0.13, middle - at, bow + 0.13, middle - at];
          else [out[0], out[1], out[2], out[3]] = [at, middle + bow + 0.13, at, middle + bow - 0.13];
        });
        cord.group.position.z = 0.26;
        place(hand, upright ? 0 : side * (long + 0.05), upright ? middle - side * (long + 0.05) : middle, 0.34);
      });
      let light = 0;
      for (const f of flashes) light += f.much * (u < f.t ? 0 : Math.exp(-(u - f.t) * 3.2)) * ramp(u, f.t, 0.05);
      flash.visible = light > 0.01;
      flash.material.opacity = Math.min(1, light);
      flash.scale.setScalar(0.7 + 0.5 * light);
      const s = shine.at(u);
      rays.visible = s > 0.01;
      rays.scale.setScalar(Math.max(0.01, s));
      rays.rotation.z = u * 0.22;
      return cam;
    },
  };
};

/** Paper rays that turn behind something new. */
function rayWheel(size: number): Sheet {
  const ray = Array.from({ length: 14 }, (_, i) => `<path d="M100 100L${94} 6H${106}Z" fill="${i % 2 ? '#ffd23f' : '#fff0a6'}" transform="rotate(${(360 / 14) * i} 100 100)"/>`).join('');
  return sheet(ray.replaceAll('L94 6H106', 'L86 8H114'), 200, 200, size, { rim: 0, pixels: 420 });
}
