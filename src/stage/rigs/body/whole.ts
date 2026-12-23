import * as THREE from 'three';
import type { Organ } from '../../../../shared/rigs';
import { Cord, Path, type Spot, roundish } from '../cord';
import { place, sheet } from '../cut';
import { type OrganPart, organ } from './organs';
import type { BodyView } from './view';

const K = 6.5 / 520, TOP = 6.6;
const at = (x: number, y: number): Spot => [(x - 110) * K, TOP - y * K];
const ARMS = 'M66 146C40 150 28 200 24 250C20 280 12 296 10 312L34 318C46 280 58 240 72 200ZM154 146C180 150 192 200 196 250C200 280 208 296 210 312L186 318C174 280 162 240 148 200Z';
const TRUNK = 'M92 112H128V134C150 138 162 146 160 176C156 220 158 260 162 330H58C62 260 64 220 60 176C58 146 70 138 92 134Z';
const PERSON = `<path d="${ARMS}" fill="#dd8464"/><path d="${ARMS}" fill="#f2b48e" transform="translate(2 4) scale(.98 .985)"/><path d="${TRUNK}" fill="#dd8464"/><path d="${TRUNK}" fill="#f2b48e" transform="translate(4 3) scale(.96 .99)"/>
  <path d="M110 4C146 4 168 30 166 64C164 98 140 122 110 122C80 122 56 98 54 64C52 30 74 4 110 4Z" fill="#dd8464"/><path d="M110 10C142 10 162 34 160 64C158 94 136 115 110 115C84 115 62 94 60 64C58 34 78 10 110 10Z" fill="#f2b48e"/>
  <path d="M110 14C138 14 154 32 152 56C146 70 74 70 68 56C66 32 82 14 110 14Z" fill="#74274f"/><path d="M78 146H142C150 200 146 260 150 318H70C74 260 70 200 78 146Z" fill="#4f1a3c"/><path d="M82 150H138C146 200 142 260 146 314H74C78 260 74 200 82 150Z" fill="#74274f"/><path d="M58 318H162L166 356H54Z" fill="#2567b8"/><path d="M60 318H160L162 350H58Z" fill="#3b91dd"/>`;

