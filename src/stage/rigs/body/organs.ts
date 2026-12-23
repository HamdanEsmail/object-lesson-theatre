import * as THREE from 'three';
import type { Organ } from '../../../../shared/rigs';
import { artSvg } from '../../paper';
import { type Sheet, glow, place, sheet } from '../cut';
import { mergeColour } from '../tints';
import { TAU } from '../../math';

/** What the moves have done to an organ. Everything is 0 at rest. */
export interface OrganState {
  /** -1 tight and small, 1 thick and big. */
  size: number;
  /** Trembling right now, -1 to 1. */
  shake: number;
  fold: number;
  /** -1 closed, 1 wide open. */
  open: number;
  /** -1 cold, 1 hot. */
  heat: number;
  /** Shines, 0 to 1. */
  lit: number;
}
export interface OrganPart {
  readonly group: THREE.Object3D;
  /** Where sparks and travellers arrive, and how much room the organ takes. */
  readonly x: number;
  readonly y: number;
  readonly r: number;
  /** Where things arrive when that is not the middle. */
  readonly port?: readonly [number, number];
  draw(s: OrganState, u: number): void;
}

const FLESH = '#f0ae86', BLUSH = '#dd8464';
const inner = (art: Parameters<typeof artSvg>[0]) => artSvg(art).replace(/^<svg[^>]*>|<\/svg>$/g, '');

const MOUTH = `<path d="M14 100C40 58 76 40 100 58C124 40 160 58 186 100C160 158 40 158 14 100Z" fill="#b5283c"/><path d="M26 100C50 70 80 62 100 72C120 62 150 70 174 100C150 144 50 144 26 100Z" fill="#e2566a"/>
  <path d="M44 100C70 80 130 80 156 100C134 132 66 132 44 100Z" fill="#4a0f22"/><path d="M62 92C80 84 120 84 138 92L134 100H66Z" fill="#fffdf7"/><path d="M70 118C84 104 116 104 130 118C116 128 84 128 70 118Z" fill="#f78fa7"/>`;
const THROAT = `<path d="M42 6H158V194H42Z" fill="#b5566a"/><path d="M50 6H150V194H50Z" fill="#f2b3b0"/><path d="M68 6H132V194H68Z" fill="#5c1a38"/>
  ${[20, 56, 92, 128, 164].map((y) => `<path d="M46 ${y}H70V${y + 18}H46ZM130 ${y}H154V${y + 18}H130Z" fill="#ffe2d4"/>`).join('')}`;
const LEG = `<path d="M70 6H130C132 60 124 96 126 140C150 150 168 160 168 178C168 190 160 194 150 194H80C68 194 66 184 70 168C76 120 66 60 70 6Z" fill="${BLUSH}"/><path d="M80 6H120C122 60 114 100 116 146C142 156 156 166 156 176C156 184 150 184 144 184H88C78 184 78 176 80 166C86 120 76 60 80 6Z" fill="${FLESH}"/>`;
/** Two flaps of a door, for what can open and close. */
const LID = `<path d="M8 100C44 38 156 38 192 100Z" fill="${BLUSH}"/><path d="M20 100C56 50 144 50 180 100Z" fill="${FLESH}"/>`;

const PICTURE: Record<Organ, string> = {
  brain: inner('brain'), eye: inner('eye'), ear: inner('ear'), nose: inner('nose'), mouth: MOUTH, throat: THROAT, lungs: inner('lungs'), heart: inner('heart'), stomach: inner('stomach'), gut: inner('gut'),
  diaphragm: '', nerve: inner('nerve'), vessel: inner('vessel'), muscle: inner('muscle'), skin: inner('skin'), hand: inner('hand'), finger: inner('finger'), leg: LEG,
};

/** What the organ does by itself all the time: scale at second u. */
const LIFE: Partial<Record<Organ, (u: number) => number>> = {
  heart: (u) => 1 + 0.07 * Math.max(0, Math.sin(u * 6.6)) ** 3 + 0.04 * Math.max(0, Math.sin(u * 6.6 - 1.1)) ** 3,
  lungs: (u) => 1 + 0.045 * Math.sin(u * 1.7),
  stomach: (u) => 1 + 0.02 * Math.sin(u * 1.3), gut: (u) => 1 + 0.015 * Math.sin(u * 1.1 + 1),
};

const dye = (part: Sheet, s: OrganState, share = 0.62): void => {
  const c = mergeColour(s.heat >= 0 ? '#ff3a1f' : '#2f8dff'), { tint, glow: shine, wrinkle } = part.material.surface;
  tint.value.set(c.r, c.g, c.b, Math.abs(s.heat) * share);
  shine.value = 0.42 * s.lit + 0.16 * Math.max(0, s.heat);
  wrinkle.value = s.fold;
};

/** An organ as a sheet of its own: it can get tight, thick, wrinkled, hot, cold, and can open and close. */
export function organ(id: Organ, x: number, y: number, wide: number, z = 0.3, turn = 0): OrganPart {
  const group = place(new THREE.Group(), x, y, z, turn), part = sheet(PICTURE[id], 200, 200, wide), halo = glow('#ffe9a0', wide * 1.9);
  halo.position.z = -0.12;
  group.add(halo, part);
  const lids: Sheet[] = [];
  if (id === 'eye') {
    for (const side of [1, -1]) {
      const lid = sheet(LID, 200, 200, wide * 0.99, { rim: 2 });
      lid.geometry.translate(0, 0, 0);
      lid.position.z = 0.05;
      lid.scale.y = side;
      lids.push(lid);
      group.add(lid);
    }
  }
  const flaps: Sheet[] = [];
  if (id === 'throat') {
    for (const side of [1, -1]) {
      const flap = sheet('<path d="M0 14C90 20 190 60 200 100C190 140 90 180 0 186Z" fill="#e2566a"/>', 200, 200, wide * 0.34, { rim: 3 });
      flap.geometry.translate(wide * 0.17, 0, 0);
      place(flap, -side * wide * 0.18, wide * 0.12, 0.06);
      flap.scale.x = side;
      flaps.push(flap);
      group.add(flap);
    }
  }
  const life = LIFE[id];
  return {
    group, x, y, r: wide / 2,
    draw(s, u) {
      const big = s.size > 0 ? 1 + 0.34 * s.size : 1 + 0.36 * s.size, k = big * (life?.(u) ?? 1);
      let wideK = 1, highK = 1;
      if (id === 'mouth') highK = s.open >= 0 ? 0.62 + 0.75 * s.open : 0.62 + 0.4 * s.open;
      else if (!lids.length && !flaps.length) wideK = 1 + 0.24 * s.open;
      group.position.x = x + 0.09 * wide * s.shake;
      group.rotation.z = turn + 0.09 * s.shake;
      group.scale.set(k * wideK, k * highK * (1 - 0.06 * Math.abs(s.shake)), k);
      dye(part, s);
      for (const [i, lid] of lids.entries()) {
        const shut = Math.max(0, -s.open) + (s.open > -0.5 && Math.sin(u * 1.9) > 0.985 ? 0.9 : 0);
        lid.visible = shut > 0.02;
        lid.scale.y = (i ? -1 : 1) * Math.min(1, shut);
        dye(lid, s, 0.4);
      }
      for (const [i, flap] of flaps.entries()) flap.scale.x = (i ? -1 : 1) * (0.22 - 0.14 * Math.max(0, s.open) + 0.36 * Math.max(0, -s.open));
      halo.visible = s.lit > 0.02;
      halo.material.opacity = 0.5 * s.lit * (0.9 + 0.1 * Math.sin(u * 5 * TAU * 0.2));
    },
  };
}
