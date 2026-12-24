import * as THREE from 'three';
import type { FilmKind, TimeOfDay } from '@shared/words';
import { type Ink, painted, shade, textureOf } from '../canvas';
import { hash, mix } from '../math';
import { plainPaper } from '../paper-material';
import { door } from './door';
import { SKIES, type SetStuff, type StageSet, WALL_Z, at, boltPicture, dot, flat, floor, glowPicture, heart, many, pattern, wall, wood } from './kit';
import { flapBoard, lockers, mask, planeDoor, rack, seat, strap, tableLamp } from './luggage';
import { movables } from './movables';
import { cloud, fallen, ridge, sunMoon } from './scenery';

/** The wall is 26 units wide and as high as its picture; from a height above the floor to a line of the picture. */
const WIDE = 26, HIGH = 10.7, UNIT = 2048 / WIDE, line = (y: number) => (HIGH - y) * UNIT;
/** The windows: how far apart, how large, how round, and how high their middle is. */
const PLANE = { step: 3.25, w: 1.95, h: 2.75, round: 0.95, y: 3.75 }, TRAIN = { step: 4.33, w: 3.1, h: 2.6, round: 0.4, y: 3.75 };

/**
 * On the way: an airliner with clouds behind oval windows and seats of velvet, or a night train, where the lamps of the
 * stations sweep through the carriage. Whatever hangs from the ceiling swings.
 */
