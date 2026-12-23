import * as THREE from 'three';
import { clamp, TAU } from '../math';
import { inLimelight, plainPaper } from '../paper-material';
import { type Shoe, glove, shoe } from './hands';
import type { Build, Pose } from './pose';

const ALONG = 14, AROUND = 6;
/** Corners of one arm; a leg needs only its two ends. */
const ARM = (ALONG + 1) * AROUND, LEG = 2 * AROUND;
const BACK = new THREE.Color(0xd9d2cc), SOLE = new THREE.Color(0xcfc5c0), WHITE = new THREE.Color(0xffffff);

/** Upright sheets in one geometry, each in its own shade: a glove and its back, or a pair of shoes with their soles. */
function sheets(high: number, all: readonly { shade: THREE.Color; z: number; mirrored?: boolean }[]): THREE.BufferGeometry {
  const at: number[] = [], normal: number[] = [], uv: number[] = [], colour: number[] = [], index: number[] = [];
  all.forEach(({ shade, z, mirrored }, i) => {
    for (const [x, y] of CORNERS) {
      at.push(x, y * high, z);
      normal.push(0, 0, 1);
      uv.push(mirrored ? 0.5 - x : 0.5 + x, 0.5 + y);
      colour.push(shade.r, shade.g, shade.b);
    }
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const g = new THREE.BufferGeometry().setIndex(index);
  for (const [name, data, n] of [['position', at, 3], ['normal', normal, 3], ['uv', uv, 2], ['color', colour, 3]] as const) g.setAttribute(name, new THREE.Float32BufferAttribute(data, n));
  return g;
}
const CORNERS = [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const;
const GLOVE = sheets(1, [{ shade: WHITE, z: 0 }]), HAND = sheets(1, [{ shade: WHITE, z: 0 }, { shade: BACK, z: -0.05 }]);
const SHOE_HIGH = 0.625;

type Bend = (x: number, y: number, z: number) => { x: number; y: number; z: number };

/**
 * Noodle arms with white gloves and legs with shoes. Arms and legs are one piece for the graphics card, both shoes another:
 * a full stage has five actors, and every piece is drawn twice, because it also throws a shadow.
 */
export class Limbs {
  readonly group = new THREE.Group();
  readonly grips: [THREE.Group, THREE.Group] = [new THREE.Group(), new THREE.Group()];
  private readonly skin: THREE.Mesh;
  private readonly points = new Float32Array((2 * ARM + 2 * LEG) * 3);
  private readonly normals = new Float32Array(this.points.length);
  private readonly hands: THREE.Mesh<THREE.BufferGeometry, THREE.MeshLambertMaterial>[];
  private readonly shoes: THREE.Mesh | null = null;

  constructor(
    private readonly body: Build,
    private readonly o: { colour: string; thick: number; glove: number; shoe: Shoe; shoeColour: string; apart: number; middle: number },
  ) {
    const geometry = new THREE.BufferGeometry(), index: number[] = [];
    const tube = (first: number, rings: number) => {
      for (let i = 0; i < rings - 1; i++) {
        for (let j = 0; j < AROUND; j++) {
          const a = first + i * AROUND + j, b = first + i * AROUND + ((j + 1) % AROUND);
          index.push(a, a + AROUND, b, b, a + AROUND, b + AROUND);
        }
      }
    };
    for (const side of [0, 1]) tube(side * ARM, ALONG + 1);
    for (const side of [0, 1]) tube(2 * ARM + side * LEG, 2);
    geometry.setAttribute('position', new THREE.BufferAttribute(this.points, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('normal', new THREE.BufferAttribute(this.normals, 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    this.skin = new THREE.Mesh(geometry, inLimelight(new THREE.MeshLambertMaterial({ color: o.colour })));
    this.skin.receiveShadow = true;
    this.hands = this.grips.map((grip) => {
      const hand = new THREE.Mesh(HAND, inLimelight(shaded(glove('hang')), true));
      hand.renderOrder = 6;
      hand.add(grip);
      return hand;
    });
    this.group.add(this.skin, ...this.hands);
    if (body.legs) {
      this.shoes = new THREE.Mesh(sheets(SHOE_HIGH, [{ shade: WHITE, z: 0, mirrored: true }, { shade: WHITE, z: 0 }, { shade: SOLE, z: -0.04, mirrored: true }, { shade: SOLE, z: -0.04 }]), inLimelight(shaded(shoe(o.shoe, o.shoeColour)), true));
      this.group.add(this.shoes);
    }
    for (const mesh of [this.skin, ...this.hands, ...(this.shoes ? [this.shoes] : [])]) mesh.frustumCulled = false;
  }

  /** `crowd`: one of many. Hands and feet are small then, and go without shadow and thickness: a third of the cost of an actor. */
  draw(p: Pose, bend: Bend, crowd = false): void {
    const arms = p.arms > 0.05, legs = this.shoes !== null && p.legs > 0.05;
    this.skin.visible = arms || legs;
    this.skin.castShadow = !crowd;
    this.hands.forEach((hand, i) => {
      hand.visible = arms;
      hand.castShadow = !crowd;
      hand.geometry = crowd ? GLOVE : HAND;
      if (arms) this.drawArm(i as 0 | 1, p, bend);
    });
    if (!arms) this.points.fill(0, 0, 2 * ARM * 3); // all in one point: nothing to see
    if (this.shoes) {
      this.shoes.visible = legs;
      this.shoes.castShadow = !crowd;
      this.shoes.geometry.setDrawRange(0, crowd ? 12 : 24);
    }
    if (legs) for (const side of [0, 1] as const) this.drawLeg(side, p);
    else this.points.fill(0, 2 * ARM * 3);
    this.skin.geometry.attributes.position!.needsUpdate = this.skin.geometry.attributes.normal!.needsUpdate = true;
  }

  private drawArm(side: 0 | 1, p: Pose, bend: Bend) {
    const { points, normals } = this, mesh = this.hands[side]!;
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
    let k = side * ARM * 3;
    for (let i = 0; i <= ALONG; i++) {
      const u = i / ALONG, v = 1 - u, a = v * v, b = 2 * u * v, c = u * u;
      const x = a * ax + b * ex + c * bx, y = a * ay + b * ey + c * by, z = a * az + b * ez + c * (bz - 0.03);
      const tx = v * (ex - ax) + u * (bx - ex), ty = v * (ey - ay) + u * (by - ey), l = Math.hypot(tx, ty) || 1;
      const nx = -ty / l, ny = tx / l;
      for (let j = 0; j < AROUND; j++) {
        const angle = (j / AROUND) * TAU, cos = Math.cos(angle), sin = Math.sin(angle);
        normals[k] = nx * cos;
        points[k++] = x + nx * cos * thick;
        normals[k] = ny * cos;
        points[k++] = y + ny * cos * thick;
        normals[k] = sin;
        points[k++] = z + sin * thick;
      }
    }
    const map = glove(hand.shape);
    if (mesh.material.map !== map) mesh.material.map = map;
    // a hanging glove points down by itself, all others follow the arm
    const along = Math.atan2(by - ey, bx - ex) - Math.PI / 2 + (hand.shape === 'hang' ? Math.PI : 0);
    const size = this.o.glove * hand.scale * (0.3 + 0.7 * p.arms);
    mesh.position.set(bx, by, bz);
    mesh.rotation.set(0, 0, along + hand.turn);
    mesh.scale.set(side ? -size : size, size, 1);
  }

  private drawLeg(side: 0 | 1, p: Pose) {
    const s = side ? 1 : -1, phase = p.step + (side ? Math.PI : 0);
    const lift = p.step ? Math.max(0, Math.sin(phase)) * 0.16 * p.stride : 0;
    const swing = p.step ? Math.cos(phase) * 0.17 * p.stride : 0;
    const hip = this.o.middle + s * this.o.apart * (1 + p.squash * 0.4), foot = hip + swing + s * 0.02;
    const top = this.body.legs * p.legs + 0.1, long = Math.max(0.03, top - lift - 0.07);
    const turn = (hip - foot) / Math.max(0.2, long), cos = Math.cos(turn), sin = Math.sin(turn), x = (hip + foot) / 2, y = lift + 0.07 + long / 2;
    let k = (2 * ARM + side * LEG) * 3;
    for (const end of ENDS) {
      for (let j = 0; j < AROUND; j++, k += 3) {
        const angle = (j / AROUND) * TAU, out = Math.cos(angle), up = end * long;
        this.normals[k] = out * cos;
        this.normals[k + 1] = out * sin;
        this.normals[k + 2] = Math.sin(angle);
        this.points[k] = x + out * 0.05 * cos - up * sin;
        this.points[k + 1] = y + out * 0.05 * sin + up * cos;
        this.points[k + 2] = -0.04 + Math.sin(angle) * 0.05;
      }
    }
    const at = this.shoes!.geometry.attributes.position!;
    for (const [sheet, z] of [[side, 0.05], [side + 2, 0.01]] as const) {
      CORNERS.forEach(([cx, cy], i) => at.setXYZ(sheet * 4 + i, foot + s * 0.07 + cx * SIZE, lift + SIZE * 0.22 + cy * SHOE_HIGH * SIZE, z));
    }
    at.needsUpdate = true;
  }
}
/** From the hip down, so that the outside is outside, as with the arms. */
const ENDS = [0.5, -0.5] as const, SIZE = 0.56;

/** Paper whose corners bring their own shade. */
const shaded = (map: THREE.Texture) => {
  const m = plainPaper(map);
  m.vertexColors = true;
  return m;
};
