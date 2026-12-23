import * as THREE from 'three';
import type { Organ } from '../../../../shared/rigs';
import { hash, mix } from '../../math';
import type { RigContext } from '../../api';
import { Cord, Path, type Spot, pointed, roundish } from '../cord';
import { Strip, cardboard, glow, sheet } from '../cut';
import { Swarm } from '../swarm';
import { mergeColour } from '../tints';
import type { OrganPart, OrganState } from './organs';
import type { BodyView } from './view';

/** Half the width of the finger, the height of its straight part, the height of its dome. */
const WIDE = 2.05, STRAIGHT = 2.9, DOME = 2.35;
const RIDGES = 19;

/** The outline of the finger from the lower left over the tip to the lower right, with the direction outwards. */
function outline(k: number, out: { x: number; y: number; nx: number; ny: number }): void {
  const side = 0.27;
  if (k < side || k > 1 - side) {
    const right = k > 0.5 ? 1 : -1;
    out.x = right * WIDE;
    out.y = mix(-0.3, STRAIGHT, (right > 0 ? 1 - k : k) / side);
    out.nx = right;
    out.ny = 0;
  } else {
    const a = Math.PI * (1 - (k - side) / (1 - 2 * side)), c = Math.cos(a), s = Math.sin(a), long = Math.sqrt((c / WIDE) ** 2 + (s / DOME) ** 2);
    out.x = c * WIDE;
    out.y = STRAIGHT + s * DOME;
    out.nx = c / WIDE / long;
    out.ny = s / DOME / long;
  }
}
/** Ridges with narrow valleys between them, deeper at the tip than at the sides. */
function valley(k: number): number {
  const at = k * RIDGES + 0.22 * Math.sin(k * 31), i = Math.round(at), deep = 0.6 + 0.6 * hash(i + 3), tip = Math.min(1, Math.max(0.3, 1.8 - Math.abs(k - 0.5) * 3.6));
  return ((0.5 + 0.5 * Math.cos(at * Math.PI * 2)) ** 1.7 * deep - 0.18) * tip;
}

const TREE: Spot[][] = [
  [[0.42, -0.4], [0.4, 1.1], [0.2, 2.3], [0.15, 3.2], [-0.05, 3.95], [0.3, 4.45]],
  [[0.28, 1.9], [-0.35, 2.55], [-1.05, 3.05], [-1.12, 3.75], [-0.62, 4.2]],
  [[0.28, 1.9], [0.75, 2.5], [1.18, 3.05], [1.22, 3.7], [0.86, 4.15]],
  [[0.4, 0.75], [0.9, 1.2], [1.24, 1.6], [1.26, 2.35]],
];
const NERVES: Spot[][] = [
  [[-0.78, -0.4], [-0.74, 1.0], [-0.55, 2.0], [-0.42, 3.1], [-0.55, 3.55]],
  [[-0.7, 1.35], [-1.1, 1.75], [-1.34, 2.3], [-1.42, 3.0]],
  [[-0.62, 1.7], [0.1, 1.6], [0.42, 1.35]],
];

