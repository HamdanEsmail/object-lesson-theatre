import * as THREE from 'three';
import type { SetDress } from '@shared/types';
import type { TablePhoto } from '../api';
import { type Ink, halo, heart, painted, shade, textureOf } from '../canvas';
import { light } from '../colour';
import { averageOf } from '../cut';
import { emptied } from '../emptied';
import { TAU, hash } from '../math';
import { plainPaper } from '../paper-material';
import type { World } from '../world';

/** What a scene asks of its set. Everything has a resting state, so most scenes ask for nothing. */
export interface SetState {
  /** Strength of a flash of lightning right now. */
  storm?: number;
  /** How far the door is open. In the villa the door takes the place of the window. */
  door?: number;
  /** Office: the desk in front of the actors, where its lamp stands, and the telephone (how hard it rings). */
  desk?: boolean;
  reading?: number;
  phone?: { x: number; ring: number };
  /** Office: the lamp above somebody: place, height of its lower edge, angle. */
  lamp?: { x: number; y: number; swing: number; k: number };
  /** Villa: where the candles stand. */
  candles?: number;
  /** The pictures on the wall make room for the large board. */
  bare?: boolean;
  /** No door: its letters would stand behind the title. */
  closed?: boolean;
}

/** A place where scenes happen. Hidden sets cost nothing; everything that moves in them follows from `t`. */
export interface StageSet {
  readonly group: THREE.Group;
  /** Half of the width that may be seen, in world units, and how far back the wall stands. */
  readonly half: number;
  draw(t: number, o?: SetState): void;
  /** Lays the light of the place over the light of the scene, just before the picture is taken. */
  tone?(world: World, t: number): void;
}

/** What a set is built from: the visitor's own table and what the writer said about time and weather. */
/** What the writer has chosen, and whether the moon stays out: in a play about its slice no full one hangs behind it. */
export type Dress = SetDress & { moonless?: boolean };
export interface SetStuff {
  table: TablePhoto;
  dress: Dress;
  /** A film without loud colours. */
  gentle?: boolean;
  /** No light that moves by itself. */
  calm?: boolean;
}

export const WALL_Z = -3.6;

/** A cut-out that stands or hangs somewhere. The origin is its middle. */
export function flat(picture: HTMLCanvasElement, w: number, o: { h?: number; shadow?: boolean; lit?: boolean; glow?: boolean } = {}): THREE.Mesh {
  const h = o.h ?? (w * picture.height) / picture.width;
  const map = textureOf(picture);
  const material = o.glow
    ? new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    : o.lit === false ? new THREE.MeshBasicMaterial({ map, transparent: true }) : plainPaper(map);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.castShadow = o.shadow ?? (!o.glow && o.lit !== false);
  mesh.receiveShadow = !o.glow;
  return mesh;
}
export const at = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number, rz = 0): T => {
  o.position.set(x, y, z);
  o.rotation.z = rz;
  return o;
};

