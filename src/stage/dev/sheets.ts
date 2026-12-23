import * as THREE from 'three';
import type { Thing } from '../../../shared/types';
import { type Gesture, type Mood, type Wear, GESTURES, MOODS, WEARS } from '../../../shared/words';
import type { TablePhoto } from '../api';
import { canvas, inkOf } from '../canvas';
import { cutThing } from '../cut';
import { LIGHTS, copyLight } from '../light';
import { Puppet } from '../puppet/body';
import { makeFace } from '../puppet/face';
import { gesticulate } from '../puppet/gestures';
import { moodFace } from '../puppet/moods';
import { rest } from '../puppet/pose';
import { strike } from '../puppet/posture';
import { World } from '../world';

export const loadImage = (url: string) => new Promise<HTMLImageElement>((done, fail) => {
  const i = new Image();
  i.onload = () => done(i);
  i.onerror = () => fail(new Error(`cannot load ${url}`));
  i.src = url;
});
export async function loadTable(name = 'breakfast'): Promise<TablePhoto> {
  const at = `/tables/${name}`;
  const [photo, empty, json] = await Promise.all([
    loadImage(`${at}/photo.jpg`), loadImage(`${at}/empty.jpg`), fetch(`${at}/table.json`).then((r) => r.json() as Promise<{ things: Thing[] }>),
  ]);
  return { photo, empty, things: json.things };
}

/** Pictures side by side with a word under each. */
export function contactSheet(cells: { name: string; draw(): HTMLCanvasElement }[], columns: number): HTMLCanvasElement {
  const first = cells[0]!.draw();
  const w = first.width, h = first.height, foot = 24;
  const sheet = canvas(w * columns, (h + foot) * Math.ceil(cells.length / columns));
  const g = inkOf(sheet);
  g.fillStyle = '#120409';
  g.fillRect(0, 0, sheet.width, sheet.height);
  g.font = '700 17px system-ui';
  g.textAlign = 'center';
  cells.forEach((cell, i) => {
    const x = (i % columns) * w, y = Math.floor(i / columns) * (h + foot);
    g.drawImage(cell.draw(), x, y);
    g.fillStyle = '#ffe7d0';
    g.fillText(cell.name, x + w / 2, y + h + 18);
  });
  return sheet;
}

/** All moods of a face, as a paper would wear it. */
export function faceSheet(): HTMLCanvasElement {
  const world = room(230, 230);
  world.scene.background = new THREE.Color('#c98a4a');
  world.aim({ p: [0, 0, 3.4], l: [0, 0, 0], f: 30 });
  const face = makeFace(1, { lids: '#c98a4a' });
  world.scene.add(face.mesh);
  return contactSheet(names(MOODS).map((mood) => ({
    name: mood,
    draw: () => {
      face.set({ mood, t: 1.3 });
      world.shoot();
      return world.canvas;
    },
  })), 8);
}

const names = <T extends string>(table: Record<T, string>) => Object.keys(table) as T[];

