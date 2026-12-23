import * as THREE from 'three';
import type { FilmKind } from '@shared/words';
import type { Subject } from '../camera';
import { quoteCard } from '../cards';
import { type Ink, rimmed } from '../canvas';
import { LOUD, TEXT } from '../fonts';
import { clamp, ease, hash, mix, pulse, ramp } from '../math';
import { at, dot, flat } from './kit';

/** A card that is put up: a found quote, or a picture with a few words. */
export interface Pinned { key: string; words: string; quote: string; site: string; a: number; picture?: HTMLCanvasElement }
/** A face on the board: a suspect. */
export interface Portrait { id: string; name: string; picture: HTMLCanvasElement }
export interface Thread { from: string; to: string; a: number; long: number }

const DEEP = -1.25, CARD = 3.9;
type Spot = [x: number, y: number];

/**
 * The evidence wall. In the detective film a large cork board: the suspects hang on it, cards fly in and are pinned down,
 * and red thread runs from pin to pin. In the soap opera the same cards are pages of a letter, read by candlelight.
 */
export class Pinboard {
  readonly group = new THREE.Group();
  private readonly cards: { mesh: THREE.Mesh; it: Pinned; spot: Spot; w: number; h: number }[];
  private readonly places = new Map<string, Spot>();
  readonly threads: { line: THREE.Mesh; ends: THREE.Mesh[]; it: Thread }[];
  private readonly lift: number;
  private readonly photos: { mesh: THREE.Mesh; id: string }[] = [];

  constructor(kind: FilmKind, pins: Pinned[], suspects: Portrait[], threads: Thread[], private readonly narrow: boolean, tallest = 0) {
    const { group } = this, soap = kind === 'soap';
    const base: Spot = narrow ? [0, 4.75] : [2.1, 2.75];
    // on an upright phone they stand under the cards: a tall hat pushes the wall up
    this.lift = narrow ? clamp(tallest - 3.35, 0, 1.2) : 0;
    group.position.y = this.lift;
    this.cards = pins.map((it, i) => {
      const picture = it.picture ? polaroid({ id: it.key, name: it.words, picture: it.picture }, i) : quoteCard(it.words, it.quote, it.site, kind), w = it.picture ? 2.7 : CARD, h = (w * picture.height) / picture.width;
      const mesh = flat(picture, w, { lit: false });
      mesh.renderOrder = 2;
      group.add(mesh);
      const spot: Spot = [base[0] + (i % 2 ? 0.35 : 0), base[1] - (i % 2 ? 0.25 : 0)];
      this.places.set(it.key, [spot[0], spot[1] + h / 2 - 0.12]);
      return { mesh, it, spot, w, h };
    });
    if (!soap) {
      group.add(at(flat(cork(), 13, { h: 6.8 }), 0.3, narrow ? 5 : 3.85, DEEP - 0.1));
      const n = suspects.length, step = narrow ? 1.75 : 2.05;
      suspects.forEach((s, i) => {
        const x = narrow ? (i - (n - 1) / 2) * step : -4.4 + i * step, y = narrow ? 7.15 : 5.75 - (i % 2) * 0.12;
        const mesh = at(flat(polaroid(s, i), 1.45), x, y, DEEP, (hash(i + 4) - 0.5) * 0.16);
        this.places.set(s.id, [x, y + 0.72]);
        this.photos.push({ mesh, id: s.id });
        group.add(mesh);
      });
      const note: Spot = narrow ? [1.6, 2.6] : [5.5, 4.1];
      group.add(at(flat(who(), 1.5), note[0], note[1], DEEP, -0.07));
      this.places.set('?', [note[0], note[1] + 0.5]);
    }
    const red = new THREE.MeshBasicMaterial({ color: '#e01e3c' }), head = new THREE.CircleGeometry(0.1, 16);
    this.threads = threads.flatMap((it) => {
      if (!this.places.has(it.from) || !this.places.has(it.to)) return [];
      const line = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.075).translate(0.5, 0, 0), red);
      const ends = [0, 1].map(() => new THREE.Mesh(head, red));
      line.renderOrder = 5;
      group.add(line, ...ends);
      return [{ line, ends, it }];
    });
  }

  /** Where the card is, for the camera; `wall` is all of it, and a suspect is their photo. */
  subject(key: string): Subject | null {
    const box = (x: number, y: number, half: number, high: number): Subject => ({ x, z: DEEP, half, feet: y + this.lift - high, top: y + this.lift + high, faceX: x, faceY: y + this.lift, faceR: high, whole: true });
    if (key === 'wall') return this.narrow ? box(0, 5, 2.7, 3) : box(0.3, 3.8, 5.6, 2.8);
    const photo = this.photos.find((p) => p.id === key)?.mesh.position;
    if (photo) return box(photo.x, photo.y, 0.85, 0.95);
    const card = this.cards.find((c) => c.it.key === key);
    if (!card) return null;
    const x = card.spot[0], y = card.spot[1] + this.lift, half = card.w / 2 + 0.08;
    return { x, z: DEEP, half, feet: y - card.h / 2, top: y + card.h / 2 + 0.05, faceX: x, faceY: y, faceR: card.h / 2, whole: true };
  }

  /** A thread starts at the pin. One that runs down would cross the words, so it starts at the lower corner. */
  private startOf(key: string, to: Spot): Spot {
    const pin = this.places.get(key)!, card = this.cards.find((c) => c.it.key === key);
    if (!card || to[1] > card.spot[1]) return pin;
    return [card.spot[0] + Math.sign(to[0] - card.spot[0] || 1) * (card.w / 2 - 0.3), card.spot[1] - card.h / 2 + 0.18];
  }

  draw(u: number): void {
    this.group.visible = true;
    this.cards.forEach(({ mesh, it, spot, h }, i) => {
      const next = this.cards[i + 1], k = ramp(u, it.a, 0.42, ease.in);
      const gone = next ? ramp(u, next.it.a, 0.35) : 0; // the card before it slides aside
      mesh.visible = k > 0.001;
      // it flies in from the hand of whoever pins it, larger and turning, and lands with a jolt
      mesh.scale.setScalar(mix(1.7, 1, k) * (1 + 0.05 * pulse(u, it.a + 0.42, 0.22)) * mix(1, 0.62, gone));
      mesh.position.set(mix(spot[0] - 3.4, spot[0], k) + gone * (this.narrow ? 0 : 2.9), mix(spot[1] - 2.6, spot[1], k) + gone * (this.narrow ? h * 0.9 : -1.5), mix(2.4, DEEP + 0.05 + i * 0.02, k));
      mesh.rotation.z = mix(-0.7, -0.03 + i * 0.05, k) + 0.02 * Math.sin((u - it.a) * 9) * Math.exp(-(u - it.a - 0.4) * 2.4) * (k >= 1 ? 1 : 0);
    });
    for (const { line, ends, it } of this.threads) {
      const b = this.places.get(it.to)!, a = this.startOf(it.from, b), k = ramp(u, it.a, it.long, ease.out);
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) * k, turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      line.visible = k > 0.01;
      line.position.set(a[0], a[1], DEEP + 0.14);
      line.scale.set(long, 1, 1);
      line.rotation.z = turn + 0.03 * Math.sin((u - it.a - it.long) * 22) * Math.exp(-Math.max(0, u - it.a - it.long) * 5) * (k >= 1 ? 1 : 0);
      ends.forEach((e, i) => {
        e.visible = i ? k > 0.97 : k > 0.01;
        const [x, y] = i ? b : a;
        e.position.set(x, y, DEEP + 0.16);
      });
    }
  }
}

