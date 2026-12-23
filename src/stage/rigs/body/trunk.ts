import * as THREE from 'three';
import { Cord, Path, type Spot, roundish } from '../cord';
import { Strip, cardboard, glow, place, sheet } from '../cut';
import { mergeColour } from '../tints';
import { type OrganPart, organ } from './organs';
import type { BodyView } from './view';

/** World units for one unit of the drawing, which is 300 wide. */
const K = 7 / 300;
const SKIN = 'M116 0V42C112 62 70 64 40 78C22 88 16 110 16 140L42 152C52 190 56 222 50 262C44 300 34 330 34 420H266C266 330 256 300 250 262C244 222 248 190 258 152L284 140C284 110 278 88 260 78C230 64 188 62 184 42V0Z';
const ROOM = 'M128 0V48C122 72 84 76 66 92C56 106 60 142 66 170C74 208 74 232 68 266C62 302 56 330 56 420H244C244 330 238 302 232 266C226 232 226 208 234 170C240 142 244 106 234 92C216 76 178 72 172 48V0Z';
const rib = (y: number, w: number) => `<path d="M${150 - w} ${y}C${150 - w * 0.7} ${y - 22} ${150 - w * 0.2} ${y - 20} 150 ${y - 8}C${150 + w * 0.2} ${y - 20} ${150 + w * 0.7} ${y - 22} ${150 + w} ${y}" fill="none" stroke="#c98d86" stroke-width="9" stroke-linecap="round"/>`;
const TORSO = `<path d="${SKIN}" fill="#dd8464"/><path d="${SKIN}" fill="#f2b48e" transform="translate(6 4) scale(.96 .99)"/><path d="${ROOM}" fill="#4f1a3c"/><path d="${ROOM}" fill="#74274f" transform="translate(6 4) scale(.96 1)"/>
  ${[108, 134, 160, 186].map((y, i) => rib(y, 72 - i)).join('')}<path d="M144 70H156V420H144Z" fill="#c98d86"/>`;
const COVER = `<path d="${SKIN}" fill="#2f86b8"/><path d="M116 0V42C112 62 70 64 40 78C22 88 16 110 16 140L42 152C52 190 56 222 50 262C44 300 34 330 34 420H266C266 330 256 300 250 262C244 222 248 190 258 152L284 140C284 110 278 88 260 78C230 64 188 62 184 42L176 48C170 76 130 76 124 48Z" fill="#46a6d4"/>
  <path d="M116 0V42C120 74 180 74 184 42V0Z" fill="#f2b48e"/><path d="M34 300H266V330H34Z" fill="#fff4de"/>`;

