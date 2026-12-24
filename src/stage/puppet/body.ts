import * as THREE from 'three';
import type { Wear } from '@shared/words';
import { measure, stageHeight } from '../anatomy';
import { textureOf } from '../canvas';
import { blend, css, light, scaled, vivid } from '../colour';
import type { Cutout } from '../cut';
import { averageOf, withStripes } from '../cut';
import { clamp, hash } from '../math';
import { inLimelight, paperMaterial, plainPaper } from '../paper-material';
import { FaceSkin, ROOM } from './face';
import { Limbs } from './limbs';
import { tender } from './moods';
import { styleFor } from './paint-face';
import { type Build, type Pose, newPose, rest } from './pose';
import { clothOf, dressFace, elegant, fit, sleeveOf } from './wardrobe';

export interface BodyOptions {
  wears?: readonly Wear[];
  /** Real size in centimetres; decides about the height on stage. */
  cm?: number;
  /** World units; overrules `cm`. */
  height?: number;
  legs?: boolean;
  seed?: number;
  /** Plays in a gentle film. */
  gentle?: boolean;
}

/** Layers of paper behind the front, so that one sees a thickness when somebody turns. */
const LAYERS = 4;
const LAYER_GAP = 0.022;

/** A sheet of paper that bends with the body. `home` holds the places of its corners at rest. */
interface Sheet {
  geometry: THREE.PlaneGeometry;
  home: Float32Array;
  z: number;
  mesh: THREE.Mesh;
  /** Cloth only: hangs from here and swings this much. */
  hang?: { x: number; y: number; much: number };
  /** Where it grows from when it appears. */
  root?: { x: number; y: number };
}

const point = { x: 0, y: 0, z: 0 };
/** The point that is being bent. Thousands in every picture: numbers handed over in an array leave no garbage. */
const spot = new Float64Array(3);

/**
 * An actor: a thing cut from the photo (or a paper figure) with a face, arms, legs and a costume. It bends as one piece.
 * Write into `pose`, then call `draw`.
 */
export class Puppet {
  readonly group = new THREE.Group();
  /** One of many in the picture: drawn a little simpler. */
  crowd = false;
  readonly pose: Pose = newPose();
  readonly build: Build;
  readonly seed: number;
  /** Pixels of the photo for one world unit: a small thing in a small photo must not fill the picture. */
  readonly grain: number;
  /** Things held in the left and right hand hang here. */
  readonly grips: [THREE.Group, THREE.Group];
  readonly material: ReturnType<typeof paperMaterial>;
  /** How far a hat stands above the thing. */
  readonly hat: number = 0;
  /** The colour of the thing: puddles and shards have it. */
  readonly colour: string;
  /** The flame in its picture: from which height on (in shares of the sheet), and where on the flat body it begins. */
  readonly flame: { base: number; x: number; y: number } | null;
  private readonly stack: THREE.InstancedMesh;
  private readonly front: Sheet;
  private readonly mask: Sheet;
  private readonly cloth: Sheet[] = [];
  /** The face, painted anew for every picture. The small copies of a body wear it too. */
  readonly skin: FaceSkin;
  private readonly limbs: Limbs;
  private readonly chunk: number;
  private readonly gentle: boolean;
  private shaded = 0;

