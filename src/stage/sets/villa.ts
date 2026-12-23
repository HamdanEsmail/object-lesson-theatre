import * as THREE from 'three';
import { drop, gold, oval, painted, rimmed, shade } from '../canvas';
import { cutThing } from '../cut';
import { TAU, hash } from '../math';
import { paintFace, styleFor } from '../puppet/paint-face';
import { moodFace } from '../puppet/moods';
import { door } from './door';
import { candles } from './furniture';
import { type SetStuff, type StageSet, WALL_Z, at, boltPicture, dot, flat, floor, glowPicture, heart, pattern, sky, wall, wood } from './kit';

/** The drawing room of every soap opera: too much gold, a moon, and an ancestor who disapproves. */
export function villa({ table, dress, gentle }: SetStuff): StageSet {
  const group = new THREE.Group();
  group.add(
    floor(wood(table, { from: 0.5, to: 1, w: 1600, h: 700, dark: 0.06 }), 26, 11, 1.4),
    wall(wood(table, { from: 0, to: 0.5, w: 2000, h: 300, dark: 0.3 }), 26, 2.6, 1.3, WALL_Z),
    wall(wallpaper(), 26, 9.4, 7.1, WALL_Z + 0.02, 0.5),
  );
  const rug = flat(rugPicture(gentle ? QUIET_RUG : RUG), 11.5, { h: 4.6, shadow: false });
  rug.rotation.x = -Math.PI / 2;
  group.add(at(rug, 0, 0.012, 0.1));

  // window
  const window = new THREE.Group();
  window.position.set(0, 3.5, WALL_Z + 0.08);
  const view = flat(sky(dress, 640, 880, false), 4, { h: 5.2, lit: false, shadow: false });
  const bolt = at(flat(boltPicture(), 1.4, { lit: false, shadow: false }), -0.9, 0.9, 0.05);
  window.add(view, bolt, at(flat(windowFrame(), 4.9), 0, 0.05, 0.16));
  group.add(window);

  const portrait = ancestor(table);
  if (portrait) group.add(at(portrait, -5.3, 4.1, WALL_Z + 0.12, 0.03));
  const mirror = at(flat(heartFrame(), 1.7), 5.3, 4.2, WALL_Z + 0.12, -0.04);
  group.add(mirror);

  const glow = glowPicture();
  const lights: THREE.Mesh[] = [];
  for (const x of [-3.35, 3.35]) {
    group.add(at(flat(wallLamp(), 0.85), x, 3.5, WALL_Z + 0.2));
    const shine = at(flat(glow, 3.6, { glow: true }), x, 3.7, WALL_Z + 0.24);
    lights.push(shine);
    group.add(shine);
  }
  const chandelier = new THREE.Group();
  chandelier.position.set(-3.1, 8.6, -1.4);
  const crystal = flat(chandelierPicture(), 3.8);
  crystal.geometry.translate(0, -1.5, 0);
  const chain = new THREE.Mesh(new THREE.PlaneGeometry(0.08, 8), new THREE.MeshLambertMaterial({ color: '#c98a1c' }));
  chain.position.set(0, 3.9, -0.02); // an upright picture sees high up
  chandelier.add(crystal, chain);
  group.add(chandelier);

  const entry = door('soap', { dress });
  const fire = [-1, 1].map((side) => {
    const c = candles();
    group.add(at(c.group, side * 4.3, 0, 1.1));
    return c;
  });
  group.add(entry.group);

  return {
    group, half: 7,
    draw(t, o = {}) {
      window.visible = !o.bare && o.door === undefined;
      entry.group.visible = o.door !== undefined;
      entry.draw(o.door ?? 0, o.storm ?? 0);
      fire.forEach((c, i) => {
        c.group.visible = o.candles !== undefined;
        c.group.position.x = i ? 5.2 : (o.candles ?? 0);
        c.draw(t + i * 4);
      });
      chandelier.rotation.z = 0.02 * Math.sin(t * 0.9) + 0.1 * (o.storm ?? 0) * Math.sin(t * 9);
      lights.forEach((l, i) => ((l.material as THREE.MeshBasicMaterial).opacity = 0.62 + 0.05 * Math.sin(t * 7 + i * 2) + 0.03 * Math.sin(t * 17 + i)));
      bolt.visible = (o.storm ?? 0) > 0.25;
      (view.material as THREE.MeshBasicMaterial).color.setScalar(1 + (o.storm ?? 0) * 1.6);
    },
  };
}

