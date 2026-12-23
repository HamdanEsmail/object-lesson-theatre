import * as THREE from 'three';

/** Paper that bows: sideways (`x`) and towards the audience (`y`), as two angles between its lower and its upper edge. */
export interface Bend {
  readonly value: { value: THREE.Vector3 };
  /** Puts something that is glued to the paper where the paper has gone. */
  at(x: number, y: number, thing: THREE.Object3D): void;
}

const SIDE = 1.1, FRONT = 1.3;

export function newBend(height: number): Bend {
  const value = { value: new THREE.Vector3(0, 0, height) };
  return {
    value,
    at(x, y, thing) {
      const { x: side, y: front } = value.value, a = (side * y) / height, b = (front * y) / height;
      const run = (angle: number, turn: number) => (Math.abs(angle) < 1e-3 ? 0 : (height * (1 - Math.cos(turn))) / angle);
      thing.position.set(x * Math.cos(a) + run(side, a), y - (y - (Math.abs(side) < 1e-3 ? y : (height * Math.sin(a)) / side)) - x * Math.sin(a), run(front, b) + 0.03);
      thing.rotation.set(b, 0, -a);
    },
  };
}
export function setBend(bend: Bend, side: number, front: number): void {
  bend.value.value.x = side * SIDE;
  bend.value.value.y = front * FRONT;
}

const BOW = /* glsl */ `
{
  float up = transformed.y / uBend.z;
  float a = uBend.x * up, b = uBend.y * up;
  float x = transformed.x, y = transformed.y;
  float high = abs(uBend.x) > 0.001 ? uBend.z * sin(a) / uBend.x : y;
  transformed.x = x * cos(a) + (abs(uBend.x) > 0.001 ? uBend.z * (1.0 - cos(a)) / uBend.x : 0.0);
  transformed.y = high - x * sin(a);
  if (abs(uBend.y) > 0.001) {
    transformed.z += uBend.z * (1.0 - cos(b)) / uBend.y;
    transformed.y -= y - uBend.z * sin(b) / uBend.y;
  }
}
`;

/** Teaches a material to bow. `kind` names the program, so that all sheets of a kind share one. */
export function bendable<T extends THREE.Material>(material: T, bend: Bend, kind: string): T {
  const before = material.onBeforeCompile.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer);
    (shader.uniforms as Record<string, unknown>).uBend = bend.value;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uBend;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${BOW}`);
  };
  material.customProgramCacheKey = () => `${kind}-bow`;
  return material;
}
