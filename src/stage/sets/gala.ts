import * as THREE from 'three';
import { gold, halo, painted, shade } from '../canvas';
import { TAU } from '../math';
import { type SetStuff, type StageSet, at, flat, floor, glowPicture, wall, wood } from './kit';
import { questionMark } from './question';

/** The evening gala of the soap opera, where the family votes: velvet, a golden arch of bulbs, three pools of light. */
export function gala({ table }: SetStuff): StageSet {
  const group = new THREE.Group();
  const velvet = painted(1024, 600, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, 600], [[0, '#5c0a2c'], [0.55, '#b51c48'], [1, '#7c0f34']]);
    g.fillRect(0, 0, 1024, 600);
    for (let i = 0; i < 16; i++) {
      g.fillStyle = shade(g, [i * 64, 0, i * 64 + 64, 0], [[0, 'rgba(30,0,14,.55)'], [0.4, 'rgba(255,140,150,.20)'], [1, 'rgba(30,0,14,.55)']]);
      g.fillRect(i * 64, 0, 64, 600);
    }
    for (let i = 0; i < 9; i++) {
      g.fillStyle = halo(g, 57 + i * 114, 0, 6, 120, [[0, '#c4244c'], [1, '#6a0a26']]);
      g.beginPath();
      g.ellipse(57 + i * 114, 0, 60, 92, 0, 0, Math.PI);
      g.fill();
      g.strokeStyle = gold(g, 0, 40, 0, 100);
      g.lineWidth = 8;
      g.stroke();
    }
  });
  group.add(wall(velvet, 19, 10.5, 5.2, -2.6), floor(wood(table, { from: 0.45, to: 1, w: 1200, h: 500, dark: 0.02, warm: 'rgba(150,20,50,.30)' }), 26, 9, 2));
  const pools = [-1, 0, 1].map((i) => {
    const m = at(flat(glowPicture('255,226,170'), 3.4, { h: 2, glow: true }), i * 2.75, 0.03, 0.3);
    m.rotation.x = -Math.PI / 2;
    group.add(m);
    return m;
  });
  const bulb = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.62, 0.62), (flat(glowPicture('255,214,120'), 1, { glow: true }).material as THREE.Material), 26);
  const dummy = new THREE.Object3D(), tone = new THREE.Color();
  for (let i = 0; i < 26; i++) {
    const a = Math.PI * (i / 25);
    dummy.position.set(Math.cos(a) * 6.3, 1.4 + Math.sin(a) * 4.7, -2.4);
    dummy.updateMatrix();
    bulb.setMatrixAt(i, dummy.matrix);
  }
  const ask = questionMark('#ffe98a', '#ff9a2e');
  group.add(bulb, ask.mesh);
  return {
    group, half: 8,
    draw(t) {
      ask.draw(t);
      // the light runs along the arch, slowly
      for (let i = 0; i < 26; i++) bulb.setColorAt(i, tone.setScalar(0.45 + 0.75 * Math.max(0, Math.sin((i / 26) * TAU * 3 - t * 3))));
      bulb.instanceColor!.needsUpdate = true;
      pools.forEach((p, i) => ((p.material as THREE.MeshBasicMaterial).opacity = 0.75 + 0.1 * Math.sin(t * 1.3 + i)));
    },
  };
}
