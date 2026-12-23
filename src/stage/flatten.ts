import * as THREE from 'three';
import type { World } from './world';

/**
 * The picture behind a star card. It lies over everything that has been drawn so far and lets only its light and shade
 * through, in one loud colour, like a print: with turning rays for the soap opera, with dots and a beam for the case.
 */
const PRINT = /* glsl */ `
  uniform vec3 uColour; uniform vec4 uAt; uniform float uK, uAspect, uPolice;
  varying vec2 vAt;
  void main() {
    vec2 p = (vAt - uAt.xy) * vec2(uAspect, 1.0);
    float r = length(p), a = atan(p.y, p.x) + uAt.z;
    float soft = fwidth(a) * 6.0 + 0.004;
    float ray = smoothstep(-soft, soft, sin(a * 12.0));
    vec2 grid = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p * 13.0;
    float size = 0.10 + 0.36 * clamp(0.62 * r, 0.0, 1.0);
    float dots = smoothstep(size + 0.05, size - 0.05, length(fract(grid) - 0.5));
    float beam = smoothstep(0.02, -0.02, abs(p.x + p.y * 0.35) - 0.62 - 0.22 * p.y);
    float tone = mix(mix(0.60, 0.90, ray), mix(0.52, 0.86, beam) * mix(1.0, 0.72, dots), uPolice);
    vec3 print = uColour * tone + vec3(0.42, 0.38, 0.30) * exp(-r * r * 2.2);
    gl_FragColor = vec4(mix(vec3(1.0), print, uK), 1.0);
  }`;

export interface Flattened {
  /** `x`, `y`: where the light behind the star is, -1 to 1. `k`: 0 lets the picture burn out, 1 is the finished print. */
  set(o: { colour: string; k: number; x: number; y: number; turn: number }): void;
}
export function flatten(world: World, police: boolean): Flattened {
  const uniforms = { uColour: { value: new THREE.Vector3() }, uAt: { value: new THREE.Vector4() }, uK: { value: 1 }, uAspect: { value: 1 }, uPolice: { value: police ? 1 : 0 } };
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms, fragmentShader: PRINT, vertexShader: 'varying vec2 vAt; void main() { vAt = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    // Not `transparent`: it has to be drawn before the actor. The picture beneath is multiplied with the print and added to it.
    depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcColorFactor,
  }));
  mesh.renderOrder = -100;
  mesh.frustumCulled = false;
  mesh.visible = false;
  world.camera.add(mesh);
  const colour = new THREE.Color();
  return {
    set({ colour: name, k, x, y, turn }) {
      mesh.visible = true;
      colour.set(name).convertLinearToSRGB(); // it is mixed with a finished picture
      uniforms.uColour.value.set(colour.r, colour.g, colour.b);
      uniforms.uAt.value.set(x, y, turn, 0);
      uniforms.uK.value = k;
      uniforms.uAspect.value = world.aspect;
    },
  };
}
