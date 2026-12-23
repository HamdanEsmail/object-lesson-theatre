import * as THREE from 'three';
import { clamp, TAU } from '../math';
import { inLimelight, plainPaper } from '../paper-material';
import { type Shoe, glove, shoe } from './hands';
import type { Build, Pose } from './pose';

const ALONG = 14, AROUND = 6;
const GLOVE = new THREE.PlaneGeometry(1, 1);
const SHOE = new THREE.PlaneGeometry(1, 0.625);
const LEG = new THREE.CylinderGeometry(1, 1, 1, 7);

interface Arm {
  tube: THREE.Mesh;
  points: Float32Array;
  normals: Float32Array;
  hand: THREE.Mesh;
  back: THREE.Mesh;
}

type Bend = (x: number, y: number, z: number) => { x: number; y: number; z: number };

/** Noodle arms with white gloves and legs with shoes. */
export class Limbs {
  readonly group = new THREE.Group();
  readonly grips: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly arms: Arm[];
  private readonly legs: { bone: THREE.Mesh; shoe: THREE.Mesh; sole: THREE.Mesh }[] = [];

  constructor(
    private readonly body: Build,
    private readonly o: { colour: string; thick: number; glove: number; shoe: Shoe; shoeColour: string; apart: number; middle: number },
  ) {
    const skin = inLimelight(new THREE.MeshLambertMaterial({ color: o.colour }));
    this.arms = [0, 1].map((side) => this.arm(skin, side));
    if (!body.legs) return;
    for (let i = 0; i < 2; i++) {
      const bone = new THREE.Mesh(LEG, skin);
      const foot = new THREE.Mesh(SHOE, inLimelight(plainPaper(shoe(o.shoe, o.shoeColour)), true));
      const sole = new THREE.Mesh(SHOE, plainPaper(shoe(o.shoe, o.shoeColour), 0xcfc5c0));
      sole.position.z = -0.04;
      foot.add(sole);
      bone.castShadow = foot.castShadow = true;
      this.legs.push({ bone, shoe: foot, sole });
      this.group.add(bone, foot);
    }
  }

