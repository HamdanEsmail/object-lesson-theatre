import * as THREE from 'three';
import type { FilmKind, TimeOfDay } from '@shared/words';
import { drop, halo, oval, painted, rimmed, shade, star, textureOf } from '../canvas';
import { clamp, hash, mix } from '../math';
import { plainPaper } from '../paper-material';
import { door } from './door';
import { DESK, candles, desk, hangingLamp, telephone } from './furniture';
import { SKIES, type SetStuff, type StageSet, WALL_Z, at, boltPicture, dot, flat, floor, glowPicture, wood } from './kit';
import { boxRoof, bush, cloud, crown, gateWing, grassEdge, lampPost, letters, meadow, picnic, ridge, sunMoon, town, trunk } from './scenery';

/** Light of the hour: the soft light from everywhere, the sun or the moon, and how much of both is laid over the scene. */
const HOURS: Record<TimeOfDay, { ambient: Rgb; key: Rgb; much: number; dark: boolean }> = {
  morning: { ambient: [1, 0.9, 0.86], key: [1, 0.86, 0.66], much: 0.7, dark: false },
  day: { ambient: [0.96, 0.99, 1], key: [1, 0.98, 0.88], much: 0.85, dark: false },
  evening: { ambient: [0.92, 0.66, 0.86], key: [1, 0.72, 0.46], much: 0.7, dark: true },
  night: { ambient: [0.72, 0.73, 1], key: [0.86, 0.88, 1], much: 0.66, dark: true },
};
type Rgb = [number, number, number];
/** Where the ground ends and the sky begins to be far away. */
const EDGE = WALL_Z - 0.7, FAR = -12;

/**
 * Out of doors, on a hill under a huge sky. Sun or moon, clouds that pass, the weather of the film, and a small town far
 * below with the word of the film on the slope beside it. A door stands alone in the grass whenever somebody arrives.
 */
