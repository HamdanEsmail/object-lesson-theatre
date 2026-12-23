import * as THREE from 'three';
import type { TablePhoto } from '../api';
import { gold, oval, painted, rimmed, shade, textureOf } from '../canvas';
import { hash } from '../math';
import { at, flat, glowPicture, wood } from './kit';

/** Things that stand in front of the actors, or hang above them. */

/** Everybody who sits at the desk has to look over it. */
export const DESK = 1.05;

/** The desk of the detective, made of the visitor's own table: it hides the legs and fills the empty floor. Out of doors a cloth hangs over it. */
export function desk(table: TablePhoto, cloth?: HTMLCanvasElement): THREE.Group {
  const group = new THREE.Group(), w = 8.4, d = 1.5;
  const front = cloth ?? painted(1300, 170, (g) => {
    g.drawImage(wood(table, { from: 0, to: 0.22, w: 1300, h: 170, warm: 'rgba(120,52,20,.42)' }), 0, 0);
    g.strokeStyle = 'rgba(20,8,0,.55)';
    g.lineWidth = 7;
    for (let i = 0; i < 4; i++) g.strokeRect(26 + i * 318, 34, 294, 118);
    g.fillStyle = 'rgba(255,240,214,.85)';
    g.fillRect(0, 0, 1300, 8);
  });
  const top = painted(1024, 180, (g) => g.drawImage(wood(table, { from: 0, to: 0.25, w: 1024, h: 180, warm: 'rgba(196,110,50,.42)' }), 0, 0));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, DESK), new THREE.MeshLambertMaterial({ map: textureOf(front), ...(cloth ? { alphaTest: 0.5 } : {}) }));
  const lid = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshLambertMaterial({ map: textureOf(top) }));
  lid.rotation.x = -Math.PI / 2;
  lid.receiveShadow = face.receiveShadow = true;
  group.add(at(face, 0, DESK / 2, d), at(lid, 0, DESK, d / 2));
  const paper = flat(notes(), 1);
  paper.rotation.x = -Math.PI / 2;
  group.add(at(paper, -2.4, DESK + 0.02, 0.95, 0.2));
  group.position.z = 0.75;
  return group;
}
const notes = () => rimmed(320, 200, (g) => {
  g.fillStyle = '#fffdf6';
  g.fillRect(10, 10, 300, 180);
  g.strokeStyle = 'rgba(60,80,140,.6)';
  g.lineWidth = 6;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(34, 44 + i * 30);
    g.lineTo(90 + hash(i) * 190, 44 + i * 30);
    g.stroke();
  }
}, 5);

/** The telephone. Its receiver jumps when it rings. */
export function telephone(): { group: THREE.Group; ring(k: number, t: number): void } {
  const group = new THREE.Group();
  const body = at(flat(painted(300, 240, (g) => {
    g.fillStyle = '#fffdf6';
    g.beginPath();
    g.moveTo(80, 50);
    g.lineTo(220, 50);
    g.quadraticCurveTo(236, 150, 292, 236);
    g.lineTo(8, 236);
    g.quadraticCurveTo(64, 150, 80, 50);
    g.fill();
    g.fillStyle = shade(g, [0, 60, 0, 230], [[0, '#d8243f'], [1, '#8c0f28']]);
    g.beginPath();
    g.moveTo(90, 60);
    g.lineTo(210, 60);
    g.quadraticCurveTo(226, 150, 274, 226);
    g.lineTo(26, 226);
    g.quadraticCurveTo(74, 150, 90, 60);
    g.fill();
    g.fillStyle = '#fff6df';
    oval(g, 150, 152, 54, 50);
    g.fill();
    g.fillStyle = '#5a0a1c';
    for (let i = 0; i < 9; i++) {
      oval(g, 150 + Math.cos(i * 0.62 - 2) * 36, 152 + Math.sin(i * 0.62 - 2) * 33, 7, 7);
      g.fill();
    }
  }), 1.25), 0, 0.5, 0);
  const receiver = at(flat(rimmed(340, 120, (g) => {
    g.fillStyle = shade(g, [0, 10, 0, 110], [[0, '#e8405a'], [1, '#98132f']]);
    g.beginPath();
    g.roundRect(14, 40, 84, 66, 22);
    g.roundRect(242, 40, 84, 66, 22);
    g.roundRect(34, 14, 272, 44, 22);
    g.fill();
  }, 8), 1.45), 0, 1.02, 0.05);
  group.add(body, receiver);
  return {
    group,
    ring(k, t) {
      receiver.position.y = 1.02 + 0.16 * k * Math.abs(Math.sin(t * 31));
      receiver.rotation.z = 0.12 * k * Math.sin(t * 43);
      group.rotation.z = 0.05 * k * Math.sin(t * 37);
    },
  };
}

