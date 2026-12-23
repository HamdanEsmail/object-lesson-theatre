import * as THREE from 'three';
import type { Subject } from './camera';
import { hash, mix, ramp } from './math';
import { inLimelight, plainPaper } from './paper-material';
import type { Puppet } from './puppet/body';
import { ROOM } from './puppet/face';

const MANY = 46, dummy = new THREE.Object3D();

/**
 * The many small ones into which a body bursts. Those of an actor wear its face, all the same one: they blink, look and speak
 * together. They land on their feet and hop while they have something to say; those of a paper stay lying where they fell.
 */
export class Swarm {
  private readonly bodies: THREE.InstancedMesh;
  private readonly faces: THREE.InstancedMesh | null = null;
  /** How far to the left and right they come down. */
  private readonly reach: number;

  constructor(hang: <T extends THREE.Object3D>(o: T) => T, map: THREE.Texture, private readonly size: { width: number; height: number }, actor: Puppet | undefined, narrow: boolean) {
    const { width, height } = size;
    this.reach = narrow ? 2.2 : 5.6;
    this.bodies = hang(new THREE.InstancedMesh(new THREE.PlaneGeometry(width, height), inLimelight(plainPaper(map), true), MANY));
    this.bodies.castShadow = true;
    if (actor) {
      const { x, y, r } = actor.build.face, side = r * 2 * ROOM;
      this.faces = hang(new THREE.InstancedMesh(new THREE.PlaneGeometry(side, side).translate(x, y - height / 2, 0.05), actor.skin.material, MANY));
      this.faces.renderOrder = 3;
    }
    for (const m of this.meshes) m.frustumCulled = false;
  }
  private get meshes() {
    return this.faces ? [this.bodies, this.faces] : [this.bodies];
  }

  /** `q`: seconds since it burst. Up they go, out, some of them right at the audience, and down. */
  draw(q: number, u: number, from: { x: number; y: number; z: number }, amount: number, speaking: boolean): void {
    for (const m of this.meshes) m.visible = q > 0;
    if (q <= 0) return;
    const { faces, size, reach } = this, v = 1 - Math.exp(-q * 2.1);
    for (let i = 0; i < MANY; i++) {
      const a = Math.PI * (0.06 + 0.88 * hash(i + 3)), far = 2.2 + 3.6 * hash(i + 7);
      // an even row of places, a little shaken, so that nobody hides everybody else
      const place = ((i * 0.618034) % 1) * 2 - 1, deep = (i % 5) / 4, scale = (faces ? mix(0.3, 0.46, hash(i + 13)) : mix(0.2, 0.4, hash(i + 13))) * amount;
      const floor = faces ? (size.height / 2) * scale : 0.16;
      const high = from.y + size.height * 0.45 + Math.sin(a) * far * v * 1.05 - 2.1 * q * q * (0.35 + hash(i + 11));
      const down = high <= floor, hop = speaking ? 0.28 * Math.abs(Math.sin(u * 9 + i * 1.7)) : 0.12 * Math.abs(Math.sin(q * 9 + i)) * Math.exp(-q * 0.5);
      const settled = ramp(q, 0.5, 0.8);
      dummy.position.set(
        from.x + mix(Math.cos(a) * far * v * 1.25, place * reach + 0.3 * (hash(i + 9) - 0.5), faces ? settled : 0),
        down ? floor + hop : high,
        from.z + 0.011 * (i % 7) + (faces ? mix(1.5, -1.9, deep) : (hash(i + 5) - 0.25) * 3.4) * v,
      );
      dummy.rotation.z = !down ? (hash(i) - 0.5) * 7 * q * (faces ? 1 - settled : 1) : faces ? 0.1 * Math.sin(u * 4 + i) : (hash(i) - 0.5) * 0.6;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      for (const m of this.meshes) m.setMatrixAt(i, dummy.matrix);
    }
    for (const m of this.meshes) m.instanceMatrix.needsUpdate = true;
  }

  /** For the camera: not the one that is gone, but all of them. */
  subject(was: Subject): Subject {
    const high = this.size.height * 0.46;
    return { ...was, half: this.reach * 0.55, feet: 0, top: high + 1.1, faceX: was.x, faceY: high * 0.75, faceR: this.reach * 0.2 };
  }
}
