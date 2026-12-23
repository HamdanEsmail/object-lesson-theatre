import * as THREE from 'three';
import { painted } from '../canvas';
import { makeSprite } from '../paper';
import { Ball } from './ball';
import { Strip, sheetOfPicture } from './cut';
import { Halos, Swarm } from './swarm';

/**
 * One small piece of every kind of paper and light that the models are made of. A phone needs up to a tenth of a second to
 * learn how a new kind is drawn, and it should do that before the curtain opens, not in the middle of a scene.
 */
export function* samples(): Generator<THREE.Object3D> {
  const picture = painted(32, 32, (g) => {
    g.fillStyle = '#ffffff';
    g.fillRect(4, 4, 24, 24);
  });
  const paper = makeSprite(picture, { id: 'sample', height: 1 }), swarm = new Swarm(paper, 1), halos = new Halos(1, '#ffffff'), strip = new Strip(1, picture);
  paper.set({}, 0);
  yield paper.group;
  swarm.put(0, 0, 0, 0, 1);
  yield swarm.mesh;
  halos.put(0, 0, 0, 0, 1, 1);
  yield halos.mesh;
  strip.lay((k, out) => out.splice(0, 4, k, 1, k, 0));
  yield strip.group;
  yield sheetOfPicture(picture, 1);
  const card = sheetOfPicture(picture, 1);
  card.material.side = THREE.FrontSide;
  yield card;
  yield new Ball('planet', 1, false).group;
  yield new THREE.InstancedMesh(new THREE.CircleGeometry(1, 3), new THREE.MeshBasicMaterial(), 1);
  const shade = new THREE.PlaneGeometry(1, 1).deleteAttribute('normal').deleteAttribute('uv');
  yield new THREE.Mesh(shade, new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
}
