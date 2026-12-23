import * as THREE from 'three';
import { textureOf } from './canvas';
import { TAU } from './math';
import type { World } from './world';

/** How far in front of the lens the cards hang. */
export const NEAR = 3;

/**
 * Something that hangs in front of the lens and keeps its place in the picture wherever the camera goes: the title, a
 * quote, a stamp. Places are shares of the picture, 0 to 1, y down.
 */
export interface CardPlace { x: number; y: number; w: number; tall?: number; k?: number; rz?: number; alpha?: number }
export class HudCard {
  private want: CardPlace = { x: 0.5, y: 0.5, w: 0.5 };
  readonly mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly ratio: number;
  constructor(private readonly world: World, picture: HTMLCanvasElement, order = 700) {
    this.ratio = picture.height / picture.width;
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthTest: false, depthWrite: false }));
    this.mesh.renderOrder = order;
    this.mesh.frustumCulled = false;
    world.camera.add(this.mesh);
    world.afterAim.add(this.place);
    this.mesh.visible = false;
    this.mesh.userData.leave = () => world.afterAim.delete(this.place);
  }
  /** `w` is a share of the width; the card gets smaller when it would be higher than `tall` (a share of the height). */
  set(o: CardPlace): void {
    this.want = o;
    this.mesh.visible = (o.k ?? 1) > 0.001 && (o.alpha ?? 1) > 0.005;
  }
  private readonly place = (): void => {
    const { mesh, world, want: o } = this;
    if (!mesh.visible) return;
    const k = o.k ?? 1, alpha = o.alpha ?? 1;
    const h = 2 * Math.tan((world.camera.fov / 720) * TAU) * NEAR, w = h * world.aspect;
    const wide = Math.min(o.w * w, ((o.tall ?? 0.9) * h) / this.ratio);
    mesh.scale.set(wide * k, wide * this.ratio * k, 1);
    mesh.position.set((o.x - 0.5) * w, (0.5 - o.y) * h, -NEAR);
    mesh.rotation.z = o.rz ?? 0;
    mesh.material.opacity = alpha;
  };
  hide(): void {
    this.mesh.visible = false;
  }
  dispose(): void {
    this.world.afterAim.delete(this.place);
    this.mesh.removeFromParent();
    this.mesh.geometry.dispose();
    this.mesh.material.map?.dispose();
    this.mesh.material.dispose();
  }
}
