import * as THREE from 'three';
import type { Label, PaperPose, PaperSprite } from '../api';
import { TEXT } from '../fonts';
import { type Cutout, cutPicture } from '../cut';
import { canvas, inkOf, rimmed, textureOf } from '../canvas';
import { css } from '../colour';
import { paperMaterial, plainPaper } from '../paper-material';
import { type Face, makeFace } from '../puppet/face';
import { measure } from '../anatomy';

/** Stand-ins for `makeSprite` and `makeLabel` of `src/stage/paper/`, with the same interface. */
export function placeholderSprite(picture: HTMLCanvasElement, o: { id: string; height: number }): PaperSprite {
  return sprite(cutPicture(picture), textureOf, o);
}

function sprite(cut: Cutout, texture: typeof textureOf, o: { id: string; height: number }, shared?: { front: THREE.Texture; back: THREE.Texture }): PaperSprite {
  const maps = shared ?? { front: texture(cut.front), back: texture(cut.back) };
  const h = o.height, w = (h * cut.front.width) / cut.front.height;
  const group = new THREE.Group();
  const geometry = new THREE.PlaneGeometry(w, h);
  geometry.translate(0, h / 2, 0);
  const material = paperMaterial(maps.front);
  const front = new THREE.Mesh(geometry, material), back = new THREE.Mesh(geometry, plainPaper(maps.back, 0xe0d8d2));
  front.castShadow = true;
  back.position.z = -0.04;
  group.add(front, back);
  const { face: spot } = measure(cut.outline);
  let face: Face | null = null;
  return {
    id: o.id, group, w, h,
    clone: () => sprite(cut, texture, o, maps),
    set(p: PaperPose, t: number) {
      group.visible = !p.hidden && (p.alpha ?? 1) > 0.02 && (p.k ?? 1) > 0.001;
      if (!group.visible) return;
      const q = p.squash ?? 0, k = p.k ?? 1;
      group.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
      group.rotation.set(p.rx ?? 0, p.ry ?? 0, (p.rz ?? 0) - (p.bend ?? 0) * 0.3);
      group.scale.set(k * (1 + q * 0.5), k * (1 - q * 0.6), k);
      const { tint, glow, vanish } = material.surface;
      const c = new THREE.Color(p.tint ?? '#ffffff');
      tint.value.set(c.r, c.g, c.b, p.tintK ?? 0);
      glow.value = p.glow ?? 0;
      vanish.value = 1 - (p.alpha ?? 1);
      if (p.face) {
        if (!face) {
          face = makeFace(spot.r * 2 * h, { lids: css(cut.colour) });
          face.mesh.position.set(spot.x * h, spot.y * h, 0.03);
          group.add(face.mesh);
        }
        face.set({ ...p.face, t });
      }
      if (face) face.mesh.visible = !!p.face;
    },
  };
}

export function placeholderLabel(words: string): Label {
  const probe = inkOf(canvas(8, 8));
  probe.font = `64px ${TEXT}`;
  const wide = probe.measureText(words).width + 80;
  const picture = rimmed(wide, 120, (g) => {
    g.fillStyle = '#fffdf6';
    g.fillRect(12, 14, wide - 24, 92);
    g.fillStyle = '#3a0a20';
    g.font = `64px ${TEXT}`;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(words, wide / 2, 64);
  }, 6);
  const h = 0.42, w = (h * picture.width) / picture.height;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: textureOf(picture), transparent: true }));
  mesh.renderOrder = 20;
  const group = new THREE.Group();
  group.add(mesh);
  return {
    group, w, h,
    set(p) {
      group.position.set(p.x, p.y, p.z ?? 0);
      group.scale.setScalar(p.k ?? 1);
      group.visible = (p.alpha ?? 1) > 0.02 && (p.k ?? 1) > 0.001;
      mesh.material.opacity = p.alpha ?? 1;
    },
  };
}