  constructor(cut: Cutout, o: BodyOptions = {}) {
    const wears = o.wears ?? [];
    const a = measure(cut.outline);
    const h = o.height ?? stageHeight(o.cm ?? 14, a.width);
    const legs = o.legs === false ? 0 : clamp(0.24 + 0.1 * h, 0.36, 0.56);
    this.seed = o.seed ?? 1;
    this.gentle = o.gentle ?? false;
    this.build = {
      height: h, width: a.width * h, legs,
      face: { x: a.face.x * h, y: a.face.y * h, r: a.face.r * h },
      shoulders: [
        { x: a.shoulders[0][0] * h, y: a.shoulders[0][1] * h },
        { x: a.shoulders[1][0] * h, y: a.shoulders[1][1] * h },
      ],
      crown: a.crown.y * h,
      reach: clamp(0.36 + 0.24 * h, 0.72, 1.15),
      glove: Math.min(clamp(0.4 + 0.1 * h, 0.5, 0.74), Math.max(0.46, a.face.r * h * 1.2)),
    };
    this.grain = cut.grain ? cut.grain / h : Infinity;
    this.chunk = cut.chunk ?? 1;
    const { face } = this.build;

    // the thing itself, and the layers behind it
    const rim = (cut.rim / cut.h) * h;
    const sheet = this.sheet(this.build.width + 2 * rim, h + 2 * rim, 0, h / 2, 0, 12, 16);
    this.material = paperMaterial(textureOf(wears.includes('stripes') ? withStripes(cut) : cut.front));
    const front = new THREE.Mesh(sheet.geometry, this.material);
    front.castShadow = front.receiveShadow = true;
    const stack = new THREE.InstancedMesh(sheet.geometry, plainPaper(textureOf(cut.back)), LAYERS);
    const shift = new THREE.Matrix4(), tone = new THREE.Color();
    for (let i = 0; i < LAYERS; i++) {
      stack.setMatrixAt(i, shift.makeTranslation(0, 0, -(i + 1) * LAYER_GAP));
      stack.setColorAt(i, tone.set(i === LAYERS - 1 ? 0xb9aeb0 : 0xe9e2dc));
    }
    stack.frustumCulled = front.frustumCulled = false;
    this.front = { ...sheet, mesh: front };
    this.stack = stack;
    this.colour = toHex(cut.colour);
    this.flame = cut.flame ? { base: cut.flame.base, x: (cut.flame.x - 0.5) * (this.build.width + 2 * rim), y: cut.flame.base * (h + 2 * rim) - rim } : null;
    this.group.add(front, stack);

    // face
    const around = averageOf(cut.front, (a.face.x + a.width / 2) / a.width, 1 - a.face.y - a.face.r * 0.55, a.face.r * 0.4);
    const colour = blend(around, cut.colour, 0.3);
    this.skin = new FaceSkin(dressFace(styleFor(toHex(colour), { lashes: elegant(wears), seed: Math.floor(hash(this.seed) * 60), room: a.face.room * 150, over: a.face.r * 1.75 > a.width }), wears));
    const side = face.r * 2 * ROOM;
    const mask = this.sheet(side, side, face.x, face.y - face.r * 0.07, 0.035, 8, 8);
    const faceMesh = new THREE.Mesh(mask.geometry, this.skin.material);
    faceMesh.renderOrder = 3;
    faceMesh.frustumCulled = false;
    this.mask = { ...mask, mesh: faceMesh, root: face };
    this.group.add(faceMesh);

    // a hat sits on the candle, not on its flame: that may go out
    const dressed = this.flame ? { ...a, crown: { ...a.crown, y: Math.min(a.crown.y, this.flame.y / h) } } : a;
    for (const place of fit(wears, dressed, legs / h)) {
      const { map, ratio, sheer } = clothOf(place.garment);
      const w = place.w * h, tall = place.h ? place.h * h : w * ratio;
      this.hat = Math.max(this.hat, place.y * h + tall / 2 - h);
      const cloth = this.sheet(w, tall, place.x * h, place.y * h, place.z, 6, 6, place.turn, place.mirrored);
      const mesh = new THREE.Mesh(cloth.geometry, sheer ? new THREE.MeshLambertMaterial({ map, transparent: true, depthWrite: false }) : inLimelight(plainPaper(map), true));
      mesh.castShadow = !sheer;
      mesh.receiveShadow = true;
      mesh.renderOrder = place.z > 0 ? 4 : 0;
      mesh.frustumCulled = false;
      const piece: Sheet = { ...cloth, mesh, root: { x: place.x * h, y: place.y * h } };
      if (place.swing) piece.hang = { x: place.x * h, y: place.y * h + tall / 2, much: place.swing };
      this.cloth.push(piece);
      this.group.add(mesh);
    }
    // nobody bites into a face or a hat
    this.material.surface.bite.value.set(face.x > 0.1 * this.build.width ? 0.08 : 0.92, this.hat > 0 || face.y > 0.55 * h ? 0.18 : 0.76, 0);
    if (this.hat > 0) this.flame = null; // nobody sees it under the hat: when it matters, one of paper burns on top

    const limb = sleeveOf(wears) ?? css(light(colour) > 0.62 ? scaled(vivid(colour, 1.7), 0.62) : scaled(vivid(colour, 1.4), 0.7));
    this.limbs = new Limbs(this.build, {
      colour: limb, thick: wears.includes('trench') ? 0.1 : 0.066, glove: this.build.glove,
      shoe: elegant(wears) ? (wears.includes('curlers') ? 'slipper' : 'heel') : 'shoe',
      shoeColour: elegant(wears) ? '#c4173f' : css(scaled(vivid(colour, 1.2), 0.24)), apart: a.legs.apart * h, middle: a.legs.x * h,
    });
    this.group.add(this.limbs.group);
    this.grips = this.limbs.grips;
    rest(this.pose, this.build);
  }

