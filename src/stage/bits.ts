import * as THREE from 'three';
import { halo, heart, oval, painted, rimmed, shade, star, textureOf } from './canvas';
import { TAU } from './math';
import { plainPaper } from './paper-material';
import { tearPicture } from './puppet/garments';

/** Small things in numbers: drops, puffs of smoke, sparkles, hearts. One draw call for each kind that is in the picture. */
export type Bit = 'drop' | 'blob' | 'puff' | 'spark' | 'star' | 'heart' | 'flake' | 'shard' | 'pool' | 'halo' | 'ice' | 'dash' | 'cloud' | 'smoke' | 'flame' | 'bang' | 'cage' | 'foam' | 'bag';
export interface BitLook {
  /** Width in shares of the height. */
  wide?: number;
  colour?: string;
  /** Lies on the floor. */
  flat?: boolean;
}
/** Light and smoke have no edge that one could cut out of paper. */
const SOFT: Partial<Record<Bit, THREE.Blending>> = { puff: THREE.NormalBlending, spark: THREE.AdditiveBlending, halo: THREE.AdditiveBlending, ice: THREE.NormalBlending, bag: THREE.NormalBlending, foam: THREE.NormalBlending, dash: THREE.NormalBlending, smoke: THREE.NormalBlending, flame: THREE.NormalBlending };
const MOST = 90;