/** A whole paper person with everything in its place, for ways that go through the whole body. */
export function wholeView(): BodyView {
  const group = new THREE.Group(), parts: Partial<Record<Organ, OrganPart>> = {}, extra: OrganPart[] = [];
  const add = (id: Organ, x: number, y: number, wide: number, z = 0.3, turn = 0) => {
    const p = organ(id, ...at(x, y), wide, z, turn);
    group.add(p.group);
    if (parts[id]) extra.push(p);
    parts[id] ??= p;
    return p;
  };
  const body = place(sheet(PERSON, 220, 360, 220 * K, { pixels: 1000 }), 0, TOP - 180 * K, 0);
  add('leg', 84, 428, 1.95, -0.08);
  const other = add('leg', 136, 428, 1.95, -0.08);
  other.group.scale.x = -1;
  group.add(body);
  add('brain', 110, 42, 1.02);
  add('eye', 126, 80, 0.36, 0.25);
  add('eye', 94, 80, 0.36, 0.25);
  add('nose', 110, 88, 0.26, 0.2);
  add('mouth', 110, 104, 0.42, 0.2);
  add('ear', 166, 72, 0.4, -0.05);
  add('throat', 110, 134, 0.46, 0.2);
  add('lungs', 110, 182, 0.96, 0.25);
  add('heart', 113, 188, 0.42, 0.36);
  add('stomach', 116, 242, 0.62, 0.3);
  add('gut', 110, 288, 0.86, 0.25);
  add('muscle', 44, 206, 0.62, 0.15, 1.35);
  add('hand', 200, 330, 0.62, 0.2, Math.PI - 0.15);
  add('hand', 20, 330, 0.62, 0.2, Math.PI + 0.15);
  add('finger', 22, 348, 0.22, 0.4, Math.PI);
  const cords = (id: Organ, lines: Spot[][], width: number, picture: HTMLCanvasElement, where: Spot, z: number) => {
    const all = lines.map((l) => new Cord(new Path(l.map(([x, y]) => at(x, y))), width, picture)), [x, y] = at(...where);
    all.forEach((c) => {
      c.group.position.z = z;
      group.add(c.group);
    });
    parts[id] = {
      group, x, y, r: 0.4,
      draw(s, u) {
        for (const c of all) {
          c.lay((k) => (1 + 0.7 * s.size) * (1 + 0.08 * Math.sin(k * 16 - u * 4)), (k) => 0.04 * s.shake * Math.sin(k * 14));
          c.strip.material.surface.glow.value = 0.6 * s.lit;
        }
      },
    };
  };
  cords('nerve', [[[110, 70], [110, 140], [110, 300]], [[110, 150], [60, 170], [38, 240], [22, 312]], [[110, 150], [160, 170], [182, 240], [198, 312]], [[110, 300], [88, 360], [84, 480]], [[110, 300], [132, 360], [136, 480]]], 0.055, roundish('#b87a12', '#ffc933', '#fff0a6'), [46, 232], 0.18);
  cords('vessel', [[[113, 190], [150, 172], [174, 236], [192, 306]], [[113, 190], [104, 260], [92, 340], [90, 470]]], 0.06, roundish('#8c1626', '#e23d3c', '#ff8f7d'), [172, 232], 0.2);
  const [dx, dy] = at(110, 218);
  parts.diaphragm = organ('diaphragm', dx, dy, 0.9, 0.42);
  const muscle = place(sheet('<path d="M6 80C40 10 160 10 194 80C160 46 40 46 6 80Z" fill="#b52f3f"/><path d="M20 66C54 22 146 22 180 66C146 40 54 40 20 66Z" fill="#ff8f78"/>', 200, 90, 0.95, { rim: 2 }), 0, 0, 0);
  parts.diaphragm.group.add(muscle);
  group.add(parts.diaphragm.group);
  const eye = parts.eye!, one = eye.draw.bind(eye);
  eye.draw = (s, u) => {
    one(s, u);
    for (const p of extra) p.draw(p.r === eye.r ? s : { size: 0, shake: 0, fold: 0, open: 0, heat: 0, lit: 0 }, u);
    other.group.scale.x = -1;
  };
  const cover = `<path d="${ARMS}" fill="#f2b48e"/><path d="${TRUNK}" fill="#e0a32c"/><path d="M96 130C104 142 116 142 124 130C148 138 158 146 156 176C152 220 154 260 158 326H62C66 260 68 220 64 176C62 146 72 138 96 130Z" fill="#ffc93a"/><path d="M110 4C146 4 168 30 166 64C164 98 140 122 110 122C80 122 56 98 54 64C52 30 74 4 110 4Z" fill="#dd8464"/><path d="M110 10C142 10 162 34 160 64C158 94 136 115 110 115C84 115 62 94 60 64C58 34 78 10 110 10Z" fill="#f4b792"/>
    <path d="M54 66C44 20 80 -2 116 2C156 4 174 30 166 66C160 44 144 34 130 32C104 46 74 40 54 66Z" fill="#5d3320"/><ellipse cx="94" cy="74" rx="6" ry="9" fill="#3a1330"/><ellipse cx="126" cy="74" rx="6" ry="9" fill="#3a1330"/><path d="M94 96C102 104 118 104 126 96" fill="none" stroke="#a63a55" stroke-width="6" stroke-linecap="round"/><path d="M58 318H162L166 356H54Z" fill="#2567b8"/>`;
  return {
    group, parts, cover: place(sheet(cover, 220, 360, 220 * K, { pixels: 900 }), 0, TOP - 180 * K, 0.6), order: [],
    whole: { x: 0, y: 3.35, w: 4.6, h: 6.9 }, board: { x: 0, y: 3.4, w: 6.6, h: 7.6 },
    tags: {
      brain: [1.35, 6.2], eye: [1.35, 5.6], ear: [1.5, 5.4], nose: [-1.35, 5.5], mouth: [1.3, 5.2], throat: [-1.2, 5.0], lungs: [1.5, 4.45], heart: [1.5, 4.15], stomach: [1.55, 3.6], gut: [1.6, 3.0], diaphragm: [-1.6, 3.9],
      nerve: [-1.75, 3.5], vessel: [1.75, 3.5], muscle: [-1.7, 4.2], hand: [1.9, 2.2], finger: [-1.9, 1.9], leg: [-1.5, 0.9],
    },
    aside: [[-1.75, 1.2], [1.75, 1.0]],
    route: (from, to) => {
      const high = ['brain', 'nose', 'mouth', 'eye', 'ear'];
      const limbs: Partial<Record<Organ, Spot[]>> = { hand: [at(160, 165), at(184, 240)], vessel: [at(158, 165)], muscle: [at(66, 165)], finger: [at(66, 165), at(38, 240)], nerve: [at(66, 165)], leg: [at(110, 300)] };
      const neck = high.includes(from) !== high.includes(to) ? [at(110, 128)] : [];
      return neck.length || limbs[from] || limbs[to] ? [...(limbs[from] ?? []).toReversed(), ...neck, ...(limbs[to] ?? [])] : null;
    },
  };
}
