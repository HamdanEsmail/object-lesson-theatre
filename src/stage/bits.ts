import * as THREE from 'three';
import { halo, oval, painted, rimmed, shade, star, textureOf } from './canvas';
import { plainPaper } from './paper-material';
import { tearPicture } from './puppet/garments';

/** Small things in numbers: drops, puffs of smoke, sparkles, hearts. One draw call for each kind. */
export type Bit = 'drop' | 'puff' | 'spark' | 'star';
const MOST = 90;

const PICTURES: Record<Bit, () => HTMLCanvasElement> = {
  drop: tearPicture,
  puff: () => painted(128, 128, (g) => {
    g.fillStyle = halo(g, 64, 64, 4, 62, [[0, 'rgba(255,252,246,.55)'], [0.5, 'rgba(236,228,236,.30)'], [1, 'rgba(220,210,226,0)']]);
    g.fillRect(0, 0, 128, 128);
  }),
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
};

export class Bits {
  readonly group = new THREE.Group();
  private readonly kinds = new Map<Bit, THREE.InstancedMesh>();
  private readonly dummy = new THREE.Object3D();

  constructor() {
    for (const kind of Object.keys(PICTURES) as Bit[]) {
      const map = textureOf(PICTURES[kind]());
      const soft = kind === 'puff' || kind === 'spark';
      const material = soft
        ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: kind === 'spark' ? THREE.AdditiveBlending : THREE.NormalBlending })
        : plainPaper(map);
      const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), material, MOST);
      mesh.castShadow = !soft;
      mesh.frustumCulled = false;
      mesh.renderOrder = soft ? 12 : 7;
      mesh.count = 0;
      this.kinds.set(kind, mesh);
      this.group.add(mesh);
    }
  }
  clear(): void {
    for (const mesh of this.kinds.values()) mesh.count = 0;
  }
  add(kind: Bit, x: number, y: number, z: number, size: number, turn = 0): void {
    const mesh = this.kinds.get(kind)!;
    if (mesh.count >= MOST || size < 0.004) return;
    const { dummy } = this;
    dummy.position.set(x, y, z);
    dummy.rotation.z = turn;
    dummy.scale.setScalar(size);
    dummy.updateMatrix();
    mesh.setMatrixAt(mesh.count++, dummy.matrix);
    mesh.instanceMatrix.needsUpdate = true;
  }
}
