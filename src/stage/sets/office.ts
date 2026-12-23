import * as THREE from 'three';
import { type Ink, drop, gold, oval, painted, rimmed, shade } from '../canvas';
import { cutThing } from '../cut';
import { LOUD } from '../fonts';
import { hash } from '../math';
import { door } from './door';
import { DESK, desk, hangingLamp, telephone } from './furniture';
import { type SetStuff, type StageSet, WALL_Z, at, boltPicture, dot, flat, floor, glowPicture, pattern, sky, wall, wood } from './kit';

/** The detective's office: rain on the window, neon from across the street, and a board with too many photos. */
export function office({ table, dress }: SetStuff): StageSet {
  const group = new THREE.Group();
  group.add(
    floor(planks(table), 26, 11, 1.4),
    wall(panels(table), 26, 2.5, 1.25, WALL_Z + 0.03),
    wall(wallpaper(), 26, 11, 5.5, WALL_Z, 0.5),
  );

  const window = new THREE.Group();
  window.position.set(-4.3, 4.35, WALL_Z + 0.08);
  const view = flat(sky(dress, 900, 900, true), 3.9, { lit: false, shadow: false });
  const bolt = at(flat(boltPicture(), 1.1, { lit: false, shadow: false }), 1.1, 0.5, 0.03);
  const word = dress.neon || 'OPEN';
  const sign = at(flat(neon(word, false), 3.3, { lit: false, shadow: false }), 0, 0.75, 0.05, 0.05);
  const shine = at(flat(neon(word, true), 3.3, { glow: true }), 0, 0.75, 0.2, 0.05);
  window.add(view, bolt, sign, at(flat(blinds(), 3.9), 0, 0, 0.12), shine, at(flat(frame(), 4.6), 0, 0, 0.18));
  group.add(window);

  const photos = at(flat(board(table), 5), 4.6, 4.75, WALL_Z + 0.12, -0.015);
  const stripes = at(flat(stripesOfLight(), 6, { glow: true }), 0.2, 5, WALL_Z + 0.06);
  const entry = door('detective', { dress });
  group.add(photos, stripes, entry.group);
  const front = desk(table), phone = telephone(), hanging = hangingLamp();
  const lamp = at(flat(deskLamp(), 1.5), 3.3, 2.05, 1.15);
  const light = at(flat(glowPicture(), 3.6, { glow: true }), 3.6, 1.95, 1.2);
  front.add(at(lamp, 3.3, 2.05, 0.4), at(light, 3.65, 1.9, 0.45));
  group.add(front, phone.group, hanging.group);

  return {
    group, half: 7,
    draw(t, o = {}) {
      // a tired neon sign: it flickers now and then, never faster than three times a second
      const beat = Math.floor(t * 2.5), dim = hash(beat) > 0.86 ? 0.35 : 1;
      (shine.material as THREE.MeshBasicMaterial).opacity = 0.75 * dim;
      (sign.material as THREE.MeshBasicMaterial).color.setScalar(0.5 + 0.5 * dim);
      (light.material as THREE.MeshBasicMaterial).opacity = 0.7;
      entry.draw(o.door ?? 0, o.storm ?? 0);
      entry.group.visible = stripes.visible = photos.visible = window.visible = !o.bare;
      front.visible = o.desk ?? false;
      if (o.closed) entry.group.visible = false;
      lamp.visible = light.visible = o.reading !== undefined;
      lamp.position.x = o.reading ?? 0;
      light.position.x = lamp.position.x + 0.35;
      phone.group.visible = o.phone !== undefined;
      phone.group.position.set(o.phone?.x ?? 0, DESK, 1.5);
      phone.ring(o.phone?.ring ?? 0, t);
      hanging.draw(o.lamp?.x ?? 0, o.lamp?.y ?? 0, o.lamp?.swing ?? 0, o.lamp?.k ?? 0);
      (stripes.material as THREE.MeshBasicMaterial).opacity = 0.32 + 0.04 * Math.sin(t * 0.8);
      stripes.position.x = 0.2 + 0.25 * Math.sin(t * 0.13);
      bolt.visible = (o.storm ?? 0) > 0.25;
      (view.material as THREE.MeshBasicMaterial).color.setScalar(1 + (o.storm ?? 0) * 1.6);
    },
  };
}