/** One mesh with many copies whose places follow from the time. */
export function many(w: number, h: number, n: number, material: THREE.Material, place: (i: number, t: number, o: THREE.Object3D) => void) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), material, n), dummy = new THREE.Object3D();
  mesh.frustumCulled = false;
  return {
    mesh,
    draw(t: number) {
      for (let i = 0; i < n; i++) {
        place(i, t, dummy);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}

/** A strip of the emptied table, darkened: the floor and the panels of every room come from the visitor's photo. */
export function wood(table: TablePhoto, o: { from: number; to: number; w: number; h: number; dark?: number; warm?: string }): HTMLCanvasElement {
  const photo = emptied(table), { width: pw, height: ph } = photo;
  return painted(o.w, o.h, (g) => {
    const lay = () => g.drawImage(photo, 0, ph * o.from, pw, ph * (o.to - o.from), 0, 0, o.w, o.h);
    lay();
    // A table photographed in the dark would be a black hole on a stage that is dark already.
    g.globalCompositeOperation = 'lighter';
    for (let now = light(averageOf(photo, 0.5, 0.5, 0.5)); now < 0.17; now = now * 2 + 0.02) lay();
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = o.warm ?? `rgba(24,6,16,${o.dark ?? 0.2})`;
    g.fillRect(0, 0, o.w, o.h);
  });
}

/** Goes on towards the audience as its own mirror image, so that no camera ever sees its edge. */
export function floor(picture: HTMLCanvasElement, w: number, d: number, z: number): THREE.Mesh {
  const times = 4;
  const map = textureOf(picture), geometry = new THREE.PlaneGeometry(w, d * times), uv = geometry.attributes.uv!;
  map.wrapT = THREE.MirroredRepeatWrapping;
  for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * times - (times - 1));
  const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
  m.rotation.x = -Math.PI / 2;
  m.position.set(0, 0, z + (d * (times - 1)) / 2);
  m.receiveShadow = true;
  return m;
}
/** On both sides, and `more` times its height upwards, it goes on as in a mirror, so that no camera ever looks past its end. */
export function wall(picture: HTMLCanvasElement, w: number, h: number, y: number, z: number, more = 0): THREE.Mesh {
  const map = textureOf(picture), geometry = new THREE.PlaneGeometry(w * 2, h * (1 + more)), uv = geometry.attributes.uv!;
  map.wrapS = map.wrapT = THREE.MirroredRepeatWrapping;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2 - 0.5, uv.getY(i) * (1 + more));
  const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map }));
  m.position.set(0, y + (h * more) / 2, z);
  m.receiveShadow = true;
  return m;
}

/** Something to stand on, made of the visitor's table. The origin is the middle of its lower edge. */
export function crate(table: TablePhoto, w: number, h: number, d: number): THREE.Mesh {
  const side = painted(512, Math.round((512 * h) / w), (g) => {
    g.drawImage(wood(table, { from: 0.55, to: 1, w: 512, h: 512, dark: 0.12 }), 0, 0);
    g.strokeStyle = 'rgba(255,224,170,.55)';
    g.lineWidth = 12;
    g.strokeRect(16, 16, 480, g.canvas.height - 32);
  });
  const geometry = new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const m = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ map: textureOf(side) }));
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** A soft round light, for lamps and bulbs. */
export const glowPicture = (colour = '255,200,110'): HTMLCanvasElement => painted(128, 128, (g) => {
  g.fillStyle = halo(g, 64, 64, 2, 62, [[0, `rgba(${colour},.95)`], [0.3, `rgba(${colour},.45)`], [1, `rgba(${colour},0)`]]);
  g.fillRect(0, 0, 128, 128);
});