export function hill({ table, dress, gentle, calm }: SetStuff, kind: FilmKind): StageSet {
  const group = new THREE.Group(), soap = kind === 'soap', { time, weather } = dress, hour = HOURS[time], snow = weather === 'snow', wet = weather === 'rain' || weather === 'storm';
  /** What is far away has a light of its own; `tone` darkens it together with the stage. */
  const far: THREE.MeshBasicMaterial[] = [];
  /** How strong the flash of this picture is: `draw` hears of it, `tone` lights the sky with it. */
  let lightning = 0;
  /** The far things are painted over each other like layers of a stage painting, in the order in which they are hung up. */
  let layer = -90;
  const layered = <T extends THREE.Mesh>(m: T): T => {
    m.renderOrder = layer++;
    (m.material as THREE.Material).depthWrite = false;
    return m;
  };
  const paper = (picture: HTMLCanvasElement, w: number, x: number, y: number, z: number) => {
    const m = flat(picture, w, { lit: false, shadow: false });
    far.push(m.material as THREE.MeshBasicMaterial);
    group.add(at(layered(m), x, y, z));
    return m;
  };

  paper(heavens(time, wet || weather === 'fog'), 46, 0, 9, FAR);
  const stars = hour.dark && !wet && weather !== 'fog' ? twinkling() : null;
  if (stars) group.add(layered(stars.mesh));
  const light = at(layered(flat(glowPicture(hour.dark ? '255,224,150' : '255,236,170'), 11, { glow: true })), 3.6, 7.3, FAR + 0.3);
  const orb = paper(sunMoon(hour.dark), 4.2, 3.6, time === 'evening' || time === 'morning' ? 5.2 : 6.5, FAR + 0.4);
  light.position.y = orb.position.y;
  group.add(light);
  const bolts = [-5.4, 1.2].map((x, i) => at(layered(flat(boltPicture(), 2.6, { lit: false, shadow: false })), x, 6.4 + i, FAR + 0.6));
  group.add(...bolts);
  const beams = !soap && hour.dark && !gentle ? [-1, 1].map((side) => {
    const m = layered(flat(beam(), 3.2, { h: 15, glow: true }));
    m.geometry.translate(0, 7.5, 0);
    group.add(at(m, -5.2 + side * 1.6, 0.6, FAR + 0.8));
    return m;
  }) : [];
  const skies = [0, 1, 2].map((i) => cloud(i + 1, wet, time));
  const clouds = Array.from({ length: weather === 'clear' ? 5 : 8 }, (_, i) => ({ mesh: paper(skies[i % 3]!, 4.6 + 2.6 * hash(i + 3), 0, 6.4 + 5.4 * hash(i + 21), FAR + 1 + i * 0.12), speed: 0.12 + 0.12 * hash(i), start: hash(i + 11) * 40 }));

  paper(ridge(1500, 330, { seed: 1, rough: 1, colours: ['#7f93b8', '#5f7aa0'], time, haze: 1 }), 34, 0, 0.9, -9.6);
  paper(ridge(1500, 300, { seed: 2, rough: 0, colours: ['#6fae6a', '#3f8a5a'], time, haze: 0.9, snow }), 32, 0, -0.5, -8.8);
  paper(town(time), 8.6, -5, 1.45, -8.3);
  if (dress.neon) paper(letters(dress.neon), 4.8, 5.6, 1.85, -8.2);
  paper(ridge(1500, 260, { seed: 4, rough: 0, colours: ['#7cc05e', '#3f9350'], time, haze: 0.6, snow }), 30, 0, -1.7, -7.6);

  // our own hill: grass, and in the middle the visitor's table as a round stage
  group.add(floor(meadow(snow), 34, 11, EDGE + 5.5));
  const edge = flat(grassEdge(snow), 34, { h: 1.1, shadow: false });
  group.add(at(edge, 0, 0.22, EDGE + 0.05));
  const stage = flat(round(table), 11, { h: 4.3, shadow: false });
  stage.rotation.x = -Math.PI / 2;
  group.add(at(stage, 0, 0.014, 0.1));
  const flowers = many(0.42, 0.62, 46, plainPaper(textureOf(flower(snow))), (i, t, o) => {
    const side = i % 2 ? 1 : -1, k = hash(i + 300);
    o.position.set(side * (i % 3 ? 4.6 + 7 * hash(i) : 7 * hash(i)), 0.27, i % 3 ? EDGE + 0.4 + 7 * k : EDGE + 0.3 + 0.6 * k);
    o.rotation.z = 0.1 * Math.sin(t * 1.3 + i) + 0.2 * (hash(i + 9) - 0.5);
    o.scale.setScalar(0.7 + 0.6 * hash(i + 31));
  });
  const petals = (snow ? ['#ffffff', '#dfeaf6'] : ['#ff8aa8', '#fff3d6', '#ffd23f', '#c9a0ff']).map((c) => new THREE.Color(c));
  for (let i = 0; i < 46; i++) flowers.mesh.setColorAt(i, petals[i % petals.length]!);
  group.add(flowers.mesh);
  const leaves = new THREE.Group();
  leaves.add(at(flat(crown(snow, soap && !snow), 6.6), 0.1, 0, 0.06));
  group.add(at(flat(trunk(), 2.6), -6.4, 2.7, -2.9), at(leaves, -6.4, 6.3, -2.85));
  const shrub = bush(snow, soap);
  group.add(at(flat(shrub, 3), 6.9, 0.8, -3), at(flat(shrub, 2.1), -4, 0.5, -3.5), at(flat(shrub, 1.7), 4.6, 0.42, -3.7));
  const post = soap ? null : at(flat(lampPost(), 1.5), 5.3, 2.55, -2.6), shine = post && at(flat(glowPicture(), 4.4, { glow: true }), 5.3, 4.3, -2.5);
  if (post && shine) group.add(post, shine);
  const chain = soap ? bulbs() : null;
  if (chain) group.add(chain.mesh);
  const falling = weather === 'clear' || weather === 'fog' ? null : fallen(snow);
  if (falling) group.add(falling.mesh);
  const mist = weather === 'fog' ? [0, 1, 2].map((i) => at(flat(haze(), 30, { h: 3.4, lit: false, shadow: false }), 0, 1 + i * 0.7, -7 + i * 2.6)) : [];
  if (mist.length) group.add(...mist);

  const entry = door(kind, { dress }, soap ? { wing: gateWing, casing: '#fffdf6' } : { leaf: { wood: ['#8c0f28', '#d8243f', '#7a0c22'], words: ['Local', 'Calls'] }, casing: '#c41c38' });
  if (!soap) entry.group.add(at(flat(boxRoof(), 4.5), 0, 5.75, WALL_Z + 1.02));
  const counter = desk(table, picnic(soap)), hanging = hangingLamp(), phone = telephone();
  const lantern = at(flat(lanternPicture(), 0.95), 0, 1.72, 0.4), warm = at(flat(glowPicture(), 3.4, { glow: true }), 0, 1.75, 0.45);
  counter.add(lantern, warm);
  const fire = [-1, 1].map((side) => {
    const c = candles();
    group.add(at(c.group, side * 4.3, 0, 1.1));
    return c;
  });
  const posts = [-5.6, 6.2].map((x) => at(flat(pole(), 0.5, { h: 7.4 }), x, 3.7, -1.5));
  group.add(entry.group, counter, hanging.group, phone.group, ...posts);

  return {
    group, half: 7,
    draw(t, o = {}) {
      const storm = o.storm ?? 0;
      stars?.draw(t);
      clouds.forEach(({ mesh, speed, start }) => (mesh.position.x = ((start + t * speed * (wet ? 2 : 1)) % 40) - 20));
      bolts.forEach((b, i) => (b.visible = storm > 0.25 + i * 0.3));
      beams.forEach((b, i) => (b.rotation.z = (i ? -0.35 : 0.3) + (calm ? 0 : 0.34 * Math.sin(t * 0.35 + i * 2.4))));
      leaves.rotation.z = 0.02 * Math.sin(t * 0.9) + 0.012 * Math.sin(t * 2.3) + (wet ? 0.02 * Math.sin(t * 3.1) : 0) + 0.05 * storm * Math.sin(t * 9);
      flowers.draw(t);
      falling?.draw(t);
      mist.forEach((m, i) => (m.position.x = 1.5 * Math.sin(t * 0.12 + i * 2)));
      chain?.draw(t);
      entry.group.visible = o.door !== undefined;
      entry.draw(o.door ?? 0, storm);
      posts.forEach((p) => (p.visible = o.bare ?? false)); // the board has to stand on something
      counter.visible = o.desk ?? false;
      lantern.visible = warm.visible = o.reading !== undefined;
      lantern.position.x = warm.position.x = o.reading ?? 0;
      phone.group.visible = o.phone !== undefined;
      phone.group.position.set(o.phone?.x ?? 0, DESK, 1.5);
      phone.ring(o.phone?.ring ?? 0, t);
      hanging.draw(o.lamp?.x ?? 0, o.lamp?.y ?? 0, o.lamp?.swing ?? 0, o.lamp?.k ?? 0);
      fire.forEach((c, i) => {
        c.group.visible = o.candles !== undefined;
        c.group.position.x = i ? 5.2 : (o.candles ?? 0);
        c.draw(t + i * 4);
      });
      lightning = storm;
    },
    tone(world) {
      const { light: l } = world, k = gentle ? hour.much * 0.6 : hour.much;
      for (let i = 0; i < 3; i++) {
        l.ambient[i] = mix(l.ambient[i]!, hour.ambient[i]!, k);
        l.key[i] = mix(l.key[i]!, hour.key[i]!, k);
      }
      // no walls that throw the light of lamps back, and no blinds
      l.left[3] *= 0.4;
      l.right[3] *= 0.4;
      l.lift = Math.max(l.lift, hour.dark ? 0.22 : 0);
      if (!hour.dark) l.vignette *= 0.6;
      world.bars = 0;
      const dim = clamp(0.24 + 0.62 * l.ambient[3], 0.2, 1) * (1 + 0.9 * lightning);
      for (const m of far) m.color.setRGB(dim * mix(1, l.ambient[0], 0.25), dim * mix(1, l.ambient[1], 0.25), dim * mix(1, l.ambient[2], 0.25));
      (light.material as THREE.MeshBasicMaterial).opacity = 0.55 * dim;
    },
  };
}

