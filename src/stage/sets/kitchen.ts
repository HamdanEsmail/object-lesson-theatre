import * as THREE from 'three';
import type { FilmKind } from '@shared/words';
import { painted, rimmed, shade, textureOf } from '../canvas';
import { fitFont } from '../cards';
import { cutThing } from '../cut';
import { LOUD, SHOW } from '../fonts';
import { mix } from '../math';
import { cupboards, fridge, herbs, hood, panRail, shelves, stove } from './crockery';
import { door } from './door';
import { DESK, candles, desk, hangingLamp, telephone } from './furniture';
import { type SetStuff, type StageSet, WALL_Z, at, boltPicture, flat, floor, gingham, glowPicture, heart, many, pattern, sky, wall, wood } from './kit';
import { neon } from './office';

/** Height and depth of the cupboards along the wall. */
const HIGH = 1.95, DEEP = 0.75, FRONT = WALL_Z + DEEP;

/**
 * A kitchen at night. Something simmers on the stove, pans swing above the window. In the soap opera it is warm and red; in
 * the detective case it is the scene of the crime, with tape, numbers, a chalk outline and the lamps of a police car outside.
 */
export function kitchen({ table, dress, calm }: SetStuff, kind: FilmKind): StageSet {
  const group = new THREE.Group(), soap = kind === 'soap';
  group.add(floor(tiles(table, soap), 26, 11, 1.4), wall(walls(soap), 26, 10.7, 5.35, WALL_Z, 0.5));

  // the cupboards: two rows, and a sink between them that makes room for the door
  const board = new THREE.MeshLambertMaterial({ map: textureOf(painted(512, 96, (g) => g.drawImage(wood(table, { from: 0.1, to: 0.3, w: 512, h: 96, warm: soap ? 'rgba(255,214,160,.30)' : 'rgba(60,90,140,.35)' }), 0, 0))) });
  const row = (x: number, w: number, doors: number) => {
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, DEEP), board), part = new THREE.Group();
    top.rotation.x = -Math.PI / 2;
    top.receiveShadow = true;
    part.add(at(flat(cupboards(table, w * 90, 180, doors, soap), w, { h: HIGH }), 0, HIGH / 2, FRONT), at(top, 0, HIGH, WALL_Z + DEEP / 2));
    part.position.x = x;
    group.add(part);
    return part;
  };
  row(-6.6, 9, 6);
  row(6.6, 9, 6);
  const sink = row(0, 4.2, 3);

  const window = new THREE.Group();
  window.position.set(0, 4.15, WALL_Z + 0.08);
  const view = flat(sky(dress, 640, 600, !soap), 3.7, { h: 3.5, lit: false, shadow: false });
  const bolt = at(flat(boltPicture(), 1.1, { lit: false, shadow: false }), -0.7, 0.3, 0.05);
  const word = dress.neon;
  const sign = soap || !word ? [] : [false, true].map((glow) => at(flat(neon(word, glow), 2.9, glow ? { glow } : { lit: false, shadow: false }), 0, 0.75, glow ? 0.2 : 0.06, 0.05));
  window.add(view, bolt, ...sign, at(flat(curtains(soap), 5, { shadow: false }), 0, 0.1, 0.16), at(flat(herbs(), 2.4, { shadow: false }), 0.1, -1.72, 0.3));
  group.add(window);

  const cooker = at(flat(stove(soap), 2.55), -4.7, 1.47, FRONT + 0.1);
  const cover = at(flat(hood(soap), 2.9), -4.7, 5.35, WALL_Z + 0.5);
  const fire = at(flat(glowPicture('255,120,40'), 2.6, { h: 1.7, glow: true }), -4.7, 0.95, FRONT + 0.16), shine = at(flat(glowPicture(), 4.6, { glow: true }), -4.7, 4.2, WALL_Z + 0.55);
  const jars = at(flat(shelves(soap), 3.5), 4.75, 4.05, WALL_Z + 0.2);
  group.add(cooker, cover, fire, shine, jars, at(flat(fridge(soap), 2.5, { shadow: false }), 8.2, 2.65, FRONT + 0.12));
  // light that is added is weaker when it is darker, so every puff fades by its colour
  const grey = new THREE.Color(), steam = many(1.3, 1.3, 4, new THREE.MeshBasicMaterial({ map: textureOf(glowPicture('255,244,232')), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), (i, t, o) => {
    const v = (t * 0.22 + i / 4) % 1;
    o.position.set(-5 + 0.18 * Math.sin(v * 5 + i), 2.95 + v * 1.7, FRONT + 0.2);
    o.scale.setScalar(0.35 + 0.8 * v);
    steam.mesh.setColorAt(i, grey.setScalar(0.4 * Math.sin(Math.PI * v)));
    steam.mesh.instanceColor!.needsUpdate = true;
  });
  steam.draw(0);
  group.add(steam.mesh);
  const menu = soap && word ? at(flat(blackboard(word), 2.3, { shadow: false }), 4.75, 6.45, WALL_Z + 0.12, 0.03) : null;
  const rails = [-1, 1].map((side) => {
    const hinge = new THREE.Group();
    const pans = at(flat(panRail(), 4.6), 0, -0.86, 0);
    pans.scale.x = side;
    hinge.add(pans);
    group.add(at(hinge, side * 2.45, 7.75, -2.3));
    return hinge;
  });
  if (menu) group.add(menu);

  const entry = door(kind, { dress }, soap ? { wing: gardenWing, casing: '#fff3dc' } : { leaf: { wood: ['#1f4a52', '#2f6a70', '#173a42'], words: ['Staff', 'Only'] }, casing: '#c9d4d8' });
  group.add(entry.group);
  const scene = soap ? null : crime(table);
  if (scene) group.add(scene);
  const counter = desk(table), hanging = hangingLamp(), phone = telephone(), lamp = at(flat(oilLamp(), 0.95), 0, 1.72, 0.4), light = at(flat(glowPicture(), 3.4, { glow: true }), 0, 1.9, 0.45);
  counter.add(lamp, light);
  const lights = [-1, 1].map((side) => {
    const c = candles();
    group.add(at(c.group, side * 4.3, 0, 1.1));
    return c;
  });
  group.add(counter, hanging.group, phone.group);

  return {
    group, half: 7,
    draw(t, o = {}) {
      const open = o.door !== undefined;
      entry.group.visible = open;
      entry.draw(o.door ?? 0, o.storm ?? 0);
      window.visible = !o.bare && !open;
      sink.visible = !open;
      jars.visible = cover.visible = shine.visible = !o.bare;
      if (menu) menu.visible = !o.bare && !o.closed;
      if (scene) scene.visible = !o.bare && !o.closed;
      rails.forEach((r, i) => {
        r.visible = !o.bare;
        r.rotation.z = 0.018 * Math.sin(t * 1.1 + i * 2) + 0.09 * (o.storm ?? 0) * Math.sin(t * 11 + i);
      });
      steam.draw(t);
      (fire.material as THREE.MeshBasicMaterial).opacity = 0.65 + 0.1 * Math.sin(t * 6.3) + 0.05 * Math.sin(t * 15);
      (shine.material as THREE.MeshBasicMaterial).opacity = 0.55;
      lights.forEach((c, i) => {
        c.group.visible = o.candles !== undefined;
        c.group.position.x = i ? 5.2 : (o.candles ?? 0);
        c.draw(t + i * 4);
      });
      counter.visible = o.desk ?? false;
      lamp.visible = light.visible = o.reading !== undefined;
      lamp.position.x = light.position.x = o.reading ?? 0;
      phone.group.visible = o.phone !== undefined;
      phone.group.position.set(o.phone?.x ?? 0, DESK, 1.5);
      phone.ring(o.phone?.ring ?? 0, t);
      hanging.draw(o.lamp?.x ?? 0, o.lamp?.y ?? 0, o.lamp?.swing ?? 0, o.lamp?.k ?? 0);
      bolt.visible = (o.storm ?? 0) > 0.25;
      (view.material as THREE.MeshBasicMaterial).color.setScalar(1 + (o.storm ?? 0) * 1.6);
    },
    tone({ light: l }, t) {
      if (soap) {
        // the stove and the lamp above it
        l.left = [1, 0.55, 0.24, 1.15];
        l.leftAt = [-4.4, 3.2, -1.4];
        return;
      }
      // the lamps of the police car turn slowly outside the window
      const turn = calm ? 0.5 : 0.5 + 0.5 * Math.sin(t * 2.6);
      l.left = [mix(0.15, 1, turn), 0.16, mix(1, 0.2, turn), 1.5];
      l.right = [mix(1, 0.15, turn), 0.16, mix(0.2, 1, turn), 1.2];
      l.leftAt = [-4, 4.4, -1.6];
      l.rightAt = [4, 4.4, -1.6];
    },
  };
}