const cork = () => rimmed(1340, 700, (g) => {
  g.fillStyle = '#4a2612';
  g.fillRect(10, 10, 1320, 680);
  g.fillStyle = '#b98249';
  g.fillRect(36, 36, 1268, 628);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = hash(i) > 0.5 ? 'rgba(80,44,16,.2)' : 'rgba(240,200,140,.2)';
    dot(g, 36 + hash(i + 3) * 1268, 36 + hash(i + 8) * 628, 1.5 + hash(i) * 3);
  }
}, 6);
const who = () => rimmed(320, 220, (g) => {
  g.fillStyle = '#ffe14d';
  g.fillRect(12, 12, 296, 196);
  g.fillStyle = '#4a0f2c';
  g.font = `64px ${LOUD}`;
  g.textAlign = 'center';
  g.fillText('WHO', 160, 100);
  g.fillText('DID IT?', 160, 172);
}, 5);
const polaroid = ({ picture, name }: Portrait, i: number) => rimmed(300, 330, (g: Ink) => {
  g.fillStyle = '#fffdf6';
  g.fillRect(10, 10, 280, 310);
  g.fillStyle = ['#9fd3ea', '#ffd9a0', '#c9e6b4', '#f3bfd0', '#d9ccf2'][i % 5]!;
  g.fillRect(28, 28, 244, 214);
  const k = Math.min(214 / picture.width, 190 / picture.height);
  g.drawImage(picture, 150 - (picture.width * k) / 2, 137 - (picture.height * k) / 2, picture.width * k, picture.height * k);
  g.fillStyle = '#3a2230';
  g.textAlign = 'center';
  let size = 44;
  g.font = `${size}px ${TEXT}`;
  size = Math.min(size, (size * 250) / g.measureText(name).width);
  g.font = `${size}px ${TEXT}`;
  g.fillText(name, 150, 292);
}, 4);
