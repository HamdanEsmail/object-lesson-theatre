import type { Thing } from '@shared/types';
import * as THREE from 'three';
import type { Cam, TablePhoto } from './api';
import { averageAround, blurred, canvas, inkOf, painted, textureOf } from './canvas';
import { project } from './camera';
import { type PhotoSource, cutThing, sizeOf } from './cut';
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
    const empty = smooth(table.empty ?? patched(table));
    const lit = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, transparent: true });

    // Beyond the edge the table goes on, out of focus.
    const mirrored = textureOf(dimmed(empty.image as HTMLCanvasElement));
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
        thing, puppet, turn: f.turn, scale: (f.h * high) / puppet.build.height,
        x: (f.cx + down.x * cos + down.y * sin) * high - WIDE / 2, z: (f.cy - down.x * sin + down.y * cos) * high - high / 2,
      };
    });
  }

  nap(thing: string): Nap | undefined {
    return this.naps.find((n) => n.thing.id === thing);
  }

  /** Puts a pose into its place on the table: `up` 0 lies in the photo, 1 stands. */
  place({ x, z, turn, scale }: Nap, p: Pose, up: number): void {
    p.x = x;
    p.z = z;
    p.y = mix(0.1 * scale, 0.02, clamp(up)) + 0.7 * Math.sin(Math.PI * clamp(up)) * (up < 1 ? 1 : 0);
    p.rx = mix(-TAU / 4, LEAN, up);
    p.rz = p.rz * clamp(up) + turn * (1 - up);
    p.ry *= clamp(up);
    p.scale = scale;
    p.legs = p.kit = 0;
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
      const all = this.naps.every(({ x, z, scale, puppet: { build } }) => {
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

const dimmed = (picture: HTMLCanvasElement) => {
  // Step by step, because one large step upwards leaves squares.
  let soft = blurred(picture, 60);
  for (let i = 0; i < 4; i++) {
    const from = soft;
    soft = painted(from.width * 2, from.height * 2, (g) => g.drawImage(from, 0, 0, from.width * 2, from.height * 2));
  }
  const g = inkOf(soft);
  g.fillStyle = 'rgba(20,6,14,.42)';
  g.fillRect(0, 0, soft.width, soft.height);
  return soft;
};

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

/** Without an emptied photo: the places of the things are painted over with what is around them. */
function patched({ photo, things }: TablePhoto): HTMLCanvasElement {
  const [w, h] = sizeOf(photo), c = canvas(Math.min(1600, w), Math.round((Math.min(1600, w) * h) / w)), g = inkOf(c);
  g.drawImage(photo, 0, 0, c.width, c.height);
  const soft = blurred(c, 40);
  for (const { outline, box } of things) {
    g.save();
    g.beginPath();
    for (let i = 0; i + 1 < outline.length; i += 2) g.lineTo(outline[i]! * c.width, outline[i + 1]! * c.height);
    g.clip();
    g.fillStyle = averageAround(soft, box);
    g.fillRect(0, 0, c.width, c.height);
    g.restore();
  }
  return c;
}