/** The floor of the visitor's table, every second tile glazed. */
const tiles = (table: SetStuff['table'], soap: boolean) => painted(1600, 700, (g) => {
  g.drawImage(wood(table, { from: 0.4, to: 1, w: 1600, h: 700, warm: soap ? 'rgba(196,84,58,.62)' : 'rgba(24,6,16,.3)' }), 0, 0);
  g.fillStyle = soap ? 'rgba(255,236,206,.78)' : 'rgba(176,204,222,.42)';
  for (let y = 0; y < 7; y++) for (let x = y % 2; x < 16; x += 2) g.fillRect(x * 100, y * 100, 100, 100);
  g.strokeStyle = 'rgba(40,12,20,.35)';
  g.lineWidth = 4;
  for (let i = 0; i <= 16; i++) g.strokeRect(i * 100, -10, 100, 720);
  for (let i = 0; i <= 7; i++) g.strokeRect(-10, i * 100, 1620, 100);
});

/** Tiles up to the shoulder, a border, and paint above. 79 pixels are one unit. */
const walls = (soap: boolean) => painted(2048, 843, (g) => {
  const W = 2048, tile = 46, edge = 460;
  g.fillStyle = shade(g, [0, 0, 0, edge], soap ? [[0, '#7c1f3c'], [1, '#c8503f']] : [[0, '#151a3c'], [1, '#2b3a68']]);
  g.fillRect(0, 0, W, edge);
  pattern(g, W, edge, 92, (h) => {
    h.fillStyle = soap ? 'rgba(255,196,140,.26)' : 'rgba(140,180,240,.13)';
    heart(h, soap ? 11 : 0.1);
    h.fill();
    if (!soap) h.fillRect(-2, -30, 4, 60);
  });
  g.fillStyle = soap ? '#e9d3b4' : '#28405c';
  g.fillRect(0, edge, W, 843 - edge);
  for (let y = 0; y < 9; y++) for (let x = 0; x < W / tile; x++) {
    const odd = (x + y) % 2;
    g.fillStyle = soap ? (y === 0 ? (odd ? '#2f8f86' : '#fff8ea') : odd ? '#fdf3df' : '#f5e3c6') : y === 0 ? (odd ? '#c9a13a' : '#17263c') : odd ? '#4b6f90' : '#41637f';
    g.fillRect(x * tile + 2, edge + 14 + y * tile, tile - 4, tile - 4);
    g.fillStyle = 'rgba(255,255,255,.22)';
    g.fillRect(x * tile + 5, edge + 17 + y * tile, tile - 14, 5);
  }
});

