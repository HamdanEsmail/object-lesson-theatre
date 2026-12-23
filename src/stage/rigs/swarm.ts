import * as THREE from 'three';
import type { PaperSprite } from '../api';
import { sheetOf } from '../paper';
import { glow } from './cut';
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
/** Round lights behind the members of a crowd, all in one go. */
export class Halos {
  readonly mesh: THREE.InstancedMesh;
  constructor(readonly n: number, colour: string) {
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), glow(colour, 1).material, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.setColorAt(0, dim.setScalar(0));
  }
  put(i: number, x: number, y: number, z: number, size: number, strength: number): void {
    matrix.compose(position.set(x, y, z), quaternion.identity(), scale.setScalar(strength > 0.01 ? size : 1e-5));
    this.mesh.setMatrixAt(i, matrix);
    this.mesh.setColorAt(i, dim.setScalar(strength));
  }
  done(): void {
    this.mesh.instanceMatrix.needsUpdate = this.mesh.instanceColor!.needsUpdate = true;
  }
}
const dim = new THREE.Color();

/** Pushes things apart that lie on top of each other, as if they were bumping. Depends on nothing but the places given. */
export function apart(n: number, x: Float32Array, y: Float32Array, r: Float32Array, stay: { left: number; right: number; low: number; high: number } | null, rounds = 5): void {
  for (let round = 0; round < rounds; round++) {
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const dx = x[j]! - x[i]!, dy = y[j]! - y[i]!, want = r[i]! + r[j]!, d2 = dx * dx + dy * dy;
        if (d2 >= want * want || want < 1e-3) continue;
        const d = Math.sqrt(d2), push = ((want - d) / 2) * 0.8, ux = d > 1e-3 ? dx / d : Math.cos(i * 2.4), uy = d > 1e-3 ? dy / d : Math.sin(i * 2.4);
        x[i] = x[i]! - ux * push;
        y[i] = y[i]! - uy * push;
        x[j] = x[j]! + ux * push;
        y[j] = y[j]! + uy * push;
      }
      if (!stay) continue;
      x[i] = Math.min(stay.right - r[i]!, Math.max(stay.left + r[i]!, x[i]!));
      if (y[i]! < stay.high) y[i] = Math.min(stay.high - r[i]!, Math.max(stay.low + r[i]!, y[i]!));
    }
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