/** Chest or belly: one trunk, open in front. The chest stands lower, so that its middle is in the middle of the picture. */
export function trunkView(which: 'chest' | 'belly'): BodyView {
  const chest = which === 'chest', top = chest ? 6.15 : 9.75;
  const at = (x: number, y: number): Spot => [(x - 150) * K, top - y * K];
  const group = new THREE.Group(), torso = place(sheet(TORSO, 300, 420, 7, { pixels: 1000 }), 0, top - 210 * K, 0);
  group.add(torso);
  const parts: BodyView['parts'] = {};
  const add = (id: Parameters<typeof organ>[0], x: number, y: number, wide: number, z?: number, turn?: number) => {
    const p = organ(id, ...at(x, y), wide, z, turn);
    group.add(p.group);
    parts[id] = p;
  };

  // The diaphragm is a dome of muscle. When it tightens it gets flat and makes room for the lungs.
  let flat = 0;
  const dome = new Strip(48, cardboard('#ff8f78', '#b52f3f', { colour: 'rgba(255,220,200,.35)', n: 26, size: 4 }, 768, 96)), half = 2.0, [, base] = at(0, 222), halo = glow('#ffd58a', 4.6);
  dome.group.position.z = 0.55;
  halo.scale.y = 0.5;
  halo.position.set(0, base + 0.35, 0.5);
  group.add(dome.group, halo);
  const diaphragm: OrganPart = {
    group: dome.group, x: 0, y: base + 0.42, r: 1.5,
    draw(s, u) {
      flat = Math.max(-1, Math.min(1.2, -s.size)) + 1.35 * Math.max(0, s.shake) + 0.1 * Math.sin(u * 1.7);
      const bulge = 0.78 - 0.66 * flat, thick = 0.26 + 0.12 * Math.max(0, flat) + 0.14 * Math.max(0, s.size);
      dome.lay((k, out) => {
        const x = (k * 2 - 1) * half, hill = 1 - (k * 2 - 1) ** 2, y = base + bulge * hill ** 0.8 - 0.1 * flat * hill + s.fold * 0.07 * Math.sin(k * 60) * hill;
        out[0] = out[2] = x + 0.05 * s.shake;
        out[1] = y + thick / 2;
        out[3] = y - thick / 2;
      });
      const c = mergeColour(s.heat >= 0 ? '#ff3a1f' : '#2f8dff'), { tint, glow: shine } = dome.material.surface;
      tint.value.set(c.r, c.g, c.b, 0.6 * Math.abs(s.heat));
      shine.value = 0.4 * s.lit;
      halo.visible = s.lit > 0.02;
      halo.material.opacity = 0.5 * s.lit;
    },
  };
  parts.diaphragm = diaphragm;

  const gold = roundish('#b87a12', '#ffc933', '#fff0a6'), blood = roundish('#8c1626', '#e23d3c', '#ff8f7d');
  const cordPart = (points: Spot[][], width: number, picture: HTMLCanvasElement, where: Spot, z: number): OrganPart => {
    const cords = points.map((p) => new Cord(new Path(p.map(([x, y]) => at(x, y))), width, picture)), all = new THREE.Group(), [x, y] = at(...where), light = glow('#ffe45a', 2.4);
    cords.forEach((c) => all.add(c.group));
    all.position.z = z;
    light.position.set(x, y, 0.02);
    all.add(light);
    group.add(all);
    return {
      group: all, x, y, r: 0.9,
      draw(s, u) {
        for (const [i, c] of cords.entries()) {
          c.lay((k) => (1 + 0.6 * Math.max(0, s.size) + 0.55 * Math.min(0, s.size)) * (1 + 0.06 * Math.sin(k * 16 - u * 4)), (k) => 0.07 * s.shake * Math.sin(k * 14 + i));
          const tone = mergeColour(s.heat >= 0 ? '#ff3a1f' : '#2f8dff'), { tint, glow: shine } = c.strip.material.surface;
          tint.value.set(tone.r, tone.g, tone.b, 0.6 * Math.abs(s.heat));
          shine.value = 0.5 * s.lit;
        }
        light.visible = s.lit > 0.02;
        light.material.opacity = 0.5 * s.lit;
      },
    };
  };
  parts.nerve = cordPart([[[132, -6], [128, 50], [92, 96], [76, 140], [78, 184], [96, 214]], [[168, -6], [172, 50], [208, 96], [224, 140], [222, 184], [204, 214]]], 0.17, gold, [77, 150], 0.62);
  parts.vessel = cordPart([[[158, 170], [166, 230], [160, 300], [164, 424]]], 0.3, blood, [163, 250], 0.12);
  add('throat', 150, 44, 1.7, 0.25);
  add('lungs', 150, 146, 4.05, 0.3);
  add('heart', 158, 160, 1.55, 0.72);
  // Below the edge of the stage; in the chest these come in a round window when they are needed.
  if (!chest) {
    add('stomach', 168, 262, 2.3, 0.45);
    add('gut', 150, 348, 3.5, 0.3);
  }
  parts.lungs = { ...parts.lungs!, port: at(108, 150) };
  const lungs = parts.lungs, calm = lungs.draw.bind(lungs);
  lungs.draw = (s, u) => {
    calm(s, u);
    lungs.group.scale.y *= 1 + 0.13 * flat;
    lungs.group.position.y = lungs.y - 0.2 * flat;
  };
  return {
    group, parts, cover: place(sheet(COVER, 300, 420, 7.05, { pixels: 900 }), 0, top - 210 * K, 0.85), order: ['diaphragm'],
    whole: chest ? { x: 0, y: 2.95, w: 6.9, h: 6.3 } : { x: 0, y: 2.95, w: 6.7, h: 6.2 }, board: { x: 0, y: 3.1, w: 9, h: 7.4 },
    tags: chest
      ? { diaphragm: [2.55, 0.62], lungs: [2.75, 2.5], heart: [2.6, 1.7], throat: [1.75, 5.3], nerve: [-2.8, 2.1], vessel: [2.1, 0.3] }
      : { diaphragm: [2.7, 5.1], stomach: [2.7, 3.7], gut: [2.75, 1.4], nerve: [-2.85, 5.6], vessel: [-2.6, 3.4], heart: [2.7, 6], lungs: [-2.8, 6.1] },
    aside: chest ? [[-2.5, 5.35], [2.5, 5.35], [-3.1, 0.85]] : [[-2.75, 5.0], [2.75, 5.0], [-2.95, 1.2]],
    route: (from, to) => {
      if (from === 'nerve' && to === 'diaphragm') return [at(78, 186), at(98, 216)];
      if (!chest) return null;
      const high = ['mouth', 'nose', 'throat', 'brain'], deep = ['lungs', 'stomach', 'gut', 'heart', 'diaphragm'];
      return (high.includes(from) && deep.includes(to)) || (deep.includes(from) && high.includes(to)) ? (from === 'throat' || to === 'throat' ? null : [at(150, 30), at(150, 80)]) : null;
    },
  };
}
