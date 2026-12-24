import * as THREE from 'three';
import type { Cue, MakeRig } from '../api';
import { TAU, clamp, ease, hash, mix, pulse, ramp } from '../math';
import { sheetOf } from '../paper';
import { paperMaterial } from '../paper-material';
import { backdrop } from './backdrop';
import { place, sheet, sheetOfPicture } from './cut';
import { Eye } from './eye';
import { boardOf, matterOf } from './matter';
import { Track, heavy, springy } from './track';

/** Pieces along the body and rows from the feet to the back. */
const LONG = 48, ROWS = [0, 0.12, 0.24, 0.34, 0.48, 0.64, 0.82, 1] as const;
/** Up to here it is legs, and around this height the body turns; in shares of the height of the picture. */
const BELLY = 0.34, SPINE = 0.48;
/** How long legs are that are pulled in, and those that are stretched out. */
const IN = 0.34, OUT = 1.3;
const UPSIDE = TAU / 2, STREAKS = 26;
const matrix = new THREE.Matrix4();
/** A sheet that is seen from its edge has no height at all. A body has some, so the paper folds over quickly there. */
const turned = (cos: number) => Math.sign(cos) * Math.max(Math.abs(cos), 0.5 * Math.min(1, Math.abs(cos) * 9));

const colourAt = (picture: HTMLCanvasElement, x: number, y: number) => {
  const [r, g, b] = picture.getContext('2d')!.getImageData(Math.round(picture.width * x), Math.round(picture.height * y), 1, 1).data;
  return `rgb(${r},${g},${b})`;
};

