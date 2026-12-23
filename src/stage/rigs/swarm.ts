import * as THREE from 'three';
import type { PaperSprite } from '../api';
import { sheetOf } from '../paper';
import { mergeColour } from './tints';

/** Many small papers with the same picture, drawn in one go. The origin of each is its middle. */
export class Swarm {
  readonly mesh: THREE.InstancedMesh;
  private readonly tints: THREE.InstancedBufferAttribute;
  private readonly glows: THREE.InstancedBufferAttribute;
  /** Width and height at size 1; the longer side is 1. */
  readonly w: number;
  readonly h: number;

  constructor(paper: PaperSprite, readonly n: number) {
    const picture = sheetOf(paper);
    if (!picture) throw new Error(`the paper ${paper.id} has no picture`);
    const longest = Math.max(paper.w, paper.h);
    [this.w, this.h] = [paper.w / longest, paper.h / longest];
    const geometry = new THREE.PlaneGeometry(this.w, this.h);
    this.tints = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage);
    this.glows = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('aTint', this.tints);
    geometry.setAttribute('aGlow', this.glows);
    this.mesh = new THREE.InstancedMesh(geometry, material(picture.front), n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
  }
  /** `size` is the longer side in world units; 0 hides it. */
  put(i: number, x: number, y: number, z: number, size: number, turn = 0, o: { tint?: string; tintK?: number; glow?: number; squash?: number; ry?: number } = {}): void {
    euler.set(0, o.ry ?? 0, turn);
    const q = o.squash ?? 0;
    matrix.compose(position.set(x, y, z), quaternion.setFromEuler(euler), scale.set(Math.max(size, 1e-5) * (1 + q * 0.4), Math.max(size, 1e-5) * (1 - q * 0.4), 1));
    this.mesh.setMatrixAt(i, matrix);
    const c = mergeColour(o.tint ?? '#ffffff');
    this.tints.setXYZW(i, c.r, c.g, c.b, o.tintK ?? 0);
    this.glows.setX(i, o.glow ?? 0);
  }
  hide(i: number): void {
    this.put(i, 0, -50, 0, 0);
  }
  done(): void {
    this.mesh.instanceMatrix.needsUpdate = this.tints.needsUpdate = this.glows.needsUpdate = true;
  }
}
const matrix = new THREE.Matrix4(), position = new THREE.Vector3(), quaternion = new THREE.Quaternion(), euler = new THREE.Euler(), scale = new THREE.Vector3();

function material(map: THREE.Texture): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aTint; attribute float aGlow; varying vec4 vTint; varying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = aTint; vGlow = aGlow;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec4 vTint; varying float vGlow;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, vTint.rgb * (0.4 + 0.9 * lum), vTint.a);`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;');
  };
  m.customProgramCacheKey = () => 'swarm';
  return m;
}