const heavens = (time: TimeOfDay, grey: boolean) => painted(704, 460, (g) => {
  const [top, middle, low] = SKIES[time];
  g.fillStyle = shade(g, [0, 0, 0, 400], [[0, top], [0.28, top], [0.62, middle], [0.88, low]]);
  g.fillRect(0, 0, 704, 460);
  if (!grey) return;
  g.fillStyle = time === 'night' ? 'rgba(40,38,90,.34)' : 'rgba(110,120,150,.42)';
  g.fillRect(0, 0, 704, 460);
});
const beam = () => painted(128, 512, (g) => {
  g.filter = 'blur(4px)';
  g.fillStyle = shade(g, [0, 512, 0, 0], [[0, 'rgba(255,244,190,.62)'], [1, 'rgba(255,244,190,0)']]);
  g.beginPath();
  for (const [x, y] of [[58, 512], [70, 512], [122, 0], [6, 0]] as const) g.lineTo(x, y);
  g.fill();
});
const haze = () => painted(512, 64, (g) => {
  g.fillStyle = shade(g, [0, 0, 0, 64], [[0, 'rgba(226,232,246,0)'], [0.5, 'rgba(226,232,246,.62)'], [1, 'rgba(226,232,246,.1)']]);
  g.fillRect(0, 0, 512, 64);
});
/** A round floor cut from the photo of the table, with a white edge. */
const round = (table: SetStuff['table']) => painted(1400, 560, (g) => {
  g.fillStyle = '#fffdf6';
  oval(g, 700, 280, 696, 276);
  g.fill();
  oval(g, 700, 280, 678, 262);
  g.clip();
  g.drawImage(wood(table, { from: 0.45, to: 1, w: 1400, h: 560, dark: 0.05 }), 0, 0);
  g.strokeStyle = 'rgba(255,248,226,.28)';
  g.lineWidth = 7;
  oval(g, 700, 280, 600, 210);
  g.stroke();
});
/** White, so that every copy can have a colour of its own. */
const flower = (snow: boolean) => rimmed(126, 186, (g) => {
  g.strokeStyle = snow ? '#9fb4c8' : '#4f9a4a';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(63, 70);
  g.quadraticCurveTo(54, 130, 63, 178);
  g.stroke();
  g.fillStyle = '#ffffff';
  for (let i = 0; i < 6; i++) dot(g, 63 + Math.cos(i * 1.047) * 27, 54 + Math.sin(i * 1.047) * 27, 19);
  g.fillStyle = '#c98a2e';
  dot(g, 63, 54, 15);
}, 5);
const pole = () => rimmed(40, 592, (g) => {
  g.fillStyle = shade(g, [6, 0, 34, 0], [[0, '#a06a3c'], [1, '#5a3218']]);
  g.fillRect(8, 8, 24, 576);
}, 4);
const lanternPicture = () => rimmed(300, 440, (g) => {
  g.strokeStyle = '#2c3a58';
  g.lineWidth = 12;
  g.beginPath();
  g.arc(150, 108, 78, Math.PI, 0);
  g.stroke();
  g.fillStyle = halo(g, 150, 256, 10, 130, [[0, '#fffbe0'], [1, '#ffc04a']]);
  g.fillRect(72, 150, 156, 210);
  g.fillStyle = '#ff8a2e';
  g.translate(150, 276);
  drop(g, 30);
  g.fill();
  g.translate(-150, -276);
  g.fillStyle = '#2c3a58';
  g.beginPath();
  g.roundRect(56, 116, 188, 44, 12);
  g.roundRect(48, 352, 204, 62, 14);
  g.fill();
  for (const x of [72, 144, 216]) g.fillRect(x, 150, 12, 210);
}, 8);