const wallpaper = () => painted(2048, 860, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 860], [[0, '#123044'], [0.6, '#1f566b'], [1, '#266a7d']]);
  g.fillRect(0, 0, 2048, 860);
  for (let i = 0; i < 26; i++) {
    g.fillStyle = i % 2 ? 'rgba(140,220,230,.07)' : 'rgba(0,0,0,.10)';
    g.fillRect(i * 80, 0, 40, 860);
  }
  pattern(g, 2048, 860, 80, (h) => {
    h.fillStyle = 'rgba(150,225,220,.14)';
    drop(h, 11);
    h.fill();
  });
});
const panels = (table: SetStuff['table']) => painted(2048, 240, (g) => {
  g.drawImage(wood(table, { from: 0, to: 0.4, w: 2048, h: 240, dark: 0.42 }), 0, 0);
  for (let i = 0; i < 14; i++) {
    g.strokeStyle = 'rgba(20,8,0,.6)';
    g.lineWidth = 6;
    g.strokeRect(12 + i * 147, 44, 122, 172);
    g.strokeStyle = 'rgba(255,220,170,.2)';
    g.lineWidth = 3;
    g.strokeRect(18 + i * 147, 50, 122, 172);
  }
  g.fillStyle = 'rgba(20,8,0,.6)';
  g.fillRect(0, 0, 2048, 16);
});
const planks = (table: SetStuff['table']) => painted(1600, 700, (g) => {
  g.drawImage(wood(table, { from: 0.5, to: 1, w: 1600, h: 700, dark: 0.34 }), 0, 0);
  g.fillStyle = 'rgba(10,4,2,.6)';
  for (let i = 0; i < 9; i++) g.fillRect(0, i * 80, 1600, 5);
});

export function neon(word: string, glow: boolean) {
  return painted(1000, 420, (g) => {
    g.translate(500, 210);
    g.shadowColor = '#ff3f86';
    g.shadowBlur = glow ? 60 : 30;
    g.strokeStyle = '#ff5f9c';
    g.lineWidth = 11;
    g.beginPath();
    g.roundRect(-430, -130, 860, 260, 50);
    g.stroke();
    g.font = `190px ${LOUD}`;
    const k = Math.min(1, 760 / g.measureText(word).width);
    g.scale(k, k);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillStyle = '#ffd0e2';
    g.fillText(word, 0, 12);
    g.fillText(word, 0, 12);
  });
}
const blinds = () => rimmed(900, 900, (g) => {
  for (let i = 0; i < 13; i++) {
    const y = 18 + i * 68;
    // open in the middle, so that the sign can be read
    const thick = i > 0 && i < 6 ? 12 : 26;
    g.fillStyle = shade(g, [0, y, 0, y + thick], [[0, '#f5ead2'], [1, '#b9a884']]);
    g.fillRect(18, y, 864, thick);
  }
  g.fillStyle = 'rgba(120,90,50,.8)';
  for (const x of [190, 700]) g.fillRect(x, 10, 6, 880);
}, 3);
const frame = () => rimmed(1000, 1000, (g) => {
  g.fillStyle = '#5b3018';
  g.beginPath();
  g.rect(10, 10, 980, 980);
  g.rect(922, 78, -844, 844);
  g.fill('evenodd');
  g.strokeStyle = 'rgba(255,210,150,.35)';
  g.lineWidth = 6;
  g.strokeRect(30, 30, 940, 940);
  g.fillStyle = '#5b3018';
  g.fillRect(0, 930, 1000, 66);
}, 8);