/** A window with gingham curtains, or with a bare frame and half a blind. */
const curtains = (soap: boolean) => rimmed(1000, 830, (g) => {
  g.fillStyle = soap ? '#fff3dc' : '#c3d0d8';
  g.beginPath();
  g.rect(110, 40, 780, 760);
  g.rect(840, 90, -680, 640);
  g.fill('evenodd');
  g.fillRect(488, 80, 24, 660);
  g.fillRect(150, 400, 700, 18);
  g.fillRect(80, 728, 840, 60);
  if (!soap) {
    for (let i = 0; i < 5; i++) {
      g.fillStyle = shade(g, [0, 90 + i * 30, 0, 112 + i * 30], [[0, '#f5ead2'], [1, '#a99a7c']]);
      g.fillRect(156, 90 + i * 30, 688, 20);
    }
    return;
  }
  for (const side of [-1, 1]) {
    g.save();
    g.beginPath();
    const x = (v: number) => 500 + side * v;
    g.moveTo(x(440), 60);
    g.lineTo(x(120), 60);
    g.quadraticCurveTo(x(170), 360, x(370), 480);
    g.quadraticCurveTo(x(330), 640, x(350), 770);
    g.lineTo(x(470), 770);
    g.closePath();
    g.clip();
    gingham(g, 0, 0, 1000, 830, 44, '#d8344f', '#fff6ea');
    g.fillStyle = 'rgba(120,10,40,.22)';
    for (let i = 0; i < 6; i++) g.fillRect(x(130 + i * 60), 40, 16, 760);
    g.restore();
    g.fillStyle = '#ffd23f';
    g.beginPath();
    g.roundRect(x(410) - 62, 462, 124, 30, 14);
    g.fill();
  }
  g.save();
  g.beginPath();
  g.moveTo(40, 14);
  for (let i = 0; i < 9; i++) g.arc(91 + i * 102, 110, 51, Math.PI, 0, true);
  g.lineTo(960, 14);
  g.closePath();
  g.clip();
  gingham(g, 0, 0, 1000, 180, 44, '#d8344f', '#fff6ea');
  g.restore();
}, 8);

