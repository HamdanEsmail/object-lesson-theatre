import * as THREE from 'three';
import { type Mood, MOODS } from '../../../shared/words';
import { canvas, inkOf } from '../canvas';
import { makeFace } from '../puppet/face';

/** All moods of a face side by side, as a paper would wear it. */
export function faceSheet(): HTMLCanvasElement {
  const moods = Object.keys(MOODS) as Mood[];
  const cell = 230, columns = 8;
  const sheet = canvas(cell * columns, (cell + 24) * Math.ceil(moods.length / columns));
  const g = inkOf(sheet);
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setSize(cell, cell, false);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#c98a4a');
  scene.add(new THREE.AmbientLight(0xffffff, 3));
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.z = 3.4;
  const face = makeFace(1, { lids: '#c98a4a' });
  scene.add(face.mesh);
  g.font = '700 18px system-ui';
  g.textAlign = 'center';
  moods.forEach((mood, i) => {
    face.set({ mood, t: 1.3 });
    renderer.render(scene, camera);
    const x = (i % columns) * cell, y = Math.floor(i / columns) * (cell + 24);
    g.drawImage(renderer.domElement, x, y);
    g.fillStyle = '#fff';
    g.fillText(mood, x + cell / 2, y + cell + 18);
  });
  renderer.dispose();
  return sheet;
}
