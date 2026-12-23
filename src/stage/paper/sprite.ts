import * as THREE from 'three';
import type { PaperPose, PaperSprite } from '../api';
import { measure } from '../anatomy';
import { textureOf } from '../canvas';
import { css } from '../colour';
import { type Cutout, cutPicture } from '../cut';
import { type Surface, paperMaterial, plainPaper } from '../paper-material';
import { type Face, makeFace } from '../puppet/face';
import { type Bend, bendable, newBend, setBend } from './bend';

/** Everything that all sprites with the same picture share: one cut-out, two textures. */
export interface Sheet {
  readonly cut: Cutout;
  readonly front: THREE.Texture;
  readonly back: THREE.Texture;
  /** Where a face fits, in heights of the picture. */
  readonly spot: { x: number; y: number; r: number };
}
const sheets = new WeakMap<HTMLCanvasElement, Sheet>();
const origins = new WeakMap<PaperSprite, Sheet>();

export function sheetFrom(picture: HTMLCanvasElement): Sheet {
  let sheet = sheets.get(picture);
  if (!sheet) {
    const cut = cutPicture(picture);
    sheet = { cut, front: textureOf(cut.front), back: textureOf(cut.back), spot: measure(cut.outline).face };
    sheets.set(picture, sheet);
  }
  return sheet;
}
/** The shared picture behind a sprite, for crowds that are drawn in one go. */
export const sheetOf = (sprite: PaperSprite): Sheet | undefined => origins.get(sprite);

export const makeSprite = (picture: HTMLCanvasElement, o: { id: string; height: number }): PaperSprite => fromSheet(sheetFrom(picture), o);

const surfaces = new WeakMap<PaperSprite, Surface>();
/** What an effect may write on a sprite after `set`: frost, cracks, wrinkles. */
export const surfaceOf = (sprite: PaperSprite): Surface | undefined => surfaces.get(sprite);

const colour = new THREE.Color();
const THICK = 0.045;

function fromSheet(sheet: Sheet, o: { id: string; height: number }, plane?: THREE.PlaneGeometry): PaperSprite {
  const { cut, front, back, spot } = sheet;
  const h = o.height, w = (h * cut.front.width) / cut.front.height;
  const geometry = plane ?? new THREE.PlaneGeometry(w, h, 1, 10).translate(0, h / 2, 0);
  const bend: Bend = newBend(h);
  const material = bendable(paperMaterial(front), bend, 'paper');
  const under = bendable(plainPaper(back, 0xe6ddd4), bend, 'plain');
  const group = new THREE.Group(), sheetFront = new THREE.Mesh(geometry, material), sheetBack = new THREE.Mesh(geometry, under);
  sheetFront.castShadow = sheetFront.receiveShadow = true;
  sheetBack.position.z = -THICK;
  group.add(sheetFront, sheetBack);
  let face: Face | null = null;

  const sprite: PaperSprite = {
    id: o.id, group, w, h,
    clone: () => fromSheet(sheet, o, geometry),
    set(p: PaperPose, t: number) {
      group.visible = !p.hidden && (p.alpha ?? 1) > 0.02 && Math.abs(p.k ?? 1) > 0.001;
      if (!group.visible) return;
      const q = p.squash ?? 0, k = p.k ?? 1, wide = q > 0 ? 1 + q * 0.45 : 1 / (1 - q * 0.35), high = q > 0 ? 1 - q * 0.45 : 1 - q * 0.4;
      group.position.set(p.x ?? 0, p.y ?? 0, p.z ?? 0);
      group.rotation.set(p.rx ?? 0, p.ry ?? 0, p.rz ?? 0);
      group.scale.set(k * wide, k * high, k);
      setBend(bend, p.bend ?? 0, p.curl ?? 0);
      const { tint, glow, vanish, time } = material.surface;
      colour.set(p.tint ?? '#ffffff');
      tint.value.set(colour.r, colour.g, colour.b, p.tintK ?? 0);
      glow.value = p.glow ?? 0;
      vanish.value = 1 - (p.alpha ?? 1);
      time.value = t;
      sheetBack.visible = (p.alpha ?? 1) > 0.6;
      if (p.face) {
        if (!face) {
          face = makeFace(spot.r * 2 * h, { lids: css(cut.colour) });
          group.add(face.mesh);
        }
        bend.at(spot.x * h, spot.y * h, face.mesh);
        face.set({ ...p.face, t });
      }
      if (face) face.mesh.visible = !!p.face;
    },
  };
  origins.set(sprite, sheet);
  surfaces.set(sprite, material.surface);
  return sprite;
}