/** A lamp on a long cord with its cone of light. */
export function hangingLamp(): { group: THREE.Group; draw(x: number, y: number, swing: number, k: number): void } {
  const group = new THREE.Group(), HIGH = 9;
  const shadeArt = rimmed(520, 300, (g) => {
    g.fillStyle = shade(g, [40, 0, 480, 0], [[0, '#0f4a36'], [0.35, '#3fb287'], [1, '#0c3c2c']]);
    g.beginPath();
    g.moveTo(210, 20);
    g.lineTo(310, 20);
    g.quadraticCurveTo(350, 130, 498, 232);
    g.lineTo(22, 232);
    g.quadraticCurveTo(170, 130, 210, 20);
    g.fill();
    g.fillStyle = shade(g, [0, 200, 0, 280], [[0, '#fffbe6'], [1, '#ffd98a']]);
    oval(g, 260, 236, 236, 38);
    g.fill();
  }, 9);
  const cone = painted(512, 512, (g) => {
    g.filter = 'blur(9px)';
    g.fillStyle = shade(g, [0, 0, 0, 512], [[0, 'rgba(255,236,176,.85)'], [0.45, 'rgba(255,224,150,.36)'], [1, 'rgba(255,214,130,0)']]);
    g.beginPath();
    for (const [x, y] of [[190, 6], [322, 6], [500, 506], [12, 506]] as const) g.lineTo(x, y);
    g.fill();
  });
  const cord = new THREE.Mesh(new THREE.PlaneGeometry(0.06, HIGH), new THREE.MeshBasicMaterial({ color: '#1c0f14' }));
  const head = flat(shadeArt, 2.3, { lit: false, shadow: false }), light = flat(cone, 5.4, { glow: true }), bulb = flat(glowPicture('255,236,180'), 2.6, { glow: true });
  light.renderOrder = 9;
  const hinge = new THREE.Group();
  hinge.add(at(cord, 0, -HIGH / 2, 0), at(head, 0, -HIGH, 0.02), at(bulb, 0, -HIGH - 0.45, 0.06), at(light, 0, -HIGH - 3.1, 0.04));
  group.add(hinge);
  return {
    group,
    draw(x, y, swing, k) {
      group.visible = k > 0.01;
      hinge.position.set(x, y + HIGH, 0.55);
      hinge.rotation.z = swing;
      (light.material as THREE.MeshBasicMaterial).opacity = 0.62 * k;
      (bulb.material as THREE.MeshBasicMaterial).opacity = 0.9 * k;
    },
  };
}

/** Three candles on a golden arm; the flames lean and tremble slowly. */
export function candles(): { group: THREE.Group; draw(t: number): void } {
  const group = new THREE.Group();
  const stand = flat(rimmed(360, 560, (g) => {
    const metal = gold(g, 0, 0, 360, 560);
    g.strokeStyle = metal;
    g.lineWidth = 22;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(180, 520);
    g.lineTo(180, 220);
    g.moveTo(64, 200);
    g.quadraticCurveTo(70, 330, 180, 330);
    g.quadraticCurveTo(290, 330, 296, 200);
    g.stroke();
    g.fillStyle = metal;
    oval(g, 180, 526, 100, 24);
    g.fill();
    for (const [x, y] of [[64, 190], [180, 160], [296, 190]] as const) {
      g.fillStyle = metal;
      oval(g, x, y + 14, 44, 13);
      g.fill();
      g.fillStyle = shade(g, [x - 24, 0, x + 24, 0], [[0, '#fff8e6'], [1, '#e6cfa6']]);
      g.fillRect(x - 21, y - 118, 42, 128);
    }
  }, 8), 1.7);
  group.add(at(stand, 0, 1.32, 0));
  const fire = textureOf(painted(80, 130, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, 130], [[0, '#ffb02a'], [0.5, '#ffe066'], [1, '#fff8d6']]);
    g.beginPath();
    g.moveTo(40, 4);
    g.quadraticCurveTo(82, 74, 66, 104);
    g.quadraticCurveTo(40, 138, 14, 104);
    g.quadraticCurveTo(-2, 74, 40, 4);
    g.fill();
  }));
  const flames = [[-0.55, 2.42], [0, 2.56], [0.55, 2.42]].map(([x, y]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.24, 0.4).translate(0, 0.2, 0), new THREE.MeshBasicMaterial({ map: fire, transparent: true }));
    group.add(at(m, x!, y! - 0.18, 0.03));
    return m;
  });
  const glow = at(flat(glowPicture(), 4.6, { glow: true }), 0, 2.6, 0.06);
  group.add(glow);
  return {
    group,
    draw(t) {
      flames.forEach((f, i) => {
        f.rotation.z = 0.12 * Math.sin(t * 2.7 + i * 2) + 0.05 * Math.sin(t * 6.1 + i);
        f.scale.y = 1 + 0.12 * Math.sin(t * 5.3 + i * 1.7);
      });
      (glow.material as THREE.MeshBasicMaterial).opacity = 0.62 + 0.06 * Math.sin(t * 2.9);
    },
  };
}