const wallpaper = () => painted(2048, 740, (g) => {
  const W = 2048, H = 740;
  g.fillStyle = shade(g, [0, 0, 0, H], [[0, '#0a2f3d'], [0.55, '#12596a'], [1, '#1c7a88']]);
  g.fillRect(0, 0, W, H);
  pattern(g, W, H, 118, (h) => {
    h.strokeStyle = 'rgba(150,225,220,.22)';
    h.fillStyle = 'rgba(150,225,220,.14)';
    h.lineWidth = 4;
    for (const [a, b] of [[40, 48], [26, 31]] as const) {
      h.beginPath();
      h.moveTo(0, -b - 10);
      h.bezierCurveTo(a * 0.5, -b, a, -b * 0.4, a, b * 0.15);
      h.bezierCurveTo(a, b * 0.75, a * 0.4, b, 0, b);
      h.bezierCurveTo(-a * 0.4, b, -a, b * 0.75, -a, b * 0.15);
      h.bezierCurveTo(-a, -b * 0.4, -a * 0.5, -b, 0, -b - 10);
      h.stroke();
    }
    heart(h, 9);
    h.fill();
    h.translate(59, 0);
    h.fillStyle = 'rgba(255,210,120,.36)';
    heart(h, 8);
    h.fill();
  });
  g.fillStyle = gold(g, 0, H - 76, 0, H - 58);
  g.fillRect(0, H - 76, W, 16);
  for (let i = 0; i < 35; i++) {
    g.fillStyle = '#7c1234';
    g.strokeStyle = '#e9b53a';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(30 + i * 60, H - 58, 30, 0, Math.PI);
    g.fill();
    g.stroke();
  }
});

const RUG = ['#fffdf6', '#6f1240', '#f6dfe6', '#a01c4a', '#f8e9ea', '#c93a66', '#fbf0ee', '#a01c4a', '#f6dfe6', '#e9b53a'], QUIET_RUG = ['#d9c6ae', '#3f5a68', '#4a6877'];
const rugPicture = (rings: readonly string[]) => painted(1400, 760, (g) => {
  rings.forEach((colour, i) => {
    g.fillStyle = colour;
    oval(g, 700, 380, 690 - i * 66, 370 - i * 36);
    g.fill();
  });
});

const windowFrame = () => painted(900, 1160, (g) => {
  const arch = (x: number, y: number, w: number, h: number) => {
    g.moveTo(x, y + h);
    g.lineTo(x, y + w / 2);
    g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0);
    g.lineTo(x + w, y + h);
    g.closePath();
  };
  g.fillStyle = '#fffdf6';
  g.beginPath();
  arch(8, 8, 884, 1140);
  arch(96, 96, 708, 980);
  g.fill('evenodd');
  g.fillStyle = gold(g, 0, 0, 900, 1160);
  g.beginPath();
  arch(26, 26, 848, 1112);
  arch(82, 82, 736, 1004);
  g.fill('evenodd');
  g.fillStyle = '#fff7e2';
  g.fillRect(436, 60, 28, 1040);
  g.fillRect(80, 560, 740, 26);
  g.fillRect(80, 820, 740, 22);
  g.fillStyle = '#fffdf6';
  g.fillRect(0, 1074, 900, 86);
  g.fillStyle = gold(g, 0, 1080, 900, 1160);
  g.fillRect(12, 1086, 876, 62);
});