  private arm(skin: THREE.Material, side: number): Arm {
    const geometry = new THREE.BufferGeometry();
    const points = new Float32Array((ALONG + 1) * AROUND * 3), normals = new Float32Array(points.length);
    const index: number[] = [];
    for (let i = 0; i < ALONG; i++) {
      for (let j = 0; j < AROUND; j++) {
        const a = i * AROUND + j, b = i * AROUND + ((j + 1) % AROUND);
        index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
      }
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(points, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
    geometry.setIndex(index);
    const tube = new THREE.Mesh(geometry, skin);
    tube.castShadow = tube.receiveShadow = true;
    const hand = new THREE.Mesh(GLOVE, inLimelight(plainPaper(glove('hang')), true));
    const back = new THREE.Mesh(GLOVE, plainPaper(glove('hang'), 0xd9d2cc));
    back.position.z = -0.05;
    hand.castShadow = true;
    hand.renderOrder = 6;
    hand.add(back, this.grips[side]!);
    tube.frustumCulled = hand.frustumCulled = back.frustumCulled = false;
    this.group.add(tube, hand);
    return { tube, points, normals, hand, back };
  }

  /** `crowd`: one of many. Hands and feet are small then, and go without shadow and thickness: a third of the cost of an actor. */
  draw(p: Pose, bend: Bend, crowd = false): void {
    for (const { tube, hand, back } of this.arms) {
      tube.castShadow = hand.castShadow = back.visible = !crowd;
    }
    for (const { bone, shoe, sole } of this.legs) bone.castShadow = shoe.castShadow = sole.visible = !crowd;
    this.arms.forEach((arm, side) => {
      arm.tube.visible = arm.hand.visible = p.arms > 0.05;
      if (arm.tube.visible) this.drawArm(arm, side as 0 | 1, p, bend);
    });
    this.legs.forEach((leg, i) => this.drawLeg(leg, i ? 1 : -1, p));
  }

  private drawArm(arm: Arm, side: 0 | 1, p: Pose, bend: Bend) {
    const s = side ? 1 : -1, hand = p.hands[side], { reach } = this.body;
    const shoulder = this.body.shoulders[side];
    const from = bend(shoulder.x - s * 0.05, shoulder.y, -0.01);
    const ax = from.x, ay = from.y, az = from.z;
    const to = bend(shoulder.x + (hand.x - shoulder.x) * p.arms, shoulder.y + (hand.y - shoulder.y) * p.arms, hand.z);
    const bx = to.x, by = to.y, bz = to.z;
    // the elbow: away from the body and a little down
    const dx = bx - ax, dy = by - ay, long = Math.hypot(dx, dy) || 0.01;
    const out = hand.elbow * reach * 0.62 * s;
    const slack = clamp(1 - long / (reach * 1.5));
    const ex = (ax + bx) / 2 + Math.abs(dy / long) * out + s * slack * 0.1;
    const ey = (ay + by) / 2 - Math.abs(dx / long) * Math.abs(out) - 0.06 - slack * 0.1;
    const ez = (az + bz) / 2 + 0.05;
    const thick = this.o.thick * (0.4 + 0.6 * p.arms);
    let k = 0;
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG, v = 1 - u, a = v * v, b = 2 * u * v, c = u * u;
      const x = a * ax + b * ex + c * bx, y = a * ay + b * ey + c * by, z = a * az + b * ez + c * (bz - 0.03);
      const tx = v * (ex - ax) + u * (bx - ex), ty = v * (ey - ay) + u * (by - ey), l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l, ny = tx / l;
      for (let j = 0; j < AROUND; j++) {
        const angle = (j / AROUND) * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
        arm.normals[k] = nx * cos;
        arm.points[k++] = x + nx * cos * thick;
        arm.normals[k] = ny * cos;
        arm.points[k++] = y + ny * cos * thick;
        arm.normals[k] = sin;
        arm.points[k++] = z + sin * thick;
      }
    }
    arm.tube.geometry.attributes.position!.needsUpdate = true;
    arm.tube.geometry.attributes.normal!.needsUpdate = true;
    const map = glove(hand.shape);
    const front = arm.hand.material as THREE.MeshLambertMaterial, back = arm.back.material as THREE.MeshLambertMaterial;
    if (front.map !== map) front.map = back.map = map;
    // a hanging glove points down by itself, all others follow the arm
    const along = Math.atan2(by - ey, bx - ex) - Math.PI / 2 + (hand.shape === 'hang' ? Math.PI : 0);
    const size = this.o.glove * hand.scale * (0.3 + 0.7 * p.arms);
    arm.hand.position.set(bx, by, bz);
    arm.hand.rotation.set(0, 0, along + hand.turn);
    arm.hand.scale.set(side ? -size : size, size, 1);
  }

  private drawLeg(leg: { bone: THREE.Mesh; shoe: THREE.Mesh }, s: number, p: Pose) {
    leg.bone.visible = leg.shoe.visible = p.legs > 0.05;
    if (!leg.bone.visible) return;
    const phase = p.step + (s > 0 ? Math.PI : 0);
    const lift = p.step ? Math.max(0, Math.sin(phase)) * 0.16 * p.stride : 0;
    const swing = p.step ? Math.cos(phase) * 0.17 * p.stride : 0;
    const x = this.o.middle + s * this.o.apart * (1 + p.squash * 0.4);
    const foot = x + swing + s * 0.02;
    const top = this.body.legs * p.legs + 0.1, long = Math.max(0.03, top - lift - 0.07);
    leg.bone.position.set((x + foot) / 2, lift + 0.07 + long / 2, -0.04);
    leg.bone.scale.set(0.05, long, 0.05);
    leg.bone.rotation.z = (x - foot) / Math.max(0.2, long);
    const size = 0.56;
    leg.shoe.position.set(foot + s * 0.07, lift + size * 0.22, 0.05);
    leg.shoe.scale.set(size * s, size, 1);
  }
}
