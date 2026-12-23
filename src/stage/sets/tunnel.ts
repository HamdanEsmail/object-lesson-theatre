import * as THREE from 'three';
import type { FilmKind } from '@shared/words';
import { type Ink, halo, painted, shade, star, textureOf } from '../canvas';
import { TAU, hash } from '../math';
import { plainPaper } from '../paper-material';
import { type SetStuff, type StageSet, floor, wood } from './kit';

/** Cut paper arches, one behind the other: the little theatre in which the paper models show how it really works. */
export function tunnel({ table, gentle }: SetStuff, kind: FilmKind): StageSet {
  const group = new THREE.Group();
  const tones = gentle ? ['#2c3b56', '#425a78', '#5f7f99', '#8aa8b7', '#bccfce'] : kind === 'soap' ? ['#7a1747', '#a5265a', '#cf4a6d', '#ec7f86', '#f9b8a2'] : ['#152650', '#1f4478', '#2f6b9c', '#57a0bd', '#a4d4d2'];
  const deep = gentle ? ['#efe0c4', '#fff8e6'] : kind === 'soap' ? ['#ffd9b8', '#fff3dc'] : ['#c9ecdf', '#fbfbe4'];
  const back = painted(1024, 640, (g) => {
    g.fillStyle = halo(g, 512, 330, 20, 620, [[0, deep[1]!], [0.5, deep[0]!], [1, tones[4]!]]);
    g.fillRect(0, 0, 1024, 640);
    g.globalAlpha = 0.5;
    g.fillStyle = '#ffffff';
    for (let i = 0; i < 34; i++) {
      g.save();
      g.translate(hash(i) * 1024, hash(i + 50) * 560);
      star(g, 5 + hash(i + 9) * 9, 4, 0.3);
      g.fill();
      g.restore();
    }
  });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(30, 18.7), new THREE.MeshBasicMaterial({ map: textureOf(back) }));
  sky.position.set(0, 3.6, -7);
  group.add(sky);
  const arches = tones.map((tone, i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(26, 15), plainPaper(textureOf(arch(tone, i))));
    mesh.position.set(0, 4.1, 0.2 - i * 1.45);
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return mesh;
  });
  group.add(floor(wood(table, { from: 0.4, to: 1, w: 1600, h: 800, dark: 0.12 }), 30, 13, 0));
  return {
    group, half: 7,
    draw(t) {
      arches.forEach((a, i) => (a.position.x = 0.05 * Math.sin(t * 0.6 + i * 1.3)));
    },
  };
}

/** A sheet with a hole; the hole gets smaller towards the back, and its edge is cut in waves. */
function arch(tone: string, i: number): HTMLCanvasElement {
  const W = 1300, H = 750;
  const hole = (g: Ink, grow: number) => {
    const rx = 455 - i * 46 + grow, ry = 330 - i * 30 + grow, n = 15 + i * 2;
    g.beginPath();
    for (let k = 0; k <= 200; k++) {
      const q = (k / 200) * TAU, wave = 1 + (i % 2 ? 0.035 : 0.02) * Math.abs(Math.sin((q * n) / 2));
      g.lineTo(W / 2 + Math.cos(q) * rx * wave, 430 + Math.sin(q) * ry * wave * (Math.sin(q) > 0 ? 1.5 : 1));
    }
    g.closePath();
  };
  return painted(W, H, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, H], [[0, tone], [1, tone]]);
    g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.05)';
    for (let k = 0; k < 40; k++) g.fillRect(0, k * 19, W, 5);
    g.strokeStyle = '#fffaf0';
    g.lineWidth = 9;
    hole(g, 4);
    g.stroke();
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000000';
    hole(g, 0);
    g.fill();
  });
}