export function cabin({ table, dress, calm }: SetStuff, kind: FilmKind, vehicle: 'plane' | 'train'): StageSet {
  const group = new THREE.Group(), flying = vehicle === 'plane', pane = flying ? PLANE : TRAIN, { time, weather } = dress;
  const dark = time === 'night' || time === 'evening', wet = weather === 'rain' || weather === 'storm';

  // outside, seen through the holes in the wall
  const outside: THREE.MeshBasicMaterial[] = [];
  const far = (picture: HTMLCanvasElement, w: number, h: number | undefined, x: number, y: number, back: number) => {
    const m = flat(picture, w, { ...(h ? { h } : {}), lit: false, shadow: false });
    outside.push(m.material as THREE.MeshBasicMaterial);
    group.add(at(m, x, y, WALL_Z - back));
    return m;
  };
  const backdrop = far(heavens(time, dark && !wet), 44, 9, 0, 4, 2.4);
  (backdrop.material as THREE.MeshBasicMaterial).transparent = false;
  if (!(dark && dress.moonless)) far(sunMoon(dark), 1.7, undefined, 3.5, 4.5, 2.2);
  const drift = [0, 1].map((k) => {
    const picture = cloud(k + 2, wet, time), w = flying ? 3.4 - k : 2.4;
    const material = new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthWrite: false });
    const clouds = many(w, (w * picture.height) / picture.width, 5, material, (i, t, o) => {
      const speed = flying ? 1.5 + k * 0.9 : 0.25;
      o.position.set(18 - ((hash(i + k * 9) * 7 + i * 7.2 + t * speed) % 36), (flying ? 2.4 + k * 1.1 : 4.4) + 1.1 * hash(i + 40 + k * 7), WALL_Z - 1.9 + k * 0.4);
    });
    outside.push(material);
    group.add(clouds.mesh);
    return clouds;
  });
  const hills = flying ? [] : [{ seed: 2, y: 2.9, back: 1.7, speed: 0.022 }, { seed: 5, y: 2.2, back: 1.3, speed: 0.07 }].map(({ seed, y, back, speed }) => {
    const m = far(ridge(1200, 200, { seed, rough: 0, colours: ['#6fae6a', '#3f8a5a'], time, haze: seed === 2 ? 1 : 0.7, snow: weather === 'snow' }), 40, 3, 0, y, back), { map } = m.material as THREE.MeshBasicMaterial;
    map!.wrapS = THREE.MirroredRepeatWrapping;
    map!.repeat.x = 2;
    return { map: map!, speed };
  });
  const poles = flying ? null : many(0.16, 5, 3, new THREE.MeshBasicMaterial({ color: '#1a1230' }), (i, t, o) => o.position.set(20 - ((i * 13.4 + t * 13) % 40), 3, WALL_Z - 1));
  if (poles) group.add(poles.mesh);
  const falling = weather === 'clear' || weather === 'fog' ? null : fallen(weather === 'snow', [WALL_Z - 0.9, WALL_Z - 0.3]);
  if (falling) group.add(falling.mesh);
  const bolt = at(flat(boltPicture(), 1.3, { lit: false, shadow: false }), -pane.step + 0.2, pane.y + 0.2, WALL_Z - 0.6);
  group.add(bolt);

  // the wall with its windows, the carpet, and what hangs above
  const side = wall(flying ? planeWall() : trainWall(table), WIDE, HIGH, HIGH / 2, WALL_Z, 0.5);
  (side.material as THREE.Material).alphaTest = 0.5;
  group.add(side, floor(carpet(table, flying), 26, 11, 1.4));
  const above = at(flat(flying ? lockers() : rack(), 24), 0, 7.35, WALL_Z + 0.95);
  const board = dress.neon ? at(flat(flapBoard(dress.neon, flying), 4.4), 0, 6.15, WALL_Z + 1.25) : null;
  group.add(above);
  if (board) group.add(board);
  const lamps = many(2.3, 2.3, 6, new THREE.MeshBasicMaterial({ map: textureOf(glowPicture()), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), (i, _, o) => o.position.set((i - 2.5) * pane.step, pane.y + 0.55, WALL_Z + 0.2));
  lamps.draw(0);
  group.add(lamps.mesh);

  const chair = seat(flying), seats = many(2.05, (2.05 * chair.height) / chair.width, 6, plainPaper(textureOf(chair)), (i, _, o) => {
    o.position.set((i < 3 ? -1 : 1) * (4 + (i % 3) * 2.15), 1.4, WALL_Z + 1.05);
  });
  seats.mesh.castShadow = seats.mesh.receiveShadow = true;
  seats.draw(0);
  group.add(seats.mesh);

  // In the train the straps swing all the time. In the plane masks fall from the ceiling, but only when lightning strikes.
  let shaking = 0;
  const hung = flying ? mask() : strap(), hanging = many(flying ? 0.62 : 0.5, flying ? 2.4 : 1.7, 9, plainPaper(textureOf(hung)), (i, t, o) => {
    const swing = (calm ? 0.02 : 0.09) * Math.sin(t * 2.1 + i * 0.12) + 0.22 * shaking * Math.sin(t * 13 + i);
    const x = (i - 4) * (flying ? 1.63 : 1.7), y = flying ? 9.2 - 2.3 * Math.min(1, shaking * 1.6) : 6.9, long = flying ? 1.2 : 0.85;
    o.position.set(x + Math.sin(swing) * long, y - Math.cos(swing) * long, flying ? WALL_Z + 1.4 : -1.9);
    o.rotation.z = swing;
  });
  group.add(hanging.mesh);

  const entry = door(kind, { dress }, flying ? { wing: planeDoor, casing: '#fff6e6' } : { leaf: { wood: ['#4a1f14', '#7a3420', '#3a160e'], words: ['Dining', 'Car'] }, casing: '#d9a441' });
  const things = movables(table, tableLamp());
  group.add(entry.group, things.group);

  return {
    group, half: 7,
    draw(t, o = {}) {
      shaking = o.storm ?? 0;
      drift.forEach((d) => d.draw(t));
      for (const { map, speed } of hills) map.offset.x = (t * speed) % 2;
      poles?.draw(t);
      falling?.draw(t);
      bolt.visible = shaking > 0.25;
      entry.group.visible = o.door !== undefined;
      entry.draw(o.door ?? 0, shaking);
      const free = !o.bare;
      above.visible = seats.mesh.visible = free;
      if (board) board.visible = free && !o.closed;
      hanging.mesh.visible = free && !o.closed && (!flying || shaking > 0.02);
      hanging.draw(t);
      above.position.y = 7.35 + 0.05 * shaking * Math.sin(t * 31);
      things.draw(t, o);
      const flash = (1 + shaking * 1.4) * (1 - 0.5 * (o.lamp?.k ?? 0)); // under the lamp of the interrogation nobody sees the landscape
      for (const m of outside) m.color.setScalar(flash);
    },
    tone({ light: l }, t) {
      if (flying) {
        // the sun or the moon lies on the clouds and shines in from outside
        l.right = [1, dark ? 0.62 : 0.9, 0.7, 0.9];
        l.rightAt = [5.5, 4.4, -1.6];
        return;
      }
      // the lamp of a station flies past
      const way = calm ? 0.5 : (t % 3.4) / 3.4, k = Math.sin(Math.PI * way) ** 2;
      l.left = [1, 0.74, 0.38, 0.35 + 1.5 * k];
      l.leftAt = [mix(8, -8, way), 4.6, -1.1];
    },
  };
}