const cloud = (shadow: string) => rimmed(160, 128, (g) => {
  g.fillStyle = shade(g, [0, 12, 0, 112], [[0, '#ffffff'], [0.55, '#f1ecf6'], [1, shadow]]);
  for (const [x, y, r] of [[44, 78, 26], [74, 52, 34], [110, 66, 28], [80, 82, 30], [122, 86, 20]] as const) {
    oval(g, x, y, r, r);
    g.fill();
  }
}, 5);
const PICTURES: Record<Bit, () => HTMLCanvasElement> = {
  drop: () => tearPicture(),
  /** A drop that takes any colour. */
  blob: () => tearPicture('#ffffff', '#c9c4cc'),
  puff: () => painted(128, 128, (g) => {
    g.fillStyle = halo(g, 64, 64, 4, 62, [[0, 'rgba(255,252,246,.55)'], [0.5, 'rgba(236,228,236,.30)'], [1, 'rgba(220,210,226,0)']]);
    g.fillRect(0, 0, 128, 128);
  }),
  cloud: () => cloud('#b9aecb'),
  /** The same, but light grey in the darkest room. */
  smoke: () => cloud('#d3cedb'),
  flame: () => rimmed(128, 192, (g) => {
    for (const [k, colour] of [[1, '#ff8a1e'], [0.7, '#ffc531'], [0.4, '#fff6cf']] as const) {
      g.fillStyle = colour;
      g.beginPath();
      g.moveTo(64, 178 - 160 * k);
      g.bezierCurveTo(64 + 14 * k, 178 - 112 * k, 64 + 54 * k, 178 - 84 * k, 64 + 50 * k, 178 - 42 * k);
      g.bezierCurveTo(64 + 46 * k, 178 + 6 * k, 64 - 46 * k, 178 + 6 * k, 64 - 50 * k, 178 - 42 * k);
      g.bezierCurveTo(64 - 52 * k, 178 - 78 * k, 64 - 14 * k, 178 - 104 * k, 64, 178 - 160 * k);
      g.fill();
    }
  }, 6),
  /** Where a hand has landed: a jagged star out of a comic. */
  bang: () => rimmed(320, 320, (g) => {
    g.translate(160, 160);
    for (const [far, colour] of [[142, '#e3203c'], [112, '#ffd23f'], [66, '#fffdf0']] as const) {
      g.fillStyle = colour;
      g.beginPath();
      for (let i = 0; i < 22; i++) {
        const a = (i / 22) * TAU, r = far * (i % 2 ? 0.62 : 0.86 + 0.14 * Math.sin(i * 2.7));
        g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    }
  }, 8),
  /** Whoever is arrested gets it over the head. */
  cage: () => rimmed(420, 420, (g) => {
    const iron = shade(g, [0, 0, 420, 0], [[0, '#5b6b80'], [0.5, '#93a5ba'], [1, '#4a586c']]);
    g.strokeStyle = iron;
    g.lineCap = 'round';
    g.lineWidth = 15;
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      g.moveTo(40 + i * 68, 60);
      g.lineTo(40 + i * 68, 372);
      g.stroke();
    }
    g.lineWidth = 26;
    for (const y of [52, 380]) {
      g.beginPath();
      g.moveTo(28, y);
      g.lineTo(392, y);
      g.stroke();
    }
    g.lineWidth = 12;
    g.beginPath();
    g.arc(210, 32, 17, 0, TAU);
    g.stroke();
  }, 6),
  spark: () => painted(96, 96, (g) => {
    g.translate(48, 48);
    g.fillStyle = '#fffbe0';
    star(g, 44, 4, 0.18);
    g.fill();
    g.fillStyle = 'rgba(255,240,170,.8)';
    oval(g, 0, 0, 9, 9);
    g.fill();
  }),
  star: () => rimmed(128, 128, (g) => {
    g.translate(64, 66);
    g.fillStyle = shade(g, [0, -50, 0, 50], [[0, '#ffe45c'], [1, '#f2a21b']]);
    star(g, 48);
    g.fill();
  }, 6),
  heart: () => rimmed(128, 128, (g) => {
    g.translate(64, 64);
    g.fillStyle = '#ff3f6e';
    heart(g, 46);
    g.fill();
  }, 6),
  flake: () => rimmed(96, 96, (g) => {
    g.translate(48, 48);
    g.strokeStyle = '#9fdcff';
    g.lineWidth = 7;
    g.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      g.rotate(TAU / 6);
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(0, 36);
      g.moveTo(-10, 32);
      g.lineTo(0, 20);
      g.lineTo(10, 32);
      g.stroke();
    }
  }, 4),
  shard: () => painted(64, 64, (g) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (const [x, y] of [[6, 10], [58, 24], [36, 60]] as const) g.lineTo(x, y);
    g.fill();
  }),
  pool: () => painted(256, 256, (g) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * TAU, r = 104 + 12 * Math.sin(a * 5) + 8 * Math.sin(a * 3 + 1);
      g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r);
    }
    g.fill();
    g.fillStyle = 'rgba(190,190,210,.45)';
    oval(g, 128, 140, 78, 66);
    g.fill();
  }),
  halo: () => painted(128, 128, (g) => {
    g.fillStyle = halo(g, 64, 64, 2, 63, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(0, 0, 128, 128);
  }),
  ice: () => painted(256, 256, (g) => {
    g.fillStyle = shade(g, [20, 10, 236, 246], [[0, 'rgba(225,248,255,.62)'], [0.5, 'rgba(150,215,250,.34)'], [1, 'rgba(190,235,255,.55)']]);
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 9;
    g.beginPath();
    for (const [x, y] of [[22, 14], [228, 8], [248, 60], [240, 244], [12, 248], [6, 70]] as const) g.lineTo(x, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.lineWidth = 13;
    g.strokeStyle = 'rgba(255,255,255,.6)';
    g.beginPath();
    g.moveTo(44, 90);
    g.lineTo(104, 34);
    g.moveTo(48, 142);
    g.lineTo(80, 112);
    g.stroke();
  }),
  /** One bubble of foam, a little ball of paper. */
  foam: () => rimmed(96, 96, (g) => {
    g.fillStyle = halo(g, 38, 34, 4, 48, [[0, '#ffffff'], [0.6, '#f1f6fc'], [1, '#bccbe0']]);
    oval(g, 48, 48, 38, 38);
    g.fill();
  }, 4),
  /** A clear bag with its zip shut: folds and shine, and whatever is inside stays to be seen. */
  bag: () => painted(384, 384, (g) => {
    g.beginPath();
    g.moveTo(26, 30);
    g.lineTo(358, 30);
    g.bezierCurveTo(372, 130, 366, 260, 360, 352);
    g.bezierCurveTo(250, 376, 130, 374, 24, 352);
    g.bezierCurveTo(16, 250, 14, 120, 26, 30);
    g.fillStyle = shade(g, [20, 20, 360, 360], [[0, 'rgba(236,248,255,.36)'], [0.5, 'rgba(200,228,246,.16)'], [1, 'rgba(226,242,255,.34)']]);
    g.strokeStyle = 'rgba(255,255,255,.95)';
    g.lineWidth = 9;
    g.fill();
    g.stroke();
    g.lineCap = 'round';
    for (const [x, y, dx, dy, w, a] of [[52, 96, 12, 200, 13, 0.6], [84, 110, 8, 110, 7, 0.5], [330, 120, -16, 180, 9, 0.45], [60, 330, 60, -26, 6, 0.5], [322, 332, -70, -30, 6, 0.5]] as const) {
      g.strokeStyle = `rgba(255,255,255,${a})`;
      g.lineWidth = w;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + dx * 0.2, y + dy * 0.5, x + dx, y + dy);
      g.stroke();
    }
    // the zip
    g.fillStyle = '#2a86dd';
    g.fillRect(20, 40, 344, 20);
    g.fillStyle = 'rgba(255,255,255,.75)';
    g.fillRect(20, 47, 344, 5);
  }),
  dash: () => painted(256, 16, (g) => {
    g.fillStyle = shade(g, [0, 0, 256, 0], [[0, 'rgba(255,255,255,0)'], [0.4, 'rgba(255,255,255,.9)'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(0, 4, 256, 8);
  }),
};

export class Bits {
  readonly group = new THREE.Group();
  private readonly kinds = new Map<Bit, THREE.InstancedMesh>();
  private readonly dummy = new THREE.Object3D();
  private readonly tone = new THREE.Color();

  constructor() {
    for (const kind of Object.keys(PICTURES) as Bit[]) {
      const map = textureOf(PICTURES[kind]());
      const soft = SOFT[kind];
      const material = soft === undefined ? plainPaper(map) : new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: soft });
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, MOST);
      mesh.castShadow = soft === undefined && kind !== 'pool';
      mesh.frustumCulled = false;
      mesh.renderOrder = kind === 'halo' ? -1 : soft === undefined ? 7 : 12;
      mesh.count = 0;
      this.kinds.set(kind, mesh);
      this.group.add(mesh);
    }
  }
  clear(): void {
    for (const mesh of this.kinds.values()) mesh.count = 0;
  }
  add(kind: Bit, x: number, y: number, z: number, size: number, turn = 0, o: BitLook = {}): void {
    const mesh = this.kinds.get(kind)!;
    if (mesh.count >= MOST || size < 0.004) return;
    const { dummy } = this;
    dummy.position.set(x, y, z);
    dummy.rotation.set(o.flat ? -Math.PI / 2 : 0, 0, turn);
    dummy.scale.set(size * (o.wide ?? 1), size, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count, dummy.matrix);
    mesh.setColorAt(mesh.count++, this.tone.set(o.colour ?? '#ffffff'));
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
  }
}
