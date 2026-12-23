import * as THREE from 'three';
import type { Label } from '../api';
import { type Ink, canvas, inkOf, painted, textureOf } from '../canvas';
import { TEXT } from '../fonts';
import { hash, seedOf } from '../math';

const SIZE = 74, LINE = 78, PAD = 34, ROOM = 16, FONT = `${SIZE}px ${TEXT}`;
/** Height of one line of words in world units. */
const TALL = 0.46;
const UNLIT = new THREE.Color('#ffffff'), LIT = new THREE.Color('#ffd84a');

/** Words on a strip of paper, cut by hand. Long ones take two lines. */
export function makeLabel(words: string): Label {
  const picture = strip(words.trim());
  const h = (TALL * picture.height) / (LINE + 2 * ROOM), w = (h * picture.width) / picture.height;
  const material = new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material), group = new THREE.Group();
  mesh.renderOrder = 20;
  group.add(mesh);
  return {
    group, w, h,
    set(p) {
      const lit = p.lit ?? 0;
      group.position.set(p.x, p.y, p.z ?? 0);
      group.scale.setScalar((p.k ?? 1) * (1 + 0.14 * lit));
      group.visible = (p.alpha ?? 1) > 0.02 && (p.k ?? 1) > 0.001;
      material.opacity = p.alpha ?? 1;
      material.color.lerpColors(UNLIT, LIT, lit);
    },
  };
}

function strip(words: string): HTMLCanvasElement {
  const probe = inkOf(canvas(8, 8));
  probe.font = FONT;
  const lines = broken(words, probe), seed = seedOf(words);
  const wide = Math.max(...lines.map((l) => probe.measureText(l).width)) + 2 * PAD, high = lines.length * LINE;
  return painted(wide + 2 * ROOM, high + 2 * ROOM, (g) => {
    g.translate(ROOM, ROOM);
    const uneven = (i: number) => (hash(seed + i) - 0.5) * 9;
    g.beginPath();
    g.moveTo(uneven(1), uneven(2) * 0.4);
    g.lineTo(wide + uneven(3), uneven(4) * 0.4);
    g.lineTo(wide + uneven(5), high + uneven(6) * 0.4);
    g.lineTo(uneven(7), high + uneven(8) * 0.4);
    g.closePath();
    Object.assign(g, { shadowColor: 'rgba(40,4,30,.5)', shadowBlur: 12, shadowOffsetY: 5, fillStyle: '#fffaf0' });
    g.fill();
    g.shadowColor = 'transparent';
    g.fillStyle = '#3a0a20';
    g.font = FONT;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, wide / 2, (i + 0.56) * LINE));
  });
}

/** One line, or two of about the same length. */
function broken(words: string, g: Ink): string[] {
  const parts = words.split(/\s+/);
  if (parts.length < 2 || words.length < 17) return [words];
  let best = [words], least = Infinity;
  for (let i = 1; i < parts.length; i++) {
    const two = [parts.slice(0, i).join(' '), parts.slice(i).join(' ')], wide = Math.max(...two.map((l) => g.measureText(l).width));
    if (wide < least) [best, least] = [two, wide];
  }
  return best;
}