/** One mesh with many copies whose places follow from the time. */
function many(w: number, h: number, n: number, material: THREE.Material, place: (i: number, t: number, o: THREE.Object3D) => void) {
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(w, h), material, n), dummy = new THREE.Object3D();
  mesh.frustumCulled = false;
  return {
    mesh,
    draw(t: number) {
      for (let i = 0; i < n; i++) {
        place(i, t, dummy);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
const twinkling = () => {
  const picture = painted(64, 64, (g) => {
    g.translate(32, 32);
    g.fillStyle = '#fffbe6';
    star(g, 30, 4, 0.32);
    g.fill();
  });
  return many(0.34, 0.34, 70, new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthWrite: false }), (i, t, o) => {
    o.position.set((hash(i) - 0.5) * 40, 3.4 + hash(i + 200) * 15, FAR + 0.2);
    o.rotation.z = hash(i + 7) * 0.8;
    o.scale.setScalar((0.35 + 0.8 * hash(i + 50) ** 2) * (1 + 0.22 * Math.sin(t * (0.8 + hash(i + 4)) + i)));
  });
};
/** Rain in short paper strokes, or flakes that rock down slowly. */
const fallen = (snow: boolean) => {
  const picture = snow ? painted(48, 48, (g) => {
    g.fillStyle = '#ffffff';
    g.translate(24, 24);
    star(g, 23, 6, 0.42);
    g.fill();
    dot(g, 0, 0, 11);
  }) : painted(16, 96, (g) => {
    g.fillStyle = shade(g, [0, 0, 0, 96], [[0, 'rgba(206,230,255,0)'], [1, 'rgba(226,242,255,.85)']]);
    g.beginPath();
    g.roundRect(4, 0, 8, 96, 4);
    g.fill();
  });
  const speed = snow ? 1.1 : 15, high = 13;
  return many(snow ? 0.22 : 0.07, snow ? 0.22 : 0.8, snow ? 90 : 110, new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthWrite: false }), (i, t, o) => {
    const v = (hash(i + 40) * high + t * speed * (0.8 + 0.4 * hash(i))) % high;
    o.position.set((hash(i + 5) - 0.5) * 24 + (snow ? 0.5 * Math.sin(t * 0.9 + i) : 0.16 * v), high - v, -7 + 8.4 * hash(i + 90));
    o.rotation.z = snow ? t * 0.5 + i : -0.16;
  });
};
/** Coloured bulbs on a string from the tree into the wings, for the summer night of a soap opera. */
const bulbs = () => {
  const picture = rimmed(64, 84, (g) => {
    g.fillStyle = '#6a4a38';
    g.fillRect(24, 8, 16, 18);
    g.fillStyle = '#ffffff';
    oval(g, 32, 50, 20, 25);
    g.fill();
  }, 3, '#fff6df');
  const n = 22, chain = many(0.3, 0.4, n, plainPaper(textureOf(picture)), (i, t, o) => {
    const k = i / (n - 1), sag = Math.sin(((k * 2) % 1) * Math.PI) * 0.8;
    o.position.set(-6 + 14.5 * k, 6.7 - sag + 0.03 * Math.sin(t * 1.4 + i), -2.4);
    o.rotation.z = 0.12 * Math.sin(t * 1.2 + i * 0.7);
  });
  const colours = ['#ffd23f', '#ff6b8a', '#6fe0c8', '#ff9a3f', '#c9a0ff'].map((c) => new THREE.Color(c));
  for (let i = 0; i < n; i++) chain.mesh.setColorAt(i, colours[i % colours.length]!);
  return chain;
};