const heavens = (time: TimeOfDay, stars: boolean) => painted(1100, 225, (g) => {
  const [top, middle, low] = SKIES[time];
  g.fillStyle = shade(g, [0, 0, 0, 225], [[0, top], [0.5, middle], [1, low]]);
  g.fillRect(0, 0, 1100, 225);
  g.fillStyle = '#fffbe6';
  if (stars) for (let i = 0; i < 90; i++) dot(g, hash(i) * 1100, hash(i + 200) * 170, 0.7 + 1.3 * hash(i + 50) ** 2);
});
/** Cuts the row of windows out of the wall and lays a frame around each. */
function windows(g: Ink, o: typeof PLANE, frame: string, edge: string): void {
  const each = (grow: number, job: () => void) => {
    for (let i = -4; i <= 4; i++) {
      const w = (o.w + grow) * UNIT, h = (o.h + grow) * UNIT;
      g.beginPath();
      g.roundRect(1024 + i * o.step * UNIT - w / 2, line(o.y) - h / 2, w, h, (o.round + grow / 2) * UNIT);
      job();
    }
  };
  g.fillStyle = '#fffdf6';
  each(0.62, () => g.fill());
  g.fillStyle = frame;
  each(0.5, () => g.fill());
  g.fillStyle = edge;
  each(0.12, () => g.fill());
  g.globalCompositeOperation = 'destination-out';
  each(0, () => g.fill());
  g.globalCompositeOperation = 'source-over';
}
/** A small lamp with a shade on the wall between two windows. */
function sconces(g: Ink, step: number, y: number, shadeColour: string): void {
  for (let i = -4; i < 4; i++) {
    const x = 1024 + (i + 0.5) * step * UNIT, v = line(y);
    g.fillStyle = '#c98a1c';
    g.fillRect(x - 4, v - 14, 8, 44);
    g.fillStyle = '#fffdf6';
    g.beginPath();
    for (const [a, b] of [[-17, -50], [17, -50], [32, 2], [-32, 2]] as const) g.lineTo(x + a, v + b);
    g.fill();
    g.fillStyle = shadeColour;
    g.beginPath();
    for (const [a, b] of [[-13, -45], [13, -45], [25, -3], [-25, -3]] as const) g.lineTo(x + a, v + b);
    g.fill();
  }
}
const planeWall = () => painted(2048, 843, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 843], [[0, '#c9566f'], [0.38, '#f0a58c'], [0.5, '#ffe3c0'], [0.8, '#ffeed6']]);
  g.fillRect(0, 0, 2048, 843);
  pattern(g, 2048, 560, 84, (h) => {
    h.fillStyle = 'rgba(255,255,255,.22)';
    heart(h, 10);
    h.fill();
  });
  g.fillStyle = '#1f9a90';
  g.fillRect(0, line(1.75), 2048, 843);
  g.fillStyle = '#e8b04a';
  g.fillRect(0, line(1.86), 2048, 9);
  g.fillStyle = 'rgba(255,255,255,.16)';
  for (let i = 0; i < 40; i++) g.fillRect(i * 52, line(1.7), 24, 200);
  g.fillStyle = 'rgba(140,40,60,.20)';
  for (let i = -4; i < 4; i++) g.fillRect(1024 + (i + 0.5) * PLANE.step * UNIT - 2, 0, 4, line(1.86));
  sconces(g, PLANE.step, 3.95, '#ff8aa8');
  windows(g, PLANE, '#f3cfa0', '#c98a5a');
});
const trainWall = (table: SetStuff['table']) => painted(2048, 843, (g) => {
  g.drawImage(wood(table, { from: 0.1, to: 0.5, w: 2048, h: 843, warm: 'rgba(92,30,14,.62)' }), 0, 0);
  g.fillStyle = shade(g, [0, 0, 0, line(5.6)], [[0, '#123a3c'], [1, '#1d5a58']]);
  g.fillRect(0, 0, 2048, line(5.6));
  g.strokeStyle = '#d9a441';
  g.lineWidth = 5;
  for (const y of [5.6, 1.9]) g.strokeRect(-10, line(y), 2068, 8);
  // inlaid panels below and between the windows
  for (let i = -4; i <= 4; i++) {
    const x = 1024 + i * TRAIN.step * UNIT;
    g.strokeStyle = 'rgba(255,206,120,.75)';
    g.lineWidth = 4;
    g.strokeRect(x - 140, line(1.6), 280, 1.3 * UNIT);
    g.save();
    g.translate(x, line(0.95));
    g.rotate(Math.PI / 4);
    g.fillStyle = 'rgba(255,206,120,.55)';
    g.fillRect(-19, -19, 38, 38);
    g.restore();
  }
  sconces(g, TRAIN.step, 3.95, '#e8515f');
  windows(g, TRAIN, '#7a3a1c', '#e0ab4c');
});

/** The visitor's table with a long carpet on it. */
const carpet = (table: SetStuff['table'], flying: boolean) => painted(1600, 700, (g) => {
  g.drawImage(wood(table, { from: 0.4, to: 1, w: 1600, h: 700, warm: flying ? 'rgba(255,196,150,.28)' : 'rgba(40,12,16,.34)' }), 0, 0);
  const [base, trim, dots] = flying ? ['#c93f63', '#ffd98a', '#ffb0b8'] : ['#6a1626', '#d9a441', '#a83a44'];
  g.fillStyle = trim!;
  g.fillRect(0, 170, 1600, 330);
  g.fillStyle = base!;
  g.fillRect(0, 186, 1600, 298);
  g.fillStyle = dots!;
  for (let i = 0; i < 20; i++) for (const y of [262, 410]) {
    g.save();
    g.translate(i * 80 + (y === 410 ? 40 : 0), y);
    g.scale(1.5, 0.8);
    if (flying) heart(g, 13);
    else g.rotate(Math.PI / 4), g.beginPath(), g.rect(-10, -10, 20, 20);
    g.fill();
    g.restore();
  }
});