function room(w: number, h: number): World {
  const world = new World(canvas(w, h), { keep: true });
  world.resize(w, h, 1);
  Object.assign(world.light, copyLight(LIGHTS.warm));
  world.lens.vignette = 0;
  world.scene.background = new THREE.Color('#1a7482');
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), new THREE.MeshLambertMaterial({ color: 0x9a5a34 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  world.scene.add(floor);
  world.aim({ p: [0, 2.1, 9.4], l: [0, 1.75, 0], f: 28 });
  return world;
}

const COSTUMES: Record<string, Wear[]> = {
  t1: ['fedora', 'trench'], t2: ['tophat', 'monocle'], t3: ['glasses', 'tie'], t4: ['curlers', 'pearls'], t5: ['cap', 'badge'],
  t6: ['pearls', 'flower'], t7: ['moustache', 'bow'], t8: ['eyepatch', 'scarf'],
};

/** Every thing of a table, undressed and dressed. */
export async function castSheet(name?: string): Promise<HTMLCanvasElement> {
  const table = await loadTable(name);
  const world = room(400, 440);
  const wears = Object.values(COSTUMES);
  const cells = [false, true].flatMap((dressed) => table.things.map((thing, i) => {
    const puppet = new Puppet(cutThing(table.photo, thing), { cm: thing.cm, wears: dressed ? wears[i % wears.length] : [], seed: i });
    puppet.group.visible = false;
    world.scene.add(puppet.group);
    const moods = names(MOODS), mood = moods[(i * 2 + (dressed ? 1 : 0)) % moods.length]!;
    return { name: `${thing.name}, ${mood}`, draw: () => alone(world, puppet, () => act(puppet, mood)) };
  }));
  return contactSheet(cells, table.things.length);
}

function act(puppet: Puppet, mood: Mood, gesture?: Gesture, q = 0.8, to = 1) {
  const { pose, build } = puppet;
  rest(pose, build);
  moodFace(mood, pose.mask);
  strike(mood, pose, build, 1.32, 1.2);
  if (gesture) gesticulate(gesture, pose, build, q, 2, to);
}
function alone(world: World, puppet: Puppet, pose: () => void) {
  world.scene.traverse((o) => { if (o.userData.puppet) o.visible = false; });
  puppet.group.userData.puppet = true;
  pose();
  puppet.draw(1.32);
  world.shoot();
  puppet.group.visible = false;
  return world.canvas;
}

async function one(id: string, wears: Wear[], name?: string) {
  const table = await loadTable(name);
  const thing = table.things.find((t) => t.id === id)!;
  const world = room(330, 330);
  const puppet = new Puppet(cutThing(table.photo, thing), { cm: thing.cm, wears, seed: 3 });
  world.scene.add(puppet.group);
  return { world, puppet };
}
export async function moodSheet(id = 't1'): Promise<HTMLCanvasElement> {
  const { world, puppet } = await one(id, []);
  return contactSheet(names(MOODS).map((mood) => ({ name: mood, draw: () => alone(world, puppet, () => act(puppet, mood)) })), 8);
}
/** All gestures of one thing, or one of them from its beginning to its end: `gestures t6`, `gestures t6 yawn`. */
/** Moments of a line, for a gesture that is looked at alone. */
const TIMES = [0.15, 0.4, 0.7, 1.1, 1.4, 1.6, 1.8, 2.1, 2.3, 2.55, 2.9];
export async function gestureSheet(words = 't6', name?: string): Promise<HTMLCanvasElement> {
  const [id = 't6', only] = words.split(' '), { world, puppet } = await one(id, ['pearls'], name);
  if (only) return contactSheet(only.split(',').flatMap((g) => TIMES.map((q) => ({ name: `${g} ${q}`, draw: () => alone(world, puppet, () => act(puppet, 'calm', g as Gesture, q)) }))), TIMES.length);
  return contactSheet(names(GESTURES).map((g) => ({ name: g, draw: () => alone(world, puppet, () => act(puppet, 'calm', g)) })), 8);
}
export async function wearSheet(words = 't1', name?: string, cast?: string): Promise<HTMLCanvasElement> {
  const table = await loadTable(name), asked = words.split(/[ ,]+/), clothes = names(WEARS).filter((w) => asked.includes(w));
  const things = table.things.filter((t) => (cast ? cast.split(',') : clothes.length ? [t.id] : asked).includes(t.id));
  const world = room(300, 330);
  return contactSheet(things.flatMap((thing) => {
    const cut = cutThing(table.photo, thing);
    return (clothes.length ? clothes : names(WEARS)).map((wear) => {
      const puppet = new Puppet(cut, { cm: thing.cm, wears: [wear], seed: 3 });
      puppet.group.visible = false;
      world.scene.add(puppet.group);
      return { name: `${thing.name}, ${wear}`, draw: () => alone(world, puppet, () => act(puppet, 'happy')) };
    });
  }), clothes.length || 8);
}
