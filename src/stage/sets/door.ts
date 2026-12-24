import * as THREE from 'three';
import type { FilmKind, TimeOfDay } from '@shared/words';
import { type Ink, gold, halo, painted, rimmed, shade } from '../canvas';
import { fitFont } from '../cards';
import { SHOW } from '../fonts';
import { mix } from '../math';
import { type SetStuff, WALL_Z, at, boltPicture, flat, sky } from './kit';

/** Where somebody stands who is still behind the door, and how much room there is. */
export const DOORWAY = { x: 0, z: WALL_Z + 0.42, w: 2.5, h: 4.3 };
const LEAF_Z = WALL_Z + 0.95;

export interface Door {
  readonly group: THREE.Group;
  /** 0 shut, 1 wide open. */
  draw(open: number, storm: number): void;
}

/** What a place changes about its door. Two wings may have holes for the panes; the single leaf always has frosted glass. */
export interface DoorLook {
  wing?: () => HTMLCanvasElement;
  leaf?: { wood: [string, string, string]; words: [string, string] };
  casing?: string;
}

/** The door of the drama: two golden wings with a storm behind them, or frosted glass with a name on it. */
export function door(kind: FilmKind, { dress }: Pick<SetStuff, 'dress'>, look: DoorLook = {}): Door {
  const group = new THREE.Group(), soap = kind === 'soap', w = soap ? 3.3 : 2.9, h = soap ? 5.3 : 4.9;
  const night: TimeOfDay = dress.time === 'day' || dress.time === 'morning' ? 'evening' : dress.time;
  const behind = soap
    ? flat(sky({ ...dress, time: night, weather: dress.weather === 'clear' || dress.weather === 'snow' ? dress.weather : 'storm' }, 512, 820, false), w, { h, lit: false, shadow: false })
    : flat(hallway(), w, { h, lit: false, shadow: false });
  const bolt = at(flat(boltPicture(), 1.5, { lit: false, shadow: false }), 0.75, h * 0.68, WALL_Z + 0.16);
  group.add(at(behind, 0, h / 2, WALL_Z + 0.12), bolt);
  const wings = (soap ? [-1, 1] : [-1]).map((side) => {
    const hinge = new THREE.Group(), wide = soap ? w / 2 : w;
    const leaf = flat(soap ? (look.wing ?? goldenWing)() : glassDoor(look.leaf), wide, { h });
    if (!soap) Object.assign(leaf.material as THREE.Material, { transparent: true, alphaTest: 0, alphaToCoverage: false, depthWrite: false });
    leaf.castShadow = soap;
    leaf.position.x = (-side * wide) / 2;
    if (side > 0) leaf.scale.x = -1;
    hinge.add(leaf);
    at(hinge, (side * w) / 2, h / 2, LEAF_Z);
    group.add(hinge);
    return { hinge, side };
  });
  group.add(at(flat(casing(soap, look.casing), w + 1, { h: h + 0.5 }), 0, h / 2 + 0.25, LEAF_Z + 0.03));
  // the light that falls into the room
  const beam = flat(beamPicture(soap), 7.5, { h: 7, glow: true });
  beam.rotation.x = -Math.PI / 2;
  group.add(at(beam, 0, 0.03, LEAF_Z + 3.5));
  return {
    group,
    draw(open, storm) {
      for (const { hinge, side } of wings) hinge.rotation.y = side * mix(0, soap ? 1.95 : 1.8, open);
      (beam.material as THREE.MeshBasicMaterial).opacity = open * (soap ? 0.5 + storm * 0.5 : 0.75);
      beam.visible = open > 0.02;
      bolt.visible = soap && storm > 0.2;
      if (soap) (behind.material as THREE.MeshBasicMaterial).color.setScalar(1.15 + storm * 1.3);
    },
  };
}

const hallway = () => painted(300, 520, (g) => {
  g.fillStyle = halo(g, 150, 170, 10, 380, [[0, '#fffbe4'], [0.4, '#ffdf94'], [1, '#d08a3a']]);
  g.fillRect(0, 0, 300, 520);
});
const beamPicture = (cold: boolean) => painted(256, 256, (g) => {
  g.filter = 'blur(7px)';
  const tone = cold ? '190,180,255' : '255,214,130';
  g.fillStyle = shade(g, [0, 0, 0, 256], [[0, `rgba(${tone},.95)`], [1, `rgba(${tone},0)`]]);
  g.beginPath();
  for (const [x, y] of [[84, 0], [172, 0], [246, 250], [10, 250]] as const) g.lineTo(x, y);
  g.fill();
});
const panel = (g: Ink, x: number, y: number, w: number, h: number, colour: string | CanvasGradient) => {
  g.strokeStyle = colour;
  g.lineWidth = 9;
  g.strokeRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,255,255,.55)';
  g.lineWidth = 3;
  g.strokeRect(x + 8, y + 8, w - 16, h - 16);
};
const goldenWing = () => painted(330, 1060, (g) => {
  g.fillStyle = shade(g, [0, 0, 330, 0], [[0, '#8c1a3c'], [0.5, '#b8284e'], [1, '#7a1434']]);
  g.fillRect(0, 0, 330, 1060);
  const metal = gold(g, 0, 0, 330, 1060);
  for (const [y, h] of [[40, 300], [380, 260], [680, 340]] as const) panel(g, 40, y, 250, h, metal);
  g.fillStyle = metal;
  g.beginPath();
  g.arc(300, 560, 20, 0, 7);
  g.fill();
});
const OFFICE: NonNullable<DoorLook['leaf']> = { wood: ['#7a4322', '#8f5230', '#6a3819'], words: ['Private', 'Eye'] };
const glassDoor = ({ wood: [left, middle, right], words: [small, large] } = OFFICE) => painted(600, 1010, (g) => {
  g.fillStyle = 'rgba(255,238,196,.5)';
  g.fillRect(74, 74, 452, 560);
  g.fillStyle = 'rgba(255,255,255,.18)';
  for (let i = 0; i < 26; i++) g.fillRect(74 + i * 17.5, 74, 7, 560);
  g.fillStyle = shade(g, [0, 0, 600, 0], [[0, left], [0.5, middle], [1, right]]);
  g.beginPath();
  g.rect(0, 0, 600, 1010);
  g.rect(526, 74, -452, 560);
  g.fill('evenodd');
  panel(g, 86, 690, 428, 250, 'rgba(30,10,0,.6)');
  g.textAlign = 'center';
  g.fillStyle = '#2a1408';
  fitFont(g, small, SHOW, 96, 400);
  g.fillText(small, 300, 190);
  fitFont(g, large, SHOW, 150, 400);
  g.fillText(large, 300, 330);
  g.lineWidth = 7;
  g.strokeStyle = '#2a1408';
  g.beginPath();
  g.moveTo(170, 372);
  g.lineTo(430, 372);
  g.stroke();
  g.fillStyle = gold(g, 520, 640, 570, 700);
  g.beginPath();
  g.arc(556, 664, 24, 0, 7);
  g.fill();
});
const casing = (soap: boolean, colour?: string) => rimmed(520, 660, (g) => {
  g.fillStyle = colour ?? (soap ? gold(g, 0, 0, 520, 660) : '#4c2812');
  g.beginPath();
  g.rect(8, 8, 504, 660);
  g.rect(452, 62, -384, 620);
  g.fill('evenodd');
  g.strokeStyle = soap ? '#fff7e2' : 'rgba(255,210,150,.4)';
  g.lineWidth = 5;
  g.strokeRect(34, 34, 452, 700);
}, 6);