  private sheet(w: number, h: number, x: number, y: number, z: number, nx: number, ny: number, turn = 0, mirrored = false) {
    const geometry = new THREE.PlaneGeometry(w, h, nx, ny);
    if (mirrored) geometry.scale(-1, 1, 1);
    if (turn) geometry.rotateZ(turn);
    geometry.translate(x, y, 0);
    return { geometry, home: (geometry.attributes.position!.array as Float32Array).slice(), z };
  }

  /** Brings the paper into the pose. */
  draw(t: number): void {
    const p = this.pose, { group } = this;
    group.visible = !p.hidden && p.scale > 0.01;
    if (!group.visible) return;
    group.position.set(p.x, p.y, p.z);
    group.rotation.set(p.rx, p.ry, p.rz, 'YXZ');
    group.scale.setScalar(p.scale);
    this.material.surface.time.value = t;
    this.material.surface.gap.value = p.gap;
    const gone = this.material.surface.vanish.value, left = 1 - clamp(gone * 1.4 - 0.1);
    this.stack.visible = p.gap < 0.01 && gone < 0.25 && this.material.surface.crop.value >= 1 && !this.material.surface.bite.value.z;
    if (left < 1) for (const part of ['face', 'kit', 'arms', 'legs'] as const) p[part] *= left; // nothing stays behind in the air
    this.shape(this.front, 1, t);
    this.front.geometry.computeVertexNormals();
    this.mask.mesh.visible = p.face > 0.02;
    if (this.mask.mesh.visible) this.shape(this.mask, p.face, t);
    if (this.mask.mesh.visible || gone > 0) {
      if (this.gentle) tender(p.mask);
      this.skin.paint(p.mask, t, this.crowd ? 6 : 12);
    }
    for (const c of this.cloth) {
      c.mesh.visible = p.kit > 0.02;
      if (c.mesh.visible) this.shape(c, p.kit, t);
    }
    this.darken(p.shade);
    this.limbs.draw(p, (x, y, z) => this.bent(x, y, z, t), this.crowd);
  }

  /** Everything but the face turns into a black shape. */
  private darken(shade: number) {
    if (Math.abs(shade - this.shaded) < 1e-3) return;
    this.shaded = shade;
    this.group.traverse((o) => {
      const material = (o as THREE.Mesh).material as THREE.MeshLambertMaterial | undefined;
      if (!material?.color || material === this.skin.material) return;
      const own = (material.userData.own ??= material.color.clone()) as THREE.Color;
      material.color.copy(own).multiplyScalar(1 - shade * 0.97);
    });
  }