/** A wing of the garden door: one sees the storm through the panes. */
const gardenWing = () => painted(330, 1060, (g) => {
  g.fillStyle = shade(g, [0, 0, 330, 0], [[0, '#e9d3b4'], [0.5, '#fff8ea'], [1, '#d9bd96']]);
  g.beginPath();
  g.rect(0, 0, 330, 1060);
  for (const y of [40, 270, 500]) g.rect(290, y, -250, 200);
  g.fill('evenodd');
  g.strokeStyle = '#2f8f86';
  g.lineWidth = 9;
  g.strokeRect(44, 742, 242, 270);
  g.save();
  g.translate(165, 876);
  g.fillStyle = '#d8344f';
  heart(g, 58);
  g.fill();
  g.restore();
  g.fillStyle = '#c98a1c';
  g.beginPath();
  g.arc(304, 600, 15, 0, 7);
  g.fill();
});

/** The word of the film, written on the board for today's dishes. */
const blackboard = (word: string) => rimmed(620, 420, (g) => {
  g.fillStyle = '#8a5228';
  g.fillRect(12, 12, 596, 396);
  g.fillStyle = '#23332f';
  g.fillRect(40, 40, 540, 340);
  g.fillStyle = '#f4efe2';
  g.textAlign = 'center';
  g.font = `52px ${SHOW}`;
  g.fillText('Today', 310, 128);
  g.fillStyle = '#ffd98a';
  fitFont(g, word, LOUD, 132, 470);
  g.fillText(word, 310, 270);
  g.strokeStyle = 'rgba(244,239,226,.7)';
  g.lineWidth = 6;
  g.beginPath();
  g.moveTo(150, 320);
  g.quadraticCurveTo(310, 350, 470, 316);
  g.stroke();
}, 8);