/** Somebody with legs, cut from paper and seen from the side, who turns over in the air like a ribbon: first the front half, then the back half. */
export const twist: MakeRig = (ctx) => {
  const { opts, moves } = ctx, upright = ctx.aspect < 1, group = new THREE.Group(), cues: Cue[] = [];
  const paper = ctx.paper(opts.thing!), front = sheetOf(paper)!.front, size = Math.min((upright ? 3.2 : 5) / paper.w, (upright ? 3.6 : 3.5) / paper.h), W = paper.w * size, H = paper.h * size;
  const cy = upright ? 4.1 : 3.3, G = 0.62, whole = { x: 0, y: upright ? 3.8 : 3.05, w: upright ? 5.4 : 10.2, h: upright ? 7.7 : 5.9 }, eye = new Eye(ctx, whole);
  group.add(backdrop(ctx.kind, 0, upright ? 3.9 : 3.1, upright ? 6.5 : 12.6, upright ? 8.6 : 7.2, -2.2));

  // ---------------------------------------------------------------- the body
  const across = LONG + 1, at = new Float32Array(across * ROWS.length * 3), normal = new Float32Array(at.length), uv = new Float32Array(across * ROWS.length * 2), index: number[] = [];
  ROWS.forEach((v, r) => {
    for (let c = 0; c < across; c++) {
      const i = r * across + c;
      uv[i * 2] = c / LONG;
      uv[i * 2 + 1] = v;
      if (r && c) index.push(i - across - 1, i - across, i - 1, i - 1, i - across, i);
    }
  });
  const geometry = new THREE.BufferGeometry(), material = paperMaterial(front);
  geometry.setAttribute('position', new THREE.BufferAttribute(at, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setIndex(index);
  const body = new THREE.Mesh(geometry, material);
  body.castShadow = body.receiveShadow = true;
  body.frustumCulled = false;
  group.add(body);
  // where the sheet folds over it has no width; there one sees the waist, wrung like a towel
  const skin = colourAt(front.image as HTMLCanvasElement, 0.42, 0.42), waist = sheet(`<path d="M14 30Q60 6 106 30Q92 100 106 170Q60 194 14 170Q28 100 14 30Z" fill="${skin}"/><path d="M24 62L96 34M22 104L98 74M22 146L98 116M34 176L98 152" stroke="#00000038" stroke-width="9" stroke-linecap="round"/>`, 120, 200, H * 0.25, { rim: 7 });
  group.add(waist);
  // the air rushes past, that is how one sees that it falls
  const streaks = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.05, 1), new THREE.MeshBasicMaterial({ color: ctx.kind === 'soap' ? 0xffc9dc : 0xbfe6f5 }), STREAKS);
  streaks.frustumCulled = false;
  group.add(streaks);
  const round = sheet('<path d="M44 22C132 34 158 128 118 196L150 210L74 262L58 170L88 184C112 128 96 68 38 58Z" fill="#a35a00"/><path d="M50 32C126 46 146 128 106 200L132 212L78 248L68 186L92 196C122 130 104 60 46 50Z" fill="#ffc53a"/>', 190, 280, H * 0.46, { rim: 6 });
  group.add(round);
  const ground = opts.ground ?? 'the floor', span = (upright ? 5.5 : 10.4) + 1.2, soil = sheetOfPicture(boardOf(matterOf(ground, 1), 1024, 200), span), edge = sheet('<path d="M0 6H1000V16H0Z" fill="#fff8ea"/>', 1000, 20, span, { rim: 0 }), groundLabel = ctx.label(ground);
  soil.scale.y = 1.8 / ((span * 200) / 1024);
  group.add(soil, edge, groundLabel.group);
  const puffs = Array.from({ length: 6 }, () => sheet('<circle cx="60" cy="60" r="50" fill="#cbb08a"/><circle cx="55" cy="54" r="40" fill="#efdcb8"/>', 120, 120, 0.6, { rim: 4 }));
  group.add(...puffs);

  // ---------------------------------------------------------------- what the moves do
  const turnFront = new Track(UPSIDE), turnBack = new Track(UPSIDE), legsFront = new Track(1), legsBack = new Track(1), high = new Track(cy), floor = new Track(-3.2), air = new Track(moves[0]?.verb === 'drop' ? 0 : 1), arch = new Track(0), blink = new Track(1);
  const words: { label: ReturnType<typeof ctx.label>; side: 1 | -1; a: number; until: number }[] = [], arrows: { side: 1 | -1; a: number; b: number }[] = [];
  let landed = -9;
  const say = (text: string, side: 1 | -1, a: number) => {
    const label = ctx.label(text);
    group.add(label.group);
    words.push({ label, side, a, until: Infinity });
  };
  /** How far the spine is above whatever it stands or lies on. */
  const rest = (turn: number, legs: number) => (Math.cos(turn) > 0 ? (SPINE - BELLY) * H + BELLY * H * legs : (1 - SPINE) * H);
  moves.forEach((m, i) => {
    const lasts = m.b - m.a, a = m.a, end = a + lasts * 0.86, noise = (n: Cue['noise'], t = a, gain = 1) => n && cues.push({ t, noise: n, gain });
    let look = upright ? whole : { ...whole, w: whole.w * 0.86, h: whole.h * 0.86 };
    for (const w of words) w.until = Math.min(w.until, a - 0.1);
    if (m.verb === 'drop' || m.verb === 'again') {
      if (m.verb === 'again') blink.to(a, a + 0.22, 0, ease.in).to(a + 0.24, a + 0.6, 1, ease.pop), noise('pop', a + 0.2);
      else noise('slide-down'), noise('wind', a, 0.7);
      const from = m.verb === 'again' ? a + 0.22 : a;
      for (const t of [turnFront, turnBack]) t.to(from, from + 0.01, UPSIDE);
      for (const t of [legsFront, legsBack]) t.to(from, from + 0.01, 1);
      arch.to(from, from + 0.01, 0);
      floor.to(from, from + 0.3, -3.2);
      air.to(from, from + 0.3, 1);
      // it hangs there as if time stood still, and then it falls: for a moment the picture cannot keep up
      if (m.verb === 'drop') high.to(a, a + lasts * 0.3, cy - H * 0.42, ease.in).to(a + lasts * 0.3, end, cy, ease.soft);
      else high.to(from, from + 0.01, cy);
      look = whole;
    }
    if (m.verb === 'front' || m.verb === 'back') {
      // whoever turns fast pulls the legs in; the other half stretches them out and turns only a little, the other way
      const head = m.verb === 'front', fast = head ? turnFront : turnBack, slow = head ? turnBack : turnFront, near = head ? legsFront : legsBack, far = head ? legsBack : legsFront, before = slow.end;
      near.to(a, a + lasts * 0.2, IN);
      far.to(a, a + lasts * 0.2, OUT);
      slow.to(a + lasts * 0.12, end, before + 0.42, ease.soft);
      fast.to(a + lasts * 0.15, end, 0, heavy);
      near.to(end, m.b + 0.25, 1, springy);
      far.to(end, m.b + 0.25, 1);
      slow.to(end, m.b + 0.4, before, ease.soft);
      arch.to(a, a + lasts * 0.5, 0.5).to(end, m.b + 0.4, 0);
      arrows.push({ side: head ? 1 : -1, a: a + lasts * 0.05, b: end });
      say(head ? 'front legs in' : 'front legs out', 1, a + 0.05);
      say(head ? 'back legs out' : 'back legs in', -1, a + 0.05);
      noise('whoosh', a + lasts * 0.15), noise('stretch', a, 0.7), noise('boing', end, 0.5);
    }
    if (m.verb === 'land') {
      const hit = a + lasts * 0.4, over = turnFront.end;
      landed = hit;
      floor.to(a, hit, G, ease.in);
      air.to(hit - 0.1, hit, 0);
      for (const t of [legsFront, legsBack]) t.to(a, hit, Math.cos(over) > 0 ? 1.12 : 1).to(hit, hit + 0.12, 0.45, ease.out).to(hit + 0.12, m.b + 0.2, 1, springy);
      arch.to(a, hit, 0).to(hit, hit + 0.15, -0.7).to(hit + 0.15, m.b + 0.3, 0, springy);
      high.to(a, hit, G + rest(over, 1.12), ease.in).to(hit, hit + 0.12, G + rest(over, 0.45), ease.out).to(hit + 0.12, m.b + 0.2, G + rest(over, 1), springy);
      noise('slide-down', a, 0.8), noise('thud', hit), noise('ding', m.b, 0.6);
      look = { x: 0, y: G + H * 0.42, w: whole.w * 0.8, h: H * 1.55 };
    }
    eye.follow(m, look, moves[i + 1], 0.5, 0.9);
  });

  return {
    group, cues,
    draw(u) {
      const cam = eye.at(u), there = blink.at(u) * ramp(u, 0.1, 0.6, ease.back), sway = air.at(u), y0 = high.at(u) + 0.08 * sway * Math.sin(u * 2.3), bow = arch.at(u) * H * 0.16, tf = turnFront.at(u) + 0.1 * sway * Math.sin(u * 1.9), tb = turnBack.at(u) + 0.1 * sway * Math.sin(u * 1.9 + 0.7), lf = legsFront.at(u), lb = legsBack.at(u), kick = 0.1 * sway * Math.sin(u * 8);
      let fold = 0, before = 0;
      for (let c = 0; c < across; c++) {
        const k = (c / LONG) * 2 - 1, half = ease.both(clamp(k * 0.95 + 0.5)), turn = mix(tb, tf, half), legs = mix(lb - kick, lf + kick, ease.both(clamp(k * 2.4 + 0.5))), cos = turned(Math.cos(turn)), sin = Math.sin(turn);
        if (cos * before < 0 && Math.abs(tf - tb) > 0.5) fold = c / LONG;
        before = cos;
        ROWS.forEach((v, r) => {
          const i = (r * across + c) * 3, up = (v < BELLY ? BELLY - SPINE - (BELLY - v) * legs : v - SPINE) * H * there;
          at[i] = (k * W * there) / 2;
          at[i + 1] = y0 + bow * (k * k - 0.33) + up * cos;
          at[i + 2] = -up * sin;
          normal[i + 1] = sin;
          normal[i + 2] = cos;
        });
      }
      geometry.attributes.position!.needsUpdate = geometry.attributes.normal!.needsUpdate = true;
      const f = fold * 2 - 1, wrung = fold ? clamp((Math.abs(tf - tb) - 0.5) * 1.2) * ramp(fold, 0.1, 0.15) * (1 - ramp(fold, 0.75, 0.15)) : 0;
      waist.visible = wrung > 0.01;
      place(waist, (f * W) / 2, y0 + bow * (f * f - 0.33), 0.05).scale.set(there, Math.max(0.01, 0.86 * wrung * there), 1);

      for (let i = 0; i < STREAKS; i++) {
        const tall = 9.5, pace = 7 + 5 * hash(i + 0.3), y = ((hash(i) * tall + u * pace) % tall) - 0.6, x = (hash(i + 0.7) - 0.5) * (upright ? 6 : 11.5);
        streaks.setMatrixAt(i, matrix.makeScale(sway, sway > 0.02 ? 0.5 + 0.9 * hash(i + 0.9) : 0, 1).setPosition(x, y, -1.5 + 0.9 * hash(i + 0.5)));
      }
      streaks.instanceMatrix.needsUpdate = true;

      const turning = arrows.findLast((t) => u >= t.a && u < t.b + 0.25), k = turning ? ramp(u, turning.a, 0.3, ease.back) * (1 - ramp(u, turning.b, 0.25)) : 0;
      round.visible = k > 0.01;
      const outside = turning?.side ?? 1;
      place(round, outside * (W / 2 + (upright ? 0.5 : 0.75)), y0 + H * 0.12, H * 0.4, 0.06 * Math.sin(u * 9)).scale.set(outside * Math.max(0.01, k), Math.max(0.01, k), 1);

      const ground_ = floor.at(u);
      soil.visible = edge.visible = ground_ > -2.5;
      place(soil, 0, ground_ - 0.7, 0.5);
      place(edge, 0, ground_ + 0.17, 0.52);
      const under = eye.inside(0, ground_ - 0.3, 0.7, groundLabel, cam);
      groundLabel.set({ x: under.x, y: under.y, z: 0.7, k: ground_ < G - 0.4 ? 0 : under.k * 0.86 * ramp(u, landed + 0.3, 0.4, ease.back) });
      const q = u - landed;
      puffs.forEach((p, i) => {
        p.visible = q >= 0 && q < 0.8;
        const way = i % 2 ? 1 : -1;
        place(p, way * (W * 0.34 + (0.4 + 0.5 * hash(i)) * (1 - Math.exp(-q * 4))) * (i < 2 ? 0.5 : 1), G + 0.25 + 0.5 * hash(i + 0.4) * q, 0.62, way * q);
        p.scale.setScalar(Math.max(0.01, (0.5 + 0.5 * hash(i + 0.8)) * (1 - ramp(q, 0.35, 0.45)) + 0.2 * pulse(q, 0, 0.2)));
      });
      // the words stand where the legs are, on the outside
      for (const w of words) {
        const x = w.side * (W / 2 + (upright ? -0.5 : 0.9)), tag = eye.inside(x, y0 - H * (upright ? 0.9 * w.side : 0.5), 1.1, w.label, cam);
        w.label.set({ x: tag.x, y: tag.y, z: 1.1, k: tag.k * 0.92 * ramp(u, w.a, 0.35, ease.back) * (1 - ramp(u, Math.min(w.until, 1e6), 0.2)) });
      }
      return cam;
    },
  };
};
