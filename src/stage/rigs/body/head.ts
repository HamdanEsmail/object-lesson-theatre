import * as THREE from 'three';
import type { Organ } from '../../../../shared/rigs';
import { Cord, Path, type Spot, roundish } from '../cord';
import { type Sheet, glow, place, sheet } from '../cut';
import { mergeColour } from '../tints';
import { type OrganPart, type OrganState, organ } from './organs';
import type { BodyView } from './view';

const K = 0.0205, TOP = 6.35;
const at = (x: number, y: number): Spot => [(x - 158) * K, TOP - y * K];
const HEAD = 'M88 345C96 300 92 276 74 252C34 214 14 170 20 122C28 50 88 8 160 8C228 8 268 46 276 100C278 118 274 126 280 138C288 156 306 172 308 184C308 194 292 196 286 200C284 208 290 212 288 220L270 226C250 222 212 214 190 218C196 250 204 280 198 300C196 316 198 330 200 345Z';
const FACE = 'M88 345C96 300 92 276 74 252C34 214 14 170 20 122C28 50 88 8 160 8C228 8 268 46 276 100C278 118 274 126 280 138C288 156 306 172 308 184C308 194 292 196 286 200C284 208 290 212 288 220L278 229C288 236 288 246 278 254C282 268 276 282 260 286C238 292 214 288 204 298C198 312 198 330 200 345Z';
const SKULL = 'M42 124C48 60 98 28 160 28C218 28 252 62 256 106C256 130 240 146 208 152C162 160 132 184 96 178C58 170 40 152 42 124Z';
const JAW = 'M128 208C150 214 200 226 270 232C284 236 288 246 278 254C282 268 276 282 260 286C238 292 214 288 200 294C166 286 138 254 128 208Z';
const PICTURE = `<path d="${JAW}" fill="#4a0f22"/><path d="M176 196C210 190 262 200 282 222L272 262H188Z" fill="#4a0f22"/><path d="${HEAD}" fill="#dd8464"/><path d="${HEAD}" fill="#f2b48e" transform="translate(6 5) scale(.965 .98)"/>
  <path d="${SKULL}" fill="#4f1a3c"/><path d="${SKULL}" fill="#74274f" transform="translate(6 5) scale(.96)"/><path d="M196 196C240 194 266 200 276 218L250 220L196 214Z" fill="#a63a55"/>${[212, 226, 240, 254].map((x) => `<rect x="${x}" y="211" width="12" height="13" rx="3" fill="#fffdf7"/>`).join('')}`;
const NOSE = `<path d="M8 150C20 90 70 30 128 24C160 60 176 110 194 140C196 158 180 164 160 162H20Z" fill="#4f1a3c"/>${[[58, 60, 52], [92, 44, 84], [126, 34, 112]].map(([y, x, w]) => `<rect x="${x}" y="${y}" width="${w}" height="24" rx="12" fill="#f08a99"/>`).join('')}`;
const JAW_PICTURE = `<path d="${JAW}" fill="#dd8464"/><path d="M136 216C160 224 210 236 262 240C270 244 270 250 262 254C266 266 262 274 250 276C232 280 214 278 200 284C172 276 146 250 136 216Z" fill="#f2b48e"/><path d="M176 224C200 212 244 218 258 234L250 240C224 240 196 236 176 230Z" fill="#f2566f"/>${[228, 241, 254].map((x) => `<rect x="${x}" y="${226 + (x - 228) * 0.16}" width="11" height="13" rx="3" fill="#fffdf7"/>`).join('')}`;
const HAIR = 'M74 252C34 214 14 170 20 122C28 50 88 8 160 8C228 8 268 46 274 92C236 88 214 74 196 58C190 90 160 104 130 104C128 140 116 150 112 176C96 180 92 200 104 214C100 232 88 246 74 252Z';