/** A little oil lamp for the table. */
const oilLamp = () => rimmed(300, 440, (g) => {
  g.fillStyle = '#ffe9a8';
  g.beginPath();
  g.moveTo(104, 270);
  g.bezierCurveTo(60, 170, 118, 130, 116, 40);
  g.lineTo(184, 40);
  g.bezierCurveTo(182, 130, 240, 170, 196, 270);
  g.fill();
  g.fillStyle = '#ff9a2e';
  g.beginPath();
  g.ellipse(150, 218, 20, 42, 0, 0, 7);
  g.fill();
  g.fillStyle = shade(g, [60, 0, 240, 0], [[0, '#1f6b5e'], [0.4, '#4fc0a8'], [1, '#17483f']]);
  g.beginPath();
  g.roundRect(80, 264, 140, 34, 8);
  g.ellipse(150, 350, 88, 62, 0, 0, 7);
  g.roundRect(92, 392, 116, 34, 8);
  g.fill();
}, 8);

/** What the police have left: tape, numbers, and the outline of one of the visitor's things in chalk. */
function crime(table: SetStuff['table']): THREE.Group {
  const group = new THREE.Group();
  const tape = painted(1500, 60, (g) => {
    g.fillStyle = '#ffd21f';
    g.fillRect(0, 0, 1500, 60);
    g.fillStyle = '#1b1626';
    g.font = `40px ${LOUD}`;
    g.textBaseline = 'middle';
    for (let i = 0; i < 5; i++) g.fillText('DO NOT CROSS', 24 + i * 300, 33);
  });
  const strip = (from: [number, number], to: [number, number], sag: number) => {
    const long = Math.hypot(to[0] - from[0], to[1] - from[1]), m = flat(tape, long, { h: 0.36 });
    const bent = new THREE.PlaneGeometry(long, 0.36, 16, 1), place = bent.attributes.position!;
    for (let i = 0; i < place.count; i++) place.setY(i, place.getY(i) - sag * (1 - (2 * place.getX(i) / long) ** 2));
    m.geometry.dispose();
    m.geometry = bent;
    group.add(at(m, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, FRONT + 0.35, Math.atan2(to[1] - from[1], to[0] - from[0])));
  };
  strip([-8.6, 2.5], [-1.2, 1.35], 0.18);
  strip([1.4, 1.5], [9, 2.75], 0.2);
  const thing = table.things.toSorted((a, b) => b.quality - a.quality)[0];
  if (thing) {
    const chalk = flat(outlined(cutThing(table.photo, thing, 380).front), 3.1, { shadow: false, lit: false });
    chalk.rotation.x = -Math.PI / 2;
    group.add(at(chalk, -3.5, 0.02, 0.9, 0.35));
  }
  for (const [i, [x, z]] of ([[-2.5, -1.9], [2.2, -2.1], [5.4, -1.3]] as const).entries()) group.add(at(flat(marker(i + 1), 0.72), x, 0.38, z));
  return group;
}
const marker = (n: number) => rimmed(190, 200, (g) => {
  g.fillStyle = '#ffd21f';
  g.beginPath();
  for (const [x, y] of [[62, 14], [128, 14], [176, 186], [14, 186]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillStyle = '#1b1626';
  g.font = `120px ${LOUD}`;
  g.textAlign = 'center';
  g.fillText(String(n), 95, 150);
}, 6);
/** A dashed line around a shape. */
const outlined = (picture: HTMLCanvasElement) => {
  const { width: w, height: h } = picture, room = 16;
  return painted(w + room * 2, h + room * 2, (g) => {
    const flatShape = painted(w, h, (s) => {
      s.drawImage(picture, 0, 0);
      s.globalCompositeOperation = 'source-in';
      s.fillStyle = '#ffffff';
      s.fillRect(0, 0, w, h);
    });
    for (let i = 0; i < 24; i++) g.drawImage(flatShape, room + Math.cos(i * 0.262) * 11, room + Math.sin(i * 0.262) * 11);
    g.globalCompositeOperation = 'destination-out';
    g.drawImage(flatShape, room, room);
  });
};