/** One of the visitor's things in oil, as the stern head of the family. */
function ancestor(table: SetStuff['table']): THREE.Mesh | null {
  const thing = table.things.toSorted((a, b) => b.quality - a.quality || b.cm - a.cm).at(-1);
  if (!thing) return null;
  const cut = cutThing(table.photo, thing, 420);
  return flat(painted(560, 700, (g) => {
    g.fillStyle = '#fffdf6';
    oval(g, 280, 350, 276, 346);
    g.fill();
    g.fillStyle = gold(g, 0, 0, 560, 700);
    oval(g, 280, 350, 262, 332);
    g.fill();
    g.fillStyle = 'rgba(80,40,0,.35)';
    for (let i = 0; i < 40; i++) dot(g, 280 + Math.cos((i / 40) * TAU) * 238, 350 + Math.sin((i / 40) * TAU) * 306, 9);
    g.save();
    oval(g, 280, 350, 212, 280);
    g.clip();
    g.fillStyle = shade(g, [0, 60, 0, 640], [[0, '#3f7f7a'], [1, '#123a3f']]);
    g.fillRect(0, 0, 560, 700);
    const k = Math.min(360 / cut.front.width, 470 / cut.front.height);
    g.drawImage(cut.front, 280 - (cut.front.width * k) / 2, 600 - cut.front.height * k, cut.front.width * k, cut.front.height * k);
    const face = painted(400, 400, (h) => paintFace(h, 400, styleFor(thing.colour), { ...moodFace('grumpy'), brow: 1 }, 0));
    g.drawImage(face, 130, 610 - cut.front.height * k * 0.5 - 170, 300, 300);
    g.fillStyle = 'rgba(90,50,10,.18)';
    g.fillRect(0, 0, 560, 700);
    g.restore();
  }), 1.95);
}
const heartFrame = () => rimmed(420, 420, (g) => {
  g.translate(210, 230);
  g.fillStyle = gold(g, -180, -180, 180, 180);
  heart(g, 172);
  g.fill();
  g.fillStyle = shade(g, [-100, -140, 120, 140], [[0, '#d9f0f2'], [0.5, '#8fbcc6'], [1, '#4d8290']]);
  g.translate(0, 4);
  heart(g, 128);
  g.fill();
});
const wallLamp = () => rimmed(200, 280, (g) => {
  g.strokeStyle = gold(g, 0, 0, 200, 260);
  g.lineWidth = 12;
  g.beginPath();
  g.moveTo(100, 240);
  g.lineTo(100, 150);
  g.stroke();
  g.fillStyle = gold(g, 60, 220, 140, 270);
  oval(g, 100, 240, 34, 22);
  g.fill();
  g.fillStyle = '#ffe0a0';
  g.beginPath();
  for (const [x, y] of [[46, 150], [154, 150], [128, 40], [72, 40]] as const) g.lineTo(x, y);
  g.closePath();
  g.fill();
  g.fillStyle = 'rgba(255,120,40,.35)';
  g.fillRect(48, 132, 104, 18);
}, 7);
const chandelierPicture = () => rimmed(760, 620, (g) => {
  g.strokeStyle = gold(g, 0, 0, 760, 400);
  g.lineCap = 'round';
  g.lineWidth = 16;
  g.beginPath();
  g.moveTo(380, 0);
  g.lineTo(380, 470);
  g.stroke();
  for (const s of [-1, 1]) {
    for (const [a, b] of [[300, 320], [180, 380]] as const) {
      const x = 380 + s * a;
      g.beginPath();
      g.moveTo(380, 440);
      g.bezierCurveTo(380 + s * a * 0.4, 520, x, 480, x, b);
      g.stroke();
      g.fillStyle = '#fffbe8';
      g.fillRect(x - 11, b - 66, 22, 60);
      g.fillStyle = '#ffb62e';
      g.save();
      g.translate(x, b - 86);
      drop(g, 17);
      g.fill();
      g.fillStyle = '#fff6c4';
      drop(g, 8);
      g.fill();
      g.restore();
    }
  }
  for (let i = 0; i < 9; i++) {
    g.save();
    g.translate(120 + i * 65, 430 + Math.sin((i / 8) * Math.PI) * 110 + hash(i) * 4);
    g.fillStyle = '#e8f6ff';
    drop(g, 13);
    g.fill();
    g.restore();
  }
}, 7);