  private shape(s: Sheet, grown: number, t: number) {
    const to = s.geometry.attributes.position!, out = to.array as Float32Array;
    let cos = 1, sin = 0;
    if (s.hang) {
      const swing = (this.pose.swing + Math.sin(t * 2.1 + s.hang.x * 3) * 0.05 - this.pose.rz * 0.8) * s.hang.much;
      cos = Math.cos(swing);
      sin = Math.sin(swing);
    }
    for (let i = 0; i < out.length; i += 3) {
      let x = s.home[i]!, y = s.home[i + 1]!;
      if (grown !== 1 && s.root) {
        x = s.root.x + (x - s.root.x) * grown;
        y = s.root.y + (y - s.root.y) * grown;
      }
      if (s.hang) {
        const dx = x - s.hang.x, dy = y - s.hang.y;
        x = s.hang.x + dx * cos - dy * sin;
        y = s.hang.y + dx * sin + dy * cos;
      }
      spot[0] = x;
      spot[1] = y;
      spot[2] = s.z;
      this.bend(t);
      out[i] = spot[0]!;
      out[i + 1] = spot[1]!;
      out[i + 2] = spot[2]!;
    }
    to.needsUpdate = true;
  }

  /** Where a point of the flat body goes when the pose bends it. Writes into `point`, which is used at once. */
  private bent(x: number, y: number, z: number, t: number): typeof point {
    spot[0] = x;
    spot[1] = y;
    spot[2] = z;
    this.bend(t);
    point.x = spot[0]!;
    point.y = spot[1]!;
    point.z = spot[2]!;
    return point;
  }
  /** The same for the point in `spot`. */
  private bend(t: number): void {
    let x = spot[0]!, y = spot[1]!, z = spot[2]!;
    const p = this.pose, h = this.build.height, u = y / h;
    const tall = 1 - p.squash;
    if (p.slim > 0) x *= 1 + (1 / this.chunk - 1) * p.slim;
    x *= (1 + p.squash * 0.55) * (1 + p.puff * Math.sin(Math.PI * clamp(u)) * 0.16);
    y *= tall;
    if (p.sag > 0) {
      // like wax: the foot spreads, the top sinks and leans, one side runs faster than the other
      const low = 1 - clamp(u);
      x = x * (1 + p.sag * (0.15 + 1.25 * low * low * low)) + p.sag * 0.12 * h * Math.sin(u * 3.2);
      y = y * (1 - 0.52 * p.sag) - p.sag * h * 0.11 * u * Math.sin(x * 2.6 / h + 0.6);
    }
    if (p.gap > 0) x *= 1 + p.gap;
    // what is squashed flat has no waist left to bend
    const soft = 1 - clamp((p.squash - 0.25) * 2.4), bend = p.bend * soft, curl = p.curl * soft;
    if (Math.abs(bend) > 1e-3) {
      // a positive bend leans to the right
      const r = -(h * tall) / bend, angle = -bend * u;
      const far = r - x;
      x = r - far * Math.cos(angle);
      y = far * Math.sin(angle);
    }
    z += curl * u * u * h * 0.5;
    y -= Math.abs(curl) * u * u * h * 0.1;
    z += p.twist * x * (u - 0.2) * 0.9;
    if (p.ripple) z += Math.sin(u * 5 - t * 7) * p.ripple * u * h * 0.1;
    spot[0] = x;
    spot[1] = y + this.build.legs * p.legs;
    spot[2] = z;
  }

  /** Middle of the face in the world. */
  head(out: THREE.Vector3): THREE.Vector3 {
    return this.where(this.build.face.x, this.build.face.y, out);
  }
  /** Where a point of the flat body is now in the world. */
  where(x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    const p = this.pose, q = this.bent(x, y, 0, 0);
    this.group.position.set(p.x, p.y, p.z);
    this.group.rotation.set(p.rx, p.ry, p.rz, 'YXZ');
    this.group.scale.setScalar(p.scale);
    return out.set(q.x, q.y, q.z).multiplyScalar(p.scale).applyEuler(this.group.rotation).add(this.group.position);
  }

  /** Height including legs, at scale 1. */
  get tall(): number {
    return this.build.height + this.build.legs;
  }

  dispose(): void {
    this.group.removeFromParent();
    this.skin.dispose();
    this.group.traverse((o) => {
      if (!(o instanceof THREE.Mesh)) return;
      o.geometry.dispose();
      (o.material as THREE.Material).dispose();
    });
    this.material.map?.dispose();
  }
}

const toHex = (c: [number, number, number]) => `#${c.map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('')}`;
