import * as THREE from 'three';
import { type Art, ARTS } from '../../../shared/words';
import type { PaperPose } from '../api';
import { canvas, inkOf, painted } from '../canvas';
import { cutPicture } from '../cut';
import { loadFonts } from '../fonts';
import { LIGHTS, copyLight } from '../light';
import { makeLabel, makeSprite, paperPicture } from '../paper';
import { World } from '../world';
import { contactSheet } from './sheets';

/** Ready pictures as they are cut, half on dark and half on light ground, and small as in a crowd. `drop,gas` shows only these. */
export async function artSheet(which: string | undefined, size: number): Promise<HTMLCanvasElement> {
  await loadFonts();
  const arts = which ? which.split(',') : Object.keys(ARTS);
  return contactSheet(arts.map((art) => ({
    name: art,
    draw: () => {
      const { front } = cutPicture(paperPicture(art)), k = (size * 0.86) / Math.max(front.width, front.height);
      return painted(size, size, (g) => {
        g.fillStyle = '#f6e2c6';
        g.fillRect(0, 0, size, size);
        g.fillStyle = '#4a1a3a';
        g.fillRect(0, 0, size / 2, size);
        g.drawImage(front, (size - front.width * k) / 2, (size - front.height * k) / 2, front.width * k, front.height * k);
      });
    },
  })), size > 200 ? 7 : 13);
}

const POSES: [string, PaperPose][] = [
  ['rest', {}], ['bend', { bend: 0.7 }], ['curl', { curl: 0.8 }], ['squash', { squash: 0.7 }], ['stretch', { squash: -0.7 }], ['tint', { tint: '#ff4030', tintK: 0.7 }],
  ['glow', { glow: 0.6 }], ['pale', { alpha: 0.5 }], ['face', { face: { mood: 'scared' } }], ['face, bent', { bend: -0.6, face: { mood: 'happy' } }],
];
/** Everything a sprite can do, and labels. */
export async function spriteSheet(which = 'drop,duck'): Promise<HTMLCanvasElement> {
  await loadFonts();
  const world = new World(canvas(8, 8), { keep: true });
  world.resize(240, 240, 1);
  Object.assign(world.light, copyLight(LIGHTS.day));
  world.scene.background = new THREE.Color('#c9e6dd');
  world.aim({ p: [0, 1.4, 8], l: [0, 1, 0], f: 26 });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshLambertMaterial({ color: '#e8d6b8' }));
  wall.position.z = -0.6;
  wall.receiveShadow = true;
  const label = makeLabel('the blood vessel');
  world.scene.add(wall, label.group);
  return contactSheet(which.split(',').flatMap((id) => {
    const sprite = makeSprite(paperPicture(id as Art), { id, height: 1.9 });
    sprite.group.visible = false;
    world.scene.add(sprite.group);
    return POSES.map(([name, pose], i) => ({
      name,
      draw: () => {
        sprite.set({ y: 0.4, ...pose }, 1.3);
        label.set({ x: 0, y: -0.2, z: 0.4, lit: i % 2 });
        world.shoot();
        sprite.set({ hidden: true }, 0);
        const copy = canvas(240, 240);
        inkOf(copy).drawImage(world.canvas, 0, 0);
        return copy;
      },
    }));
  }), 10);
}
