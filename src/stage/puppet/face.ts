import * as THREE from 'three';
import type { Mood } from '@shared/words';
import { canvas, inkOf, textureOf } from '../canvas';
import { inLimelight } from '../paper-material';
import { blink, moodFace, type FaceState } from './moods';
import { paintFace, styleFor, type FaceStyle } from './paint-face';

/**
 * A face that can be put on anything: papers, props, a cloud. The actors use the same painter, but bend their face
 * together with their body.
 *
 *   const face = makeFace(1.1, { lids: '#5fc3f2' });
 *   sprite.add(face.mesh);          // the middle of the face is the origin, it looks towards +z
 *   face.set({ mood: 'scared', look: [0.6, 0], mouth: 0.4, t });
 */
export interface Face {
  readonly mesh: THREE.Object3D;
  /** `look` is -1 to 1, y down. `mouth` is the loudness of the voice, 0 to 1. The same numbers give the same face. */
  set(s: { mood: Mood; look?: [number, number]; mouth?: number; t: number }): void;
}

/** The plane is larger than the face, because brows, sweat and tears reach beyond it. */
export const ROOM = 512 / 300;

/** @param size diameter of the circle that the face fills, in world units. */
export function makeFace(size: number, o: { lids?: string; lashes?: boolean } = {}): Face {
  const skin = new FaceSkin(styleFor(o.lids ?? '#8a5a4a', { lashes: o.lashes }), 256);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size * ROOM, size * ROOM), skin.material);
  mesh.renderOrder = 3;
  mesh.position.z = 0.02;
  const seed = size * 10 + (o.lids?.length ?? 0);
  const holder = new THREE.Group();
  holder.add(mesh);
  const state = moodFace('calm');
  return {
    mesh: holder,
    set({ mood, look, mouth, t }) {
      moodFace(mood, state);
      if (look) {
        state.lookX = look[0];
        state.lookY = look[1];
      }
      if (mouth !== undefined) speak(state, mouth);
      state.open *= blink(t, seed);
      skin.paint(state, t);
    },
  };
}

/** Lays the movement of speaking over the mouth of a mood. */
export function speak(state: FaceState, loudness: number): void {
  if (loudness <= 0.02) return;
  state.mouth = Math.max(state.mouth * 0.35, Math.min(1.1, loudness * 1.18));
  state.grit = 0;
}

/** The canvas of one face. It is painted again only when something visible has changed. */
export class FaceSkin {
  readonly material: THREE.MeshLambertMaterial;
  private readonly picture: HTMLCanvasElement;
  private readonly texture: THREE.CanvasTexture;
  private last = '';

  constructor(public style: FaceStyle, private readonly size = 384) {
    this.picture = canvas(size, size);
    this.texture = textureOf(this.picture);
    this.material = inLimelight(new THREE.MeshLambertMaterial({
      map: this.texture, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2,
      // otherwise three draws back and front one after the other, and looks for the shader anew each time
      forceSinglePass: true,
    }));
  }

  /** Returns whether it had to paint. `rate`: how often a second tears run and lips tremble. */
  paint(state: FaceState, t: number, rate = 12): boolean {
    const beat = Math.floor(t * rate), key = keyOf(state, beat);
    if (key === this.last) return false;
    this.last = key;
    // Painted from the rounded numbers, so that a picture does not depend on which of two almost equal states came first.
    for (const name in state) rounded[name as keyof FaceState] = round(name, state[name as keyof FaceState]);
    paintFace(inkOf(this.picture), this.size, this.style, rounded, beat / rate);
    this.texture.needsUpdate = true;
    return true;
  }

  restyle(style: FaceStyle): void {
    this.style = style;
    this.last = '';
  }

  dispose(): void {
    this.texture.dispose();
    this.material.dispose();
  }
}

const rounded = moodFace('calm');
/** Steps that nobody sees at the size of a face; eyes that follow something need finer ones. */
const round = (name: string, v: number) => (name === 'lookX' || name === 'lookY' ? Math.round(v * 18) / 18 : Math.round(v * 12) / 12);

/** Two states with the same key look the same. Tears, trembling and sweat move by themselves, with the beat. */
function keyOf(s: FaceState, beat: number): string {
  const moving = s.wobble > 0.05 || s.tear > 0.05 || s.sweat > 0.05 || s.vein > 0.05;
  let key = moving ? `${beat}` : '';
  for (const name in s) key += `,${round(name, s[name as keyof FaceState])}`;
  return key;
}
