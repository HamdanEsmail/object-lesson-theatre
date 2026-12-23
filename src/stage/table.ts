import type { Thing } from '@shared/types';
import * as THREE from 'three';
import type { Cam, TablePhoto } from './api';
import { canvas, inkOf, textureOf } from './canvas';
import { project } from './camera';
import { type PhotoSource, cutThing, sizeOf } from './cut';
import { emptied, faded, surroundings } from './emptied';
import { TAU, clamp, ease, mix, seedOf } from './math';
import { upright } from './outline';
import { Puppet } from './puppet/body';
import type { Pose } from './puppet/pose';
import { type World, scrap } from './world';

/** The photo is this wide in the world. */
const WIDE = 12;
/** They stand a little bent back on the table, so that a camera from above sees their faces. */
const LEAN = -0.2;

/** Where a thing lies in the photo, as a pose of its puppet. */
export interface Nap {
  thing: Thing;
  puppet: Puppet;
  x: number; z: number;
  turn: number;
  scale: number;
  /** One step to the side when getting up, so that nobody stands in front of a neighbour's face. */
  aside: number;
}

/**
 * The visitor's own table. It begins as exactly the photo, seen from above. Underneath lies the emptied photo with the
 * cut-out things in their places, so they can get up. In the end the back half folds up and becomes the wall of a theatre.
 */
export class TableView {
  readonly naps: Nap[];
  readonly high: number;
  private readonly group = new THREE.Group();
  private readonly cover: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private readonly around: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshLambertMaterial>;
  private readonly hinge = new THREE.Group();
  private readonly beyond: THREE.Mesh;
  private readonly own: Puppet[] = [];
  private seat = { aspect: 0, d: 0 };

  /** `actors`: things that already have a puppet, because they play in the film. The others get a plain one. */
  constructor(private readonly world: World, readonly table: TablePhoto, actors: ReadonlyMap<string, Puppet> = new Map()) {
    const [pw, ph] = sizeOf(table.photo);
    const high = (this.high = (WIDE * ph) / pw);
    const bare = emptied(table), empty = smooth(faded(bare, 0.05));
    const lit = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, transparent: true });

    // Beyond the edge the table goes on, out of focus.
    const mirrored = textureOf(surroundings(bare));
    mirrored.wrapS = mirrored.wrapT = THREE.MirroredRepeatWrapping;
    mirrored.repeat.set(11, 11);
    mirrored.offset.set(-5, -5);
    this.around = lying(new THREE.Mesh(new THREE.PlaneGeometry(WIDE * 11, high * 11), lit(mirrored)), 0);
    const half = (from: number) => {
      const g = new THREE.PlaneGeometry(WIDE, high / 2), uv = g.attributes.uv!;
      for (let i = 0; i < uv.count; i++) uv.setY(i, from + uv.getY(i) / 2);
      return new THREE.Mesh(g, lit(empty));
    };
    const front = lying(half(0), 0.004), back = half(0.5);
    front.position.z = high / 4;
    back.position.y = high / 4;
    // The table out of focus folds up with it, or there would be a black hole above the wall.
    const beyond = new THREE.PlaneGeometry(WIDE * 3, high * 1.5), uv = beyond.attributes.uv!;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * 3 - 1 + 5) / 11, (0.5 + uv.getY(i) * 1.5 + 5) / 11);
    this.beyond = new THREE.Mesh(beyond, this.around.material);
    this.beyond.position.set(0, high * 0.75, -0.02);
    this.hinge.add(back, this.beyond);
    this.hinge.position.y = 0.004;
    this.cover = lying(new THREE.Mesh(new THREE.PlaneGeometry(WIDE, high), new THREE.MeshBasicMaterial({ map: smooth(table.photo), transparent: true, toneMapped: false, depthTest: false })), 0.01);
    this.cover.renderOrder = 50;
    // From the outside to the inside, because the soft edges of the photo let the surroundings through.
    [this.around, this.beyond, front, back].forEach((m, i) => (m.renderOrder = i - 4));
    for (const m of [this.around, front, back]) m.receiveShadow = true;
    this.group.add(this.around, front, this.hinge, this.cover);
    world.scene.add(this.group);

    this.naps = table.things.map((thing) => {
      let puppet = actors.get(thing.id);
      if (!puppet) {
        puppet = new Puppet(cutThing(table.photo, thing, 480), { cm: thing.cm, legs: false, seed: seedOf(thing.id) });
        this.own.push(puppet);
        world.scene.add(puppet.group);
      }
      const { frame: f } = upright(thing, pw / ph);
      const down = { x: f.left + f.w / 2, y: f.top + f.h }, cos = Math.cos(f.turn), sin = Math.sin(f.turn);
      return {
        aside: 0, thing, puppet, turn: f.turn, scale: (f.h * high) / puppet.build.height,
        x: (f.cx + down.x * cos + down.y * sin) * high - WIDE / 2, z: (f.cy - down.x * sin + down.y * cos) * high - high / 2,
      };
    });
    makeRoom(this.naps);
  }

  nap(thing: string): Nap | undefined {
    return this.naps.find((n) => n.thing.id === thing);
  }

  /** Puts a pose into its place on the table: `up` 0 lies in the photo, 1 stands; `face` is how much of the face is there. */
  place({ x, z, turn, scale, aside }: Nap, p: Pose, up: number, face: number): void {
    p.x = x + aside * clamp(up);
    p.z = z;
    p.y = mix(0.1 * scale, 0.02, clamp(up)) + 0.7 * Math.sin(Math.PI * clamp(up)) * (up < 1 ? 1 : 0);
    p.rx = mix(-TAU / 4, LEAN, up);
    p.rz = p.rz * clamp(up) + turn * (1 - up);
    p.ry *= clamp(up);
    p.scale = scale;
    p.legs = p.kit = 0;
    p.face = face;
    p.slim = 1 - clamp(face); // whoever opens their eyes takes a deep breath
    p.arms = clamp((up - 0.6) / 0.4);
    if (up < 0.02) p.squash = p.bend = p.curl = p.twist = 0;
  }

  /** `cover` 1 shows the untouched photo; `fold` 1 has made a stage of it. */
  draw(cover: number, fold: number): void {
    this.group.visible = true;
    this.cover.material.opacity = cover;
    this.cover.visible = cover > 0.004;
    this.hinge.rotation.x = -(TAU / 4) * (1 - ease.soft(fold));
    this.hinge.scale.setScalar(mix(1, 1.75, ease.soft(fold)));
    this.hinge.position.z = -2.6 * ease.soft(fold);
    this.beyond.visible = fold > 0.02;
  }
  hide(): void {
    this.group.visible = false;
  }

  /** Straight from above: the whole photo fills the picture as well as it can. */
  above(): Cam {
    const f = 36, slope = Math.tan((f / 720) * TAU);
    const d = Math.max(this.high / 2 / slope, WIDE / 2 / slope / this.world.aspect);
    return { p: [0, d, 0.004], l: [0, 0, 0], f };
  }
  /** From the chair in front of the table: as near as possible while everybody who has got up is still in the picture. */
  chair(near = 0): Cam {
    const { aspect } = this.world;
    if (this.seat.aspect !== aspect) this.seat = { aspect, d: this.distance(aspect) };
    return this.from(this.seat.d * (1 - 0.06 * near), aspect);
  }
  private from(d: number, aspect: number): Cam {
    // the longer the table and the taller the screen, the more from above
    const steep = clamp(0.62 + (this.high - 9) * 0.03 + (aspect < 1 ? 0.14 : 0), 0.55, 0.85);
    return { p: [0.1, 0.55 + d * steep, d * Math.sqrt(1 - steep * steep)], l: [0, 0.5, 0.7], f: aspect < 1 ? 42 : 36 };
  }
  private distance(aspect: number): number {
    for (let d = 6; d < 60; d *= 1.05) {
      const cam = this.from(d, aspect);
      const all = this.naps.every(({ x: lies, aside, z, scale, puppet: { build } }) => {
        const x = lies + aside;
        const half = (build.width / 2) * scale + 0.25, top = build.height * scale + 0.3;
        return [[x - half, 0], [x + half, 0], [x - half, top], [x + half, top]].every(([px, py]) => {
          const [u, v] = project(cam, aspect, [px!, py!, z]);
          return u > 0.01 && u < 0.99 && v > 0.03 && v < 0.98;
        });
      });
      if (all) return d;
    }
    return 60;
  }

  dispose(): void {
    for (const p of this.own) p.dispose();
    scrap(this.group);
  }
}

