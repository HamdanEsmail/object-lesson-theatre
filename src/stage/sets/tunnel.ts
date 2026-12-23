import * as THREE from 'three';
import type { FilmKind } from '@shared/words';
import { type Ink, halo, painted, shade, star, textureOf } from '../canvas';
import { TAU, clamp, hash } from '../math';
import { plainPaper } from '../paper-material';
import { type SetStuff, type StageSet, floor, many, wood } from './kit';

/** Cut paper arches, one behind the other: the little theatre in which the paper models show how it really works. */
export function tunnel({ table, gentle, calm }: SetStuff, kind: FilmKind): StageSet {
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
  const dive = calm || gentle ? null : plunge(tones);
  if (dive) group.add(dive.mesh);
  return {
    group, half: 7,
    draw(t) {
      dive?.draw(t);
      arches.forEach((a, i) => (a.position.x = 0.05 * Math.sin(t * 0.6 + i * 1.3)));
    },
  };
}

/** Seconds until the last ring has flown past. */
const DIVE = 0.7;
/** The way in: rings of paper that rush past the eye, so that nobody looks at an empty tunnel before the model stands there. */
function plunge(tones: string[]) {
  const ring = painted(512, 512, (g) => {
    const waves = (r: number) => {
      g.beginPath();
      for (let k = 0; k <= 180; k++) {
        const q = (k / 180) * TAU, wide = r * (1 + 0.035 * Math.abs(Math.sin(q * 9)));
        g.lineTo(256 + Math.cos(q) * wide, 256 + Math.sin(q) * wide);
      }
    };
    g.fillStyle = '#cfcfcf';
    waves(246);
    g.fill();
    g.globalCompositeOperation = 'destination-out';
    waves(142);
    g.fill();
    g.globalCompositeOperation = 'source-over';
    g.strokeStyle = '#ffffff';
    g.lineWidth = 9;
    waves(145);
    g.stroke();
  });
  const n = 7, step = 0.66, rings = many(1, 1, n, new THREE.MeshBasicMaterial({ map: textureOf(ring), transparent: true, depthTest: false, depthWrite: false }), (i, t, o) => {
    o.position.set(0, 2.6, 2);
    o.rotation.z = i * 0.7 + t * 0.8;
    o.scale.setScalar(26 * step ** (n - 1 - i) * 16 ** clamp(t / DIVE));
  });
  rings.mesh.renderOrder = 40;
  for (let i = 0; i < n; i++) rings.mesh.setColorAt(i, new THREE.Color(tones[i % tones.length]));
  return {
    mesh: rings.mesh,
    draw(t: number) {
      rings.mesh.visible = t < DIVE;
      if (t < DIVE) rings.draw(t);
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