/** Cork, photos of the things on this very table, red thread. */
function board(table: SetStuff['table']) {
  const cuts = table.things.slice(0, 5).map((t) => cutThing(table.photo, t, 200));
  return rimmed(1200, 840, (g) => {
    g.fillStyle = '#4a2612';
    g.fillRect(12, 12, 1176, 816);
    g.fillStyle = '#c08d53';
    g.fillRect(40, 40, 1120, 760);
    for (let i = 0; i < 700; i++) {
      g.fillStyle = hash(i) > 0.5 ? 'rgba(90,50,20,.2)' : 'rgba(240,200,140,.2)';
      dot(g, 40 + hash(i + 3) * 1120, 40 + hash(i + 8) * 760, 2 + hash(i) * 4);
    }
    const spots = [[230, 250, -0.06], [590, 220, 0.04], [960, 270, 0.07], [330, 600, 0.05], [1010, 620, -0.05]] as const;
    const thread = (from: number, to: number) => {
      const a = spots[from], b = spots[to];
      if (!a || !b || !cuts[from] || !cuts[to]) return;
      g.strokeStyle = '#e01e3c';
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(a[0], a[1] - 110);
      g.lineTo(b[0], b[1] - 110);
      g.stroke();
    };
    cuts.forEach((cut, i) => {
      const [x, y, turn] = spots[i]!;
      photo(g, x, y, turn, cut.front);
    });
    for (const [a, b] of [[0, 1], [1, 2], [1, 3], [2, 4]] as const) thread(a, b);
    g.save();
    g.translate(690, 630);
    g.rotate(-0.05);
    g.fillStyle = 'rgba(40,16,0,.35)';
    g.fillRect(-142, -92, 300, 200);
    g.fillStyle = '#ffe14d';
    g.fillRect(-150, -100, 300, 200);
    g.fillStyle = '#4a0f2c';
    g.font = `62px ${LOUD}`;
    g.textAlign = 'center';
    g.fillText('WHO', 0, -14);
    g.fillText('DID IT?', 0, 56);
    g.restore();
    spots.forEach(([x, y], i) => {
      if (!cuts[i]) return;
      g.fillStyle = '#e01e3c';
      dot(g, x, y - 110, 15);
    });
  }, 8);
}
function photo(g: Ink, x: number, y: number, turn: number, picture: HTMLCanvasElement) {
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.fillStyle = 'rgba(40,16,0,.35)';
  g.fillRect(-122, -122, 260, 270);
  g.fillStyle = '#fffdf6';
  g.fillRect(-130, -132, 260, 270);
  g.fillStyle = '#9fd3ea';
  g.fillRect(-114, -116, 228, 206);
  const k = Math.min(200 / picture.width, 180 / picture.height);
  g.drawImage(picture, (-picture.width * k) / 2, -13 - (picture.height * k) / 2, picture.width * k, picture.height * k);
  g.strokeStyle = 'rgba(60,40,60,.6)';
  g.lineWidth = 5;
  g.beginPath();
  g.moveTo(-80, 114);
  g.lineTo(60 + hash(x) * 30, 114);
  g.stroke();
  g.restore();
}
const stripesOfLight = () => painted(900, 700, (g) => {
  g.filter = 'blur(6px)';
  g.fillStyle = 'rgba(255,196,120,.55)';
  for (let i = 0; i < 8; i++) {
    g.beginPath();
    for (const [x, y] of [[40, 30], [860, 90], [860, 124], [40, 64]] as const) g.lineTo(x, y + i * 72);
    g.fill();
  }
});
const deskLamp = () => rimmed(420, 560, (g) => {
  g.strokeStyle = gold(g, 60, 0, 260, 500);
  g.lineCap = 'round';
  g.lineWidth = 18;
  g.beginPath();
  g.moveTo(160, 510);
  g.quadraticCurveTo(80, 300, 230, 140);
  g.stroke();
  g.fillStyle = '#1f6b4e';
  oval(g, 160, 520, 100, 24);
  g.fill();
  g.translate(262, 140);
  g.rotate(0.5);
  g.fillStyle = shade(g, [-120, 0, 120, 0], [[0, '#0f4a36'], [0.4, '#38a37c'], [1, '#0c3c2c']]);
  g.beginPath();
  for (const [x, y] of [[-46, -64], [46, -64], [116, 70], [-116, 70]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillStyle = '#fff6cf';
  oval(g, 0, 72, 106, 18);
  g.fill();
}, 8);