/** From the chair one sees so much of what is behind somebody: a step backwards lifts a face by this much. */
const STEEP = 0.8;
/** Knife and fork lie side by side, but standing they hide each other: they move apart until every face is free. */
function makeRoom(naps: readonly Nap[]): void {
  const most = 1.5;
  for (let round = 0; round < 14; round++) {
    for (const a of naps) for (const b of naps) {
      if (a === b || a.z < b.z) continue; // a stands in front
      const { build: front } = a.puppet, { build: back } = b.puppet, r = back.face.r * b.scale;
      if (front.height * a.scale < back.face.y * b.scale - r * 0.6 + (a.z - b.z) * STEEP) continue;
      const between = b.x + b.aside + back.face.x * b.scale - a.x - a.aside;
      const missing = Math.max(front.width / 2, front.face.r * 1.15) * a.scale + r * 0.95 - Math.abs(between);
      if (missing <= 0) continue;
      const step = (Math.sign(between) || 1) * Math.min(missing, 0.6) * 0.3;
      b.aside = clamp(b.aside + step, -most, most);
      a.aside = clamp(a.aside - step, -most, most);
    }
  }
}

const lying = <T extends THREE.Mesh>(m: T, y: number): T => {
  m.rotation.x = -TAU / 4;
  m.position.y = y;
  return m;
};

function smooth(picture: PhotoSource): THREE.Texture {
  // Phones refuse textures that are too large, and nobody sees more than this.
  const [w, h] = sizeOf(picture), k = Math.min(1, 2048 / Math.max(w, h));
  const c = canvas(Math.round(w * k), Math.round(h * k));
  inkOf(c).drawImage(picture, 0, 0, c.width, c.height);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  return map;
}