/** A fingertip, cut open: skin outside, vessels full of blood and a nerve inside. */
export function handView(ctx: RigContext): BodyView {
  const group = new THREE.Group(), p = { x: 0, y: 0, nx: 0, ny: 0 };
  const flesh = new Strip(120, cardboard('#ef8f86', '#ffb9a4', { colour: 'rgba(255,214,150,.75)', n: 44, size: 7 }, 1024, 160), { rim: 0 });
  const under = new Strip(220, cardboard('#f6b79a', '#ee9c86', { colour: 'rgba(214,110,96,.35)', n: 60, size: 5 }, 1024, 80), { rim: 0 });
  const outer = new Strip(300, cardboard('#ffd9bd', '#f0b48e', undefined, 1024, 64), { rim: 0.05 });
  flesh.group.position.z = 0;
  under.group.position.z = 0.1;
  outer.group.position.z = 0.2;
  const tube = roundish('#8c1626', '#e23d3c', '#ff8f7d');
  const vessels = TREE.map((points, i) => new Cord(new Path(points), i ? 0.4 : 0.56, tube, 44));
  const nerves = NERVES.map((points, i) => new Cord(new Path(points), i ? 0.13 : 0.22, roundish('#b87a12', '#ffc933', '#fff0a6'), 40));
  const cells = new Swarm(ctx.paper('blood'), 30), shine = glow('#ff9a70', 5.4), spark = glow('#ffe45a', 1.9);
  vessels.forEach((v) => (v.group.position.z = 0.3));
  cells.mesh.position.z = 0.4;
  nerves.forEach((n) => (n.group.position.z = 0.5));
  shine.position.set(0.15, 2.9, 0.26);
  spark.position.set(-0.68, 1.5, 0.56);
  group.add(flesh.group, under.group, outer.group, cells.mesh, shine, spark, ...vessels.map((v) => v.group), ...nerves.map((n) => n.group));

  const part = (x: number, y: number, r: number, draw: OrganPart['draw']): OrganPart => ({ group, x, y, r, draw });
  /** The vessels have to be known before the skin above them can sink. */
  let tight = 0;
  const colour = (material: Strip['material'], s: OrganState, light = 0.35) => {
    const c = mergeColour(s.heat >= 0 ? '#ff3a1f' : '#3f95ff');
    material.surface.tint.value.set(c.r, c.g, c.b, 0.6 * Math.abs(s.heat));
    material.surface.glow.value = light * s.lit;
  };
  const vessel = part(0.2, 2.6, 1.45, (s, u) => {
    tight = s.size;
    const much = s.size > 0 ? 1 + 0.5 * s.size : 1 + 0.72 * s.size, beat = 1 + 0.05 * Math.sin(u * 6);
    vessels.forEach((v, i) => {
      v.lay((k) => much * beat * (i ? pointed(k) : 1 - 0.35 * k) * (1 + 0.05 * Math.sin(k * 20 - u * 6)), (k) => 0.05 * s.shake * Math.sin(k * 9 + i));
      colour(v.strip.material, s, 0.5);
    });
    for (let i = 0; i < cells.n; i++) {
      const v = vessels[i % vessels.length]!, k = (hash(i) + u * (0.1 + 0.03 * hash(i + 5)) * (0.35 + 0.65 * much)) % 1;
      const size = (i % vessels.length ? 0.23 : 0.31) * Math.min(1.15, 0.2 + 0.8 * much) * Math.min(1, 7 * Math.min(k, 1 - k));
      cells.put(i, v.path.x(k), v.path.y(k), 0, size, u * 0.8 + i, { glow: 0.15 + 0.3 * s.lit });
    }
    cells.done();
    shine.visible = s.lit > 0.02;
    shine.material.opacity = 0.4 * s.lit;
  });
  const nerve = part(-0.7, 1.5, 0.9, (s, u) => {
    nerves.forEach((n, i) => {
      n.lay((k) => (1 + 0.4 * s.size + 0.12 * Math.sin(k * 14 - u * 3)) * (i ? pointed(k) : 1), (k) => 0.06 * s.shake * Math.sin(k * 12 + i) + 0.015 * Math.sin(u * 1.4 + k * 5));
      colour(n.strip.material, s, 0.55);
    });
    spark.visible = s.lit > 0.02;
    spark.material.opacity = 0.55 * s.lit;
  });
  const skin: OrganPart = { ...part(-0.6, 4.3, 1.7, (s, u) => {
    // Thin vessels take up less room: the skin above them has lost its cushion.
    const sag = 0.16 * Math.max(0, -tight) - 0.12 * Math.max(0, tight) - 0.22 * Math.max(0, s.size) + 0.12 * Math.max(0, -s.size), deep = 0.3 * s.fold;
    const wobble = (k: number) => 0.012 * Math.sin(u * 1.6 + k * 9) + 0.05 * s.shake * Math.sin(k * 40);
    const thick = 0.24 * (1 + 0.6 * Math.max(0, s.size)), dermis = 0.62;
    const inwards = (k: number, much: number, i: 0 | 2, out: number[]) => {
      outline(k, p);
      out[i] = p.x - p.nx * much;
      out[i + 1] = p.y - p.ny * much;
    };
    outer.lay((k, out) => {
      const v = sag + wobble(k) + deep * valley(k);
      inwards(k, v, 0, out);
      inwards(k, v + thick, 2, out);
    });
    under.lay((k, out) => {
      const v = sag + wobble(k) + deep * valley(k);
      inwards(k, v + thick * 0.8, 0, out);
      inwards(k, sag + dermis + 0.55 * deep * valley(k), 2, out);
    });
    flesh.lay((k, out) => {
      inwards(k, sag + dermis * 0.9 + 0.5 * deep * valley(k), 0, out);
      out[2] = 0;
      out[3] = Math.min(STRAIGHT, out[1]);
    });
    colour(outer.material, s, 0.18);
    colour(under.material, { ...s, lit: 0 });
  }), port: [-1.45, 4.25] };
  const cover = sheet(
    `<path d="M4 260V120C4 40 50 4 100 4C150 4 196 40 196 120V260Z" fill="#e2946e"/><path d="M12 260V122C12 48 54 12 100 12C146 12 188 48 188 122V260Z" fill="#f4b792"/>
     ${[20, 36, 52, 68, 84].map((r) => `<path d="M${100 - r * 0.8} 190V${112}A${r * 0.8} ${r} 0 0 1 ${100 + r * 0.8} 112V190" fill="none" stroke="#dd8f6c" stroke-width="5" stroke-linecap="round"/>`).join('')}`, 200, 260, WIDE * 2.12);
  cover.position.set(0, 2.55, 0.62);
  return {
    group, cover, parts: { vessel, nerve, skin, finger: skin, hand: skin } as Partial<Record<Organ, OrganPart>>,
    order: ['vessel', 'nerve', 'skin'], whole: { x: 0, y: 2.85, w: 6.4, h: 6.3 }, board: { x: 0, y: 3.1, w: 8.4, h: 7.4 },
    // upright there is no room at the side: the name sits above the vessel then
    tags: { vessel: ctx.aspect < 1 ? [1.1, 5.75] : [2.95, 3.3], nerve: [-2.95, 1.2], skin: [-2.75, 5.0], finger: [2.6, 5.2], hand: [2.6, 5.2] },
    aside: [[-3.35, 2.9], [3.35, 1.4], [3.35, 5.1]], route: (from, to) => (from === 'nerve' && to === 'vessel' ? NERVES[2]! : null),
  };
}
