import * as THREE from 'three';
import { ORGANS, type Organ } from '../../../../shared/rigs';
import type { Cue, Label, MakeRig, PaperSprite, TimedMove } from '../../api';
import { clamp, ease, hash, pulse, ramp } from '../../math';
import { backdrop } from '../backdrop';
import { Cord, Path, type Spot, roundish } from '../cord';
import { type Sheet, glow, place, sheet } from '../cut';
import { Eye } from '../eye';
import { Track, heavy, springy, tremble } from '../track';
import { handView } from './hand';
import { headView } from './head';
import { type OrganPart, type OrganState, organ } from './organs';
import { trunkView } from './trunk';
import type { BodyView } from './view';
import { wholeView } from './whole';

const NAMES: Partial<Record<Organ, string>> = { vessel: 'blood vessel' };
const OPENING = 1.5;

/** What the moves do to one organ in the course of the scene. */
class Story {
  readonly size = new Track(0);
  readonly fold = new Track(0);
  readonly open = new Track(0);
  readonly heat = new Track(0);
  readonly lit = new Track(0);
  readonly shakes: [number, number][] = [];
  private readonly now: OrganState = { size: 0, shake: 0, fold: 0, open: 0, heat: 0, lit: 0 };
  at(u: number): OrganState {
    const { now } = this;
    now.size = this.size.at(u);
    now.fold = this.fold.at(u);
    now.open = this.open.at(u);
    now.heat = this.heat.at(u);
    now.lit = clamp(this.lit.at(u));
    now.shake = 0;
    for (const [a, b] of this.shakes) now.shake += tremble(u, a, b, 22);
    return now;
  }
}

interface Runner { draw(u: number): void }