/** A head from the side, open: the brain in its room, eye, nose, mouth with a jaw that moves, throat. */
export function headView(upright: boolean): BodyView {
  const group = new THREE.Group(), parts: Partial<Record<Organ, OrganPart>> = {};
  const wide = 320 * K, sheetAt = (inside: string, z: number) => place(sheet(inside, 320, 345, wide, { pixels: 900 }), ...middle, z);
  const middle = [(160 - 158) * K, TOP - 172.5 * K] as const;
  group.add(sheetAt(PICTURE, 0));

  const dye = (m: Sheet['material'], s: OrganState, light = 0.45) => {
    const c = mergeColour(s.heat >= 0 ? '#ff3a1f' : '#2f8dff');
    m.surface.tint.value.set(c.r, c.g, c.b, 0.6 * Math.abs(s.heat));
    m.surface.glow.value = light * s.lit;
    m.surface.wrinkle.value = s.fold;
  };
  // The jaw turns around the joint in front of the ear.
  const joint = place(new THREE.Group(), ...at(132, 212), 0.16), jaw = sheetAt(JAW_PICTURE, 0), mouthLight = place(glow('#ffe9a0', 2.6), ...at(236, 232), 0.3);
  jaw.position.x -= joint.position.x;
  jaw.position.y -= joint.position.y;
  joint.add(jaw);
  group.add(joint, mouthLight);
  const [mx, my] = at(238, 236);
  parts.mouth = {
    group: joint, x: mx, y: my, r: 0.8,
    draw(s, u) {
      joint.rotation.z = -0.36 * Math.max(0, s.open) + 0.03 * Math.max(0, -s.open) - 0.05 * s.shake - 0.012 * Math.sin(u * 1.4) - 0.02;
      dye(jaw.material, s, 0.25);
      mouthLight.visible = s.lit > 0.02;
      mouthLight.material.opacity = 0.45 * s.lit;
    },
  };

  const pink = roundish('#a63a55', '#f08a99', '#ffc4c4'), dark = roundish('#33091c', '#4a0f22', '#5c1a30'), gold = roundish('#b87a12', '#ffc933', '#fff0a6'), blood = roundish('#8c1626', '#e23d3c', '#ff8f7d');
  const cords = (id: Organ, lines: Spot[][], width: number, picture: HTMLCanvasElement, where: Spot, z: number, hollow = false) => {
    const paths = lines.map((l) => new Path(l.map(([x, y]) => at(x, y)))), all = paths.map((p) => new Cord(p, width, picture)), holes = hollow ? paths.map((p) => new Cord(p, width * 0.55, dark, 48, 0)) : [];
    const holder = place(new THREE.Group(), 0, 0, z), [x, y] = at(...where), light = place(glow('#ffe45a', 2.4), x, y, 0.05);
    all.forEach((c) => holder.add(c.group));
    holes.forEach((c) => {
      c.group.position.z = 0.02;
      holder.add(c.group);
    });
    holder.add(light);
    group.add(holder);
    parts[id] = {
      group: holder, x, y, r: 0.8,
      draw(s, u) {
        const near = (k: number) => Math.exp(-(((k - 0.55) / 0.22) ** 2));
        const thick = (k: number) => (1 + 0.8 * Math.max(0, s.size) + 0.5 * Math.min(0, s.size)) * (1 + 0.05 * Math.sin(k * 16 - u * 4));
        const aside = (k: number) => 0.07 * s.shake * Math.sin(k * 14);
        for (const c of all) {
          c.lay(hollow ? (k) => 1 + 0.25 * Math.max(0, s.open) * near(k) + 0.2 * s.size * near(k) : thick, aside);
          dye(c.strip.material, s, 0.5);
        }
        for (const c of holes) c.lay((k) => Math.max(0.05, 1 + (0.7 * Math.max(0, s.open) + 1.0 * Math.min(0, s.open) + 0.85 * s.size) * near(k) + 0.05 * Math.sin(u * 1.7)), aside);
        light.visible = s.lit > 0.02;
        light.material.opacity = 0.55 * s.lit;
      },
    };
  };
  cords('throat', [[[196, 226], [184, 246], [170, 284], [164, 352]]], 0.8, pink, [172, 280], 0.24, true);
  cords('vessel', [[[132, 352], [136, 276], [152, 196], [206, 160], [262, 122], [254, 58], [196, 22], [120, 26], [58, 66]]], 0.2, blood, [236, 44], 0.42);
  cords('nerve', [[[150, 150], [116, 190], [98, 240], [108, 352]], [[246, 134], [206, 128], [160, 120]], [[236, 180], [200, 160], [156, 140]], [[222, 208], [184, 186], [140, 160]]], 0.1, gold, [104, 226], 0.5);
  const add = (id: Organ, picture: Spot, size: number, z: number, turn = 0) => {
    const p = organ(id, ...at(...picture), size, z, turn);
    group.add(p.group);
    parts[id] = p;
  };
  add('brain', [146, 98], 3.75, 0.3);
  add('eye', [250, 134], 1.35, 0.62);
  add('ear', [118, 214], 1.25, 0.3);
  const [nx, ny] = at(252, 184), nose = place(sheet(NOSE, 200, 200, 1.75), nx, ny, 0.14), noseLight = place(glow('#ffe9a0', 2.4), nx, ny, 0.2);
  group.add(nose, noseLight);
  parts.nose = {
    group: nose, x: nx, y: ny, r: 0.75,
    draw(s, u) {
      nose.scale.set(1 + 0.2 * s.size, (1 + 0.4 * s.size + 0.35 * s.open) * (1 + 0.02 * Math.sin(u * 1.7)), 1);
      nose.position.x = nx + 0.08 * s.shake;
      nose.rotation.z = 0.08 * s.shake;
      dye(nose.material, s);
      noseLight.visible = s.lit > 0.02;
      noseLight.material.opacity = 0.5 * s.lit;
    },
  };
  const cover = `<path d="${FACE}" fill="#dd8464"/><path d="${FACE}" fill="#f4b792" transform="translate(6 5) scale(.965 .98)"/><path d="${HAIR}" fill="#5d3320"/><path d="${HAIR}" fill="#7f4a2c" transform="translate(5 5) scale(.95)"/>
    <ellipse cx="248" cy="134" rx="9" ry="13" fill="#3a1330"/><path d="M232 112C242 102 256 104 264 110" fill="none" stroke="#5d3320" stroke-width="7" stroke-linecap="round"/><path d="M250 230C262 234 274 232 282 226" fill="none" stroke="#a63a55" stroke-width="7" stroke-linecap="round"/>`;
  return {
    group, parts, cover: sheetAt(cover, 0.75), order: [], whole: { x: 0.15, y: 3.0, w: 6.7, h: 6.5 }, board: { x: 0, y: 3.15, w: 8.8, h: 7.6 },
    tags: { brain: [-2.6, 6.0], eye: [3.0, 4.7], ear: [-2.55, 2.2], nose: [3.35, upright ? 1.75 : 3.35], mouth: upright ? [2.2, 0.45] : [3.2, 1.7], throat: upright ? [-1.7, 0.45] : [1.9, 0.5], nerve: [-2.4, 1.35], vessel: [2.7, upright ? 6.5 : 5.85] },
    aside: [[2.75, 0.85], [-2.75, 0.9], [-3.2, 3.3]],
    route: (from, to) => {
      const front = ['nose', 'mouth'], down = ['lungs', 'stomach', 'gut', 'heart', 'diaphragm'];
      if (front.includes(from) && down.includes(to)) return [at(190, 236), at(170, 290)];
      if (down.includes(from) && front.includes(to)) return [at(170, 290), at(190, 236)];
      return null;
    },
  };
}
