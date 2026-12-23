import * as THREE from 'three';
import { paintedLater, textureOf } from '../canvas';
import { TAU, hash } from '../math';
import { sheet } from './cut';

const BLOTS: Record<string, { sea: string; land: string[]; n: number; size: number }> = {
  earth: { sea: '#2f8fe0', land: ['#5fb950', '#7ccb5c', '#e9d58a'], n: 13, size: 74 },
  moon: { sea: '#cfd3dc', land: ['#aab0bf', '#b9bfcb', '#e6e8ee'], n: 26, size: 26 },
  sun: { sea: '#ffc629', land: ['#ffdf6b', '#ffb01e', '#fff0a0'], n: 15, size: 44 },
  planet: { sea: '#e08a4e', land: ['#c96f38', '#f0b27c', '#b85c2c'], n: 14, size: 60 },
};
const NAMES: [RegExp, keyof typeof BLOTS][] = [[/sun\b|sunlight|star/i, 'sun'], [/earth|world|globe/i, 'earth'], [/moon/i, 'moon'], [/planet|mars|venus|jupiter|mercury/i, 'planet']];
/** Which ball a paper is, or null when it is something else, a satellite for example. */
export const ballOf = (words: string): string | null => NAMES.find(([re]) => re.test(words))?.[1] ?? null;

/** The skin of a ball, unrolled: whatever leaves it on the right comes in again on the left. */
function skin(kind: string): HTMLCanvasElement {
  const b = BLOTS[kind]!, W = 1024, H = 512;
  return paintedLater(W, H, (g) => {
    g.fillStyle = b.sea;
    g.fillRect(0, 0, W, H);
    if (kind === 'planet') for (let i = 0; i < 7; i++) {
      g.fillStyle = b.land[i % 3]!;
      g.fillRect(0, 40 + i * 66, W, 18 + 16 * hash(i));
    }
    for (let i = 0; i < b.n; i++) {
      const x = ((i + 0.6 * hash(i)) / b.n) * W, y = H * (0.2 + 0.6 * hash(i * 3.1)), r = b.size * (0.5 + hash(i + 0.4));
      g.fillStyle = b.land[i % b.land.length]!;
      for (const dx of [-W, 0, W]) {
        g.beginPath();
        for (let j = 0; j <= 40; j++) {
          const a = (j / 40) * TAU, q = kind === 'moon' ? 1 : 0.82 + 0.17 * Math.sin(a * 2 + i) + 0.1 * Math.sin(a * 3 + i * 2) + 0.06 * Math.sin(a * 7 + i);
          g.lineTo(x + dx + Math.cos(a) * r * q * 1.25, y + Math.sin(a) * r * q * (kind === 'earth' ? 1.35 : 1));
        }
        g.fill();
      }
    }
    if (kind === 'earth') {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, W, 38);
      g.fillRect(0, H - 44, W, 44);
    }
  });
}

/** A ball of paper: a round sheet that looks like a globe, with a bright and a dark half. */
export class Ball {
  readonly group = new THREE.Group();
  private readonly u = { map: { value: null as THREE.Texture | null }, light: { value: new THREE.Vector3(0, 0, 1) }, spin: { value: 0 }, tilt: { value: 0 }, night: { value: 0 }, own: { value: 0 }, shadow: { value: new THREE.Vector4(0, 0, 0.3, 0) }, red: { value: 0 }, clip: { value: new THREE.Vector3(0, 0, 0) } };
  constructor(kind: string, readonly r: number, rimmed = true) {
    const rim = sheet(`<circle cx="100" cy="100" r="98" fill="#fffaf0"/>`, 200, 200, r * 2.14, { rim: 0 });
    this.u.map.value = textureOf(skin(kind));
    this.u.map.value.wrapS = THREE.RepeatWrapping;
    this.u.own.value = kind === 'sun' ? 1 : 0;
    const face = new THREE.Mesh(new THREE.PlaneGeometry(r * 2, r * 2), new THREE.ShaderMaterial({
      uniforms: this.u, vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform sampler2D map; uniform vec3 light; uniform float spin, tilt, night, own, red; uniform vec4 shadow; uniform vec3 clip; varying vec2 vAt;
        void main() {
          float r2 = dot(vAt, vAt);
          if (r2 > 1.0 || (clip.z > 0.0 && distance(vAt, clip.xy) > clip.z)) discard;
          vec3 n = vec3(vAt, sqrt(1.0 - r2));
          float c = cos(tilt), s = sin(tilt);
          vec3 m = vec3(c * n.x + s * n.y, -s * n.x + c * n.y, n.z);
          vec2 at = vec2(atan(m.x, m.z) / 6.2831853 - spin, asin(clamp(m.y, -1.0, 1.0)) / 3.1415927 + 0.5);
          // the seam of the map must not show as a line
          vec3 col = textureGrad(map, at, vec2(0.002, 0.0), vec2(0.0, 0.002)).rgb;
          col *= 0.86 + 0.2 * dot(n, normalize(vec3(-0.5, 0.6, 0.7)));
          float day = smoothstep(-0.05, 0.05, dot(n, normalize(light)));
          vec3 dark = col * vec3(0.10, 0.12, 0.26) + vec3(0.012, 0.014, 0.05);
          col = mix(col, mix(dark, col * 1.18, day), night * (1.0 - own));
          float spot = smoothstep(shadow.z, shadow.z * 0.72, distance(vAt, shadow.xy)) * shadow.w;
          col = mix(col, dark * 0.7, spot);
          col = mix(col, col * vec3(0.75, 0.2, 0.13), red);
          col = mix(col, col * 1.25 + vec3(0.12, 0.06, 0.0), own);
          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    face.position.z = 0.02;
    if (rimmed) this.group.add(rim);
    this.group.add(face);
  }
  set(o: { light?: readonly [number, number, number]; spin?: number; tilt?: number; night?: number; shadow?: readonly [number, number, number, number]; red?: number; /** Shows only what lies in this circle: middle and radius, measured in radii of the ball. */ clip?: readonly [number, number, number] }): void {
    if (o.clip) this.u.clip.value.set(...o.clip);
    if (o.light) this.u.light.value.set(...o.light);
    this.u.spin.value = o.spin ?? 0;
    this.u.tilt.value = o.tilt ?? 0;
    this.u.night.value = o.night ?? 0;
    this.u.red.value = o.red ?? 0;
    if (o.shadow) this.u.shadow.value.set(...o.shadow);
    else this.u.shadow.value.w = 0;
  }
}