/** A paper person, open like a doll's house. Every organ keeps what has happened to it until something else happens. */
export const body: MakeRig = (ctx) => {
  const group = new THREE.Group(), cues: Cue[] = [{ t: 0.45, noise: 'fold' }];
  const view: BodyView = ctx.opts.view === 'hand' ? handView(ctx) : ctx.opts.view === 'head' ? headView(ctx.aspect < 1) : ctx.opts.view === 'chest' || ctx.opts.view === 'belly' ? trunkView(ctx.opts.view) : wholeView();
  group.add(backdrop(ctx.kind, view.board.x, view.board.y, view.board.w, view.board.h), view.group);

  // The front swings open around its left edge.
  const wide = view.cover.geometry.parameters.width, hinge = place(new THREE.Group(), view.cover.position.x - wide / 2, view.cover.position.y, view.cover.position.z);
  view.cover.position.set(wide / 2, 0, 0);
  hinge.add(view.cover);
  group.add(hinge);

  const stories = new Map<Organ, Story>(), parts = new Map<Organ, OrganPart>(Object.entries(view.parts) as [Organ, OrganPart][]), windows: { ring: Sheet; from: number; part: OrganPart }[] = [];
  const story = (id: Organ) => {
    if (!stories.has(id)) stories.set(id, new Story());
    return stories.get(id)!;
  };
  /** An organ that this view does not show comes in a round window beside it. */
  const need = (id: Organ, m: TimedMove): OrganPart => {
    const there = parts.get(id);
    if (there) return there;
    const [x, y] = view.aside[windows.length % view.aside.length]!, r = view.whole.h * 0.125;
    const ring = place(sheet('<circle cx="100" cy="100" r="94" fill="#fff4de"/><circle cx="100" cy="100" r="82" fill="#4f1a3c"/><circle cx="102" cy="103" r="77" fill="#74274f"/>', 200, 200, r * 2.1), x, y, 0.9);
    const part = organ(id, x, y, r * 1.45, 1.05);
    group.add(ring, part.group);
    windows.push({ ring, part, from: m.a - 0.5 });
    parts.set(id, part);
    return part;
  };

  const tags = new Map<Organ, { label: Label; line: Cord; shown: Track; lit: Track; x: number; y: number }>();
  const tag = (id: Organ, m: TimedMove, at = m.a) => {
    const part = need(id, m), known = tags.get(id);
    /** The next move that is about something else sends the name away. */
    const away = ctx.moves.find((n) => n.a > m.a && !n.args.includes(id))?.a ?? Infinity;
    const show = (t: { shown: Track; lit: Track }) => {
      t.shown.to(at, at + 0.4, 1, ease.back);
      t.lit.to(at, at + 0.35, 1).to(m.b + 0.4, m.b + 1.1, 0);
      if (away < Infinity) t.shown.to(Math.max(away - 0.1, m.b + 0.1), Math.max(away - 0.1, m.b + 0.1) + 0.3, 0, ease.in);
    };
    if (known) return show(known);
    if (part.y > view.whole.y + view.whole.h * 0.56) return;
    const inWindow = windows.find((w) => w.part === part), label = ctx.label(NAMES[id] ?? id);
    let [x, y]: Spot = inWindow ? [part.x, part.y - part.r * 1.75] : (view.tags[id] ?? [part.x, part.y - part.r - 0.3]);
    // stay inside of a narrow picture
    const edge = Math.max(view.whole.w, view.whole.h * ctx.aspect) / 2 - label.w / 2 - 0.12;
    x = clamp(x, view.whole.x - edge, view.whole.x + edge);
    if (!inWindow) for (const other of tags.values()) if (other.shown.at(at) > 0.5 && Math.abs(other.y - y) < 0.5 && Math.abs(other.x - x) < (other.label.w + label.w) / 2) y += other.y > y ? -0.55 : 0.55;
    const line = new Cord(new Path([[x, y], touch(part, x, y)]), 0.045, roundish('#fffaf0', '#fffaf0', '#fffaf0'), 24, 0);
    line.group.position.z = 0.86;
    if (inWindow) line.group.scale.setScalar(0);
    group.add(line.group, label.group);
    const fresh = { label, line, x, y, shown: new Track(0), lit: new Track(0) };
    show(fresh);
    tags.set(id, fresh);
  };

  const runners: Runner[] = [];
  const way = (from: Organ, to: Organ, m: TimedMove): Path => {
    const a = need(from, m), b = need(to, m);
    return new Path([a.port ?? [a.x, a.y], ...(view.route(from, to) ?? [bowed(a, b)]), b.port ?? [b.x, b.y]]);
  };
  const eye = new Eye(ctx, view.whole), small = view.whole.w < 5;
  ctx.moves.forEach((m, i) => {
    const [first, second, third] = m.args, next = ctx.moves[i + 1], long = m.b - m.a;
    const isOrgan = (word?: string): word is Organ => (ORGANS as readonly (string | undefined)[]).includes(word);
    const look = (...ids: Organ[]) => {
      const all = ids.map((id) => need(id, m)), room = 1.35;
      const [l, r, b, t] = [Math.min(...all.map((p) => p.x - p.r * room)), Math.max(...all.map((p) => p.x + p.r * room)), Math.min(...all.map((p) => p.y - p.r * room)), Math.max(...all.map((p) => p.y + p.r * room))];
      eye.follow(m, { x: (l + r) / 2, y: (b + t) / 2, w: Math.max(r - l, view.whole.w * 0.5), h: Math.max(t - b, view.whole.h * 0.5) }, next, small ? 0.75 : 0.38);
    };
    if ((m.verb === 'go' && isOrgan(second) && isOrgan(third)) || (m.verb === 'signal' && isOrgan(first) && isOrgan(second))) {
      const [from, to] = m.verb === 'go' ? [second as Organ, third as Organ] : [first as Organ, second as Organ];
      const path = way(from, to, m), arrive = m.a + long * 0.82;
      tag(from, m);
      tag(to, m, arrive - 0.2);
      story(from).lit.to(m.a, m.a + 0.25, 1).to(m.a + long * 0.4, m.a + long * 0.7, 0);
      story(to).lit.to(arrive, arrive + 0.2, 1).to(m.b + 0.5, m.b + 1.1, 0.15);
      if (m.verb === 'go') runners.push(traveller(ctx.paper(first!), path, m, view.whole.h * (small ? 0.09 : 0.16)));
      else {
        runners.push(spark(path, m, small ? 0.6 : 1));
        cues.push({ t: arrive, noise: 'ding', gain: 0.5 });
      }
      cues.push({ t: m.a, noise: m.verb === 'go' ? 'whoosh' : 'zap' });
      look(from, to);
      return;
    }
    if (!isOrgan(first)) return;
    const s = story(first), end = m.a + long * (m.big ? 0.85 : 0.9), start = m.big ? m.a + 0.35 : m.a;
    need(first, m);
    tag(first, m);
    s.lit.to(m.a - 0.1, m.a + 0.3, m.verb === 'point' ? 1 : 0.5).to(m.b + 0.4, m.b + 1.2, 0);
    if (m.verb === 'squeeze') s.size.to(start, end, -1, heavy);
    if (m.verb === 'swell') s.size.to(start, end, 1, springy);
    if (m.verb === 'relax') {
      s.size.to(start, end, 0, springy);
      s.fold.to(start, end, 0);
      s.open.to(start, end, 0);
      s.heat.to(start, end, 0);
    }
    if (m.verb === 'shake') s.shakes.push([m.a, m.b]);
    if (m.verb === 'fold') s.fold.to(start, end, 1, ease.back);
    if (m.verb === 'open') s.open.to(start, end, 1, ease.back);
    if (m.verb === 'close') s.open.to(start, end, -1, ease.bounce);
    if (m.verb === 'warm') s.heat.to(start, end, 1);
    if (m.verb === 'cool') s.heat.to(start, end, -1);
    const noise = ({ point: 'ding', squeeze: 'squeeze', swell: 'stretch', relax: 'slide-up', shake: 'boing', fold: 'fold', open: 'pop', close: 'click', warm: 'sizzle', cool: 'freeze' } as const)[m.verb as 'point'];
    if (noise) cues.push({ t: start, noise });
    look(first);
  });

  const order = [...view.order, ...[...parts.keys()].filter((id) => !view.order.includes(id))], calm = new Story();
  /** The same part may carry several names; only the one with a story moves it. */
  const drawn = order.filter((id, i) => {
    const same = order.filter((other) => parts.get(other) === parts.get(id)), told = same.find((other) => stories.has(other)) ?? same[0]!;
    return told === id && order.indexOf(id) === i;
  });
  return {
    group, cues,
    draw(u) {
      const swing = ramp(u, 0.35, OPENING - 0.35, ease.both);
      hinge.rotation.y = -2.2 * swing;
      hinge.visible = swing < 0.995;
      view.cover.material.surface.vanish.value = ramp(u, OPENING - 0.45, 0.4);
      for (const id of drawn) parts.get(id)!.draw((stories.get(id) ?? calm).at(u), u);
      for (const w of windows) {
        const k = ramp(u, w.from, 0.5, ease.back);
        w.ring.visible = w.part.group.visible = k > 0.001;
        w.ring.scale.setScalar(k);
        w.part.group.scale.multiplyScalar(k);
      }
      const cam = eye.at(u);
      for (const t of tags.values()) {
        const shown = t.shown.at(u), { x, y, k } = eye.inside(t.x, t.y, 1.15, t.label, cam);
        t.label.set({ x, y, z: 1.15, k: k * shown, lit: t.lit.at(u) });
        t.line.strip.reveal(shown);
      }
      for (const r of runners) r.draw(u);
      return cam;
    },
  };

  /** Something travels through the body. */
  function traveller(paper: PaperSprite, path: Path, m: TimedMove, size: number): Runner {
    const seed = hash(m.a);
    group.add(paper.group);
    return {
      draw(u) {
        const q = clamp((u - m.a) / (m.b - m.a)), k = ease.soft(clamp((q - 0.08) / 0.78)), shown = ramp(u, m.a, 0.3, ease.back) * (1 - 0.5 * ramp(q, 0.7, 0.2)) * (1 - ramp(u, m.b - 0.1, 0.35, ease.in)), s = (size / 1.9) * shown;
        paper.set({ x: path.x(k), y: path.y(k) - size / 2 + 0.06 * Math.sin(u * 5 + seed), z: 1.0, k: s, rz: 0.12 * Math.sin(u * 4), glow: 0.15, squash: -0.25 * pulse(u, m.a, m.b - m.a) }, u);
      },
    };
  }
  /** A spark runs, and the way it takes begins to shine. */
  function spark(path: Path, m: TimedMove, scale: number): Runner {
    const cord = new Cord(path, 0.16 * scale, roundish('#ff9a1f', '#ffe45a', '#fffbd0'), 60, 0), head = ctx.paper('spark'), halo = glow('#ffe45a', 1.9 * scale), tail = [0.05, 0.1, 0.16].map(() => glow('#ffb52e', 0.8 * scale));
    cord.group.position.z = 0.74;
    cord.strip.material.surface.glow.value = 0.5;
    group.add(cord.group, head.group, halo, ...tail);
    return {
      draw(u) {
        const k = ease.soft(clamp((u - m.a - 0.15) / ((m.b - m.a) * 0.72))), here = ramp(u, m.a, 0.2, ease.back) * (1 - ramp(u, m.a + (m.b - m.a) * 0.86, 0.3)), gone = ramp(u, m.b + 0.3, 0.8);
        cord.group.visible = u > m.a && gone < 1;
        cord.lay((q) => (1 - gone) * (0.8 + 0.5 * Math.max(0, Math.sin(q * 22 - u * 16))));
        cord.strip.reveal(k);
        const x = path.x(k), y = path.y(k), size = 0.72 * scale;
        head.set({ x, y: y - size / 2, z: 1.02, k: (here * size) / 1.9, rz: 0, glow: 0.6 }, u);
        halo.visible = here > 0.01;
        place(halo, x, y, 1.0);
        halo.material.opacity = 0.8 * here;
        tail.forEach((t, i) => {
          const q = Math.max(0, k - 0.05 * (i + 1));
          place(t, path.x(q), path.y(q), 0.98);
          t.visible = here > 0.01;
          t.material.opacity = here * (0.6 - 0.15 * i);
        });
      },
    };
  }
};

/** Where the line from a name tag ends: on the organ, on the side of the tag. */
function touch(part: OrganPart, x: number, y: number): Spot {
  if (part.port) return part.port;
  const k = Math.min(0.5, (part.r * 0.55) / Math.hypot(x - part.x, y - part.y));
  return [part.x + (x - part.x) * k, part.y + (y - part.y) * k];
}

/** The middle of a way that is not quite straight. */
const bowed = (a: { x: number; y: number }, b: { x: number; y: number }): Spot => [(a.x + b.x) / 2 - (b.y - a.y) * 0.16, (a.y + b.y) / 2 + (b.x - a.x) * 0.16];
