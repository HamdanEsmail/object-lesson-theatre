import * as THREE from 'three';
import { halo, painted, rimmed, shade, textureOf } from '../canvas';
import { type Rgb, css, scaled, vivid } from '../colour';
import { TAU, hash } from '../math';
import { plainPaper } from '../paper-material';
import type { StageSet } from './kit';

/** Turning rays behind a star card, in the colour of the star. Without petals where nothing is to be celebrated. */
export function burst(colour: Rgb, festive = true): StageSet {
  const group = new THREE.Group();
  const base = vivid(colour, 1.5);
  const rays = painted(1024, 1024, (g) => {
    for (let i = 0; i < 24; i++) {
      g.fillStyle = css(scaled(base, i % 2 ? 0.62 : 0.86));
      g.beginPath();
      g.moveTo(512, 512);
      g.arc(512, 512, 740, (i / 24) * TAU, ((i + 1.04) / 24) * TAU);
      g.fill();
    }
    g.fillStyle = halo(g, 512, 512, 20, 520, [[0, 'rgba(255,244,224,.85)'], [0.28, 'rgba(255,226,210,.32)'], [1, 'rgba(10,0,20,.42)']]);
    g.fillRect(0, 0, 1024, 1024);
  });
  const disc = new THREE.Mesh(new THREE.CircleGeometry(15, 48), new THREE.MeshBasicMaterial({ map: textureOf(rays) }));
  disc.position.set(0, 2.4, -6);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 16), new THREE.MeshLambertMaterial({ color: css(scaled(base, 0.5)) }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = 1.5;
  ground.receiveShadow = true;
  const petals = festive ? new Petals(26) : null;
  group.add(disc, ground);
  if (petals) group.add(petals.mesh);
  return {
    group, half: 9,
    draw(t) {
      disc.rotation.z = t * 0.1;
      petals?.draw(t);
    },
  };
}

/** Cut paper rays that turn behind everybody at the great moment. */
export function rays([a, b]: readonly [string, string]): THREE.Mesh {
  const picture = painted(1024, 1024, (g) => {
    for (let i = 0; i < 20; i++) {
      g.fillStyle = i % 2 ? a : b;
      g.beginPath();
      g.moveTo(512, 512);
      g.arc(512, 512, i % 2 ? 508 : 470, (i / 20) * TAU, ((i + 1.02) / 20) * TAU);
      g.fill();
    }
    g.fillStyle = halo(g, 512, 512, 10, 420, [[0, 'rgba(255,252,230,.95)'], [0.4, 'rgba(255,244,200,.45)'], [1, 'rgba(255,240,190,0)']]);
    g.fillRect(0, 0, 1024, 1024);
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true }));
  mesh.position.set(0, 2.3, -2.1);
  return mesh;
}

/** Falling pieces of paper: rose petals, or confetti. */
export class Petals {
  readonly mesh: THREE.InstancedMesh;
  private readonly dummy = new THREE.Object3D();
  constructor(private readonly n: number, private readonly confetti = false) {
    const map = textureOf(confetti ? painted(16, 10, (g) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, 16, 10);
    }) : rimmed(128, 128, (g) => {
      g.fillStyle = shade(g, [0, 12, 0, 116], [[0, '#ff7d9c'], [1, '#e3204f']]);
      g.beginPath();
      g.moveTo(64, 12);
      g.bezierCurveTo(112, 30, 112, 96, 64, 116);
      g.bezierCurveTo(16, 96, 16, 30, 64, 12);
      g.fill();
    }, 5));
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(confetti ? 0.25 : 0.44, confetti ? 0.15 : 0.44), plainPaper(map), n);
    this.mesh.frustumCulled = false;
    if (!confetti) return;
    const colours = [0xff5f86, 0xffd23f, 0x3fc1c9, 0x9b5de5, 0xff8c42, 0xfffdf6].map((c) => new THREE.Color(c));
    for (let i = 0; i < n; i++) this.mesh.setColorAt(i, colours[i % colours.length]!);
  }
  draw(t: number, x = 0, top = 8.4) {
    const { dummy } = this;
    for (let i = 0; i < this.n; i++) {
      const speed = 0.5 + hash(i + 8) * 0.7, phase = hash(i + 6) * 9;
      dummy.position.set(x + (hash(i) - 0.5) * 15 + Math.sin(t * 1.3 + phase) * 0.7, top - ((t * speed * 1.5 + phase) % (top + 1)), -3 + hash(i + 4) * 7);
      // paper spins, a petal rocks like a boat and never shows its thin side for long
      if (this.confetti) dummy.rotation.set(t * 2.1 * speed + phase, t * 1.7 + phase, Math.sin(t + phase));
      else dummy.rotation.set(1.05 * Math.sin(t * 2.1 * speed + phase), 0.9 * Math.sin(t * 1.7 + phase), t * 0.8 * speed + phase);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