export const SKIES: Record<SetDress['time'], [string, string, string]> = {
  morning: ['#7fc4e8', '#ffd9b0', '#fff0c8'], day: ['#4aa8e0', '#9ad8f0', '#e8f8ff'],
  evening: ['#3a1c5e', '#c0467a', '#ffa25e'], night: ['#120a34', '#3c1a62', '#8a3a7a'],
};
/** What one sees through a window. */
export function sky(dress: Dress, w: number, h: number, city: boolean): HTMLCanvasElement {
  const night = dress.time === 'night' || dress.time === 'evening';
  return painted(w, h, (g) => {
    const [top, middle, low] = SKIES[dress.time];
    g.fillStyle = shade(g, [0, 0, 0, h], [[0, top], [0.6, middle], [1, low]]);
    g.fillRect(0, 0, w, h);
    if (night && dress.weather !== 'storm') {
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 60; i++) {
        g.globalAlpha = 0.3 + hash(i) * 0.6;
        dot(g, hash(i + 9) * w, hash(i + 31) * h * 0.6, 0.8 + hash(i + 77) * 2);
      }
      g.globalAlpha = 1;
    }
    if (!city) {
      const x = w * 0.64, y = h * 0.26, r = w * 0.15;
      if (!(night && dress.moonless)) {
        g.fillStyle = halo(g, x - r * 0.2, y - r * 0.2, r * 0.1, r, night ? [[0, '#fffbe0'], [1, '#ffe08a']] : [[0, '#fff6c0'], [1, '#ffc53a']]);
        dot(g, x, y, r);
        if (night) {
          g.fillStyle = 'rgba(220,170,80,.35)';
          for (const [a, b, c] of [[-0.35, -0.3, 0.17], [0.3, 0, 0.22], [-0.1, 0.4, 0.14]] as const) dot(g, x + a * r, y + b * r, c * r);
        }
      }
      for (const [dy, colour] of [[0.8, night ? '#5b2a78' : '#ffffff'], [0.92, night ? '#7b3585' : '#eef8ff']] as const) {
        g.fillStyle = colour;
        for (let i = 0; i < 13; i++) dot(g, (i / 12) * w, h * dy + hash(i * 3 + dy) * 20, w * (0.07 + hash(i + dy * 9) * 0.05));
        g.fillRect(0, h * dy, w, h);
      }
    } else {
      for (let i = 0; i < 11; i++) {
        const bw = w * (0.08 + hash(i) * 0.08), bh = h * (0.26 + hash(i + 4) * 0.42), x = (i * w) / 10.5 - 20;
        g.fillStyle = i % 2 ? '#0c1230' : '#111a40';
        g.fillRect(x, h - bh, bw, bh);
        g.fillStyle = 'rgba(255,214,120,.85)';
        for (let y = h - bh + 20; y < h - 10; y += 36) for (let k = 0; k < 3; k++) if (hash(i * 31 + y + k) > 0.55) g.fillRect(x + 10 + k * 22, y, 11, 17);
      }
    }
    if (dress.weather === 'rain' || dress.weather === 'storm') {
      g.strokeStyle = 'rgba(200,222,255,.4)';
      g.lineWidth = 2.6;
      for (let i = 0; i < 170; i++) {
        const x = hash(i) * w * 1.1, y = hash(i + 90) * h, l = 24 + hash(i + 7) * 44;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x - l * 0.22, y + l);
        g.stroke();
      }
    }
    if (dress.weather === 'snow') {
      g.fillStyle = '#ffffff';
      for (let i = 0; i < 90; i++) dot(g, hash(i) * w, hash(i + 90) * h, 2 + hash(i + 7) * 5);
    }
    if (dress.weather === 'fog') {
      g.fillStyle = 'rgba(210,215,235,.45)';
      g.fillRect(0, 0, w, h);
    }
  });
}
const dot = (g: Ink, x: number, y: number, r: number) => {
  g.beginPath();
  g.arc(x, y, Math.max(0.1, r), 0, TAU);
  g.fill();
};

/** Rows of a small ornament. */
export function pattern(g: Ink, w: number, h: number, step: number, draw: (g: Ink, i: number) => void) {
  for (let j = 0, i = 0; j * step < h + step; j++) {
    for (let x = (j % 2) * (step / 2); x < w + step; x += step, i++) {
      g.save();
      g.translate(x, j * step);
      draw(g, i);
      g.restore();
    }
  }
}
/** Checked cloth, for curtains and picnics. */
export const gingham = (g: Ink, x: number, y: number, w: number, h: number, step: number, colour: string, ground: string) => {
  g.fillStyle = ground;
  g.fillRect(x, y, w, h);
  g.save();
  g.globalAlpha = 0.52;
  g.fillStyle = colour;
  for (let i = 0; i * step * 2 < w; i++) g.fillRect(x + i * step * 2, y, step, h);
  for (let i = 0; i * step * 2 < h; i++) g.fillRect(x, y + i * step * 2, w, step);
  g.restore();
};
export { dot, heart };

export const boltPicture = (): HTMLCanvasElement => painted(300, 640, (g) => {
  g.fillStyle = '#fffbe6';
  g.beginPath();
  for (const [x, y] of [[170, 0], [80, 300], [150, 290], [60, 630], [230, 230], [160, 245], [230, 0]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
});
