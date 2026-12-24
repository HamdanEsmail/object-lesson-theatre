import * as THREE from 'three';

/**
 * Paper that things can happen to. One patched Lambert material shows every effect that changes the surface: a colour laid
 * over it, a level that rises, frost, wrinkles, cracks, a half that is missing, dissolving, glowing, its inside. All of them are plain
 * numbers, so an effect is a function of time like everything else.
 */
export interface Surface {
  tint: { value: THREE.Vector4 }; // colour and how much of it
  fill: { value: THREE.Vector4 }; // colour and height of the level, 0 to 1
  /** Run empty: how much of it, from the top down, is only a pale shell. */
  empty: { value: number };
  frost: { value: number };
  wrinkle: { value: number };
  crack: { value: number };
  vanish: { value: number };
  glow: { value: number };
  /** -1 shows only the left half, 1 only the right one, 0 everything. */
  half: { value: number };
  /** Torn in two: how wide the gap is, in shares of the width. The sheet has to be that much wider. */
  gap: { value: number };
  /** Cut through: the colour of what is inside, and how far the knife has come. The peel stays as a rim. */
  inside: { value: THREE.Vector4 };
  /** The colour that the inside is taking on, and how far it has come. */
  turn: { value: THREE.Vector4 };
  /** Above this height there is nothing: a flame that has gone out. */
  crop: { value: number };
  /** Where somebody has bitten into it, and how much is gone. */
  bite: { value: THREE.Vector3 };
  time: { value: number };
}
/** A value of `crop` that takes nothing away. */
export const WHOLE = 2;

export const newSurface = (): Surface => ({
  tint: { value: new THREE.Vector4(1, 0, 0, 0) }, fill: { value: new THREE.Vector4(0, 0, 1, 0) },
  empty: { value: 0 }, frost: { value: 0 }, wrinkle: { value: 0 }, crack: { value: 0 }, vanish: { value: 0 }, glow: { value: 0 },
  half: { value: 0 }, gap: { value: 0 }, time: { value: 0 },
  inside: { value: new THREE.Vector4(1, 1, 1, 0) }, turn: { value: new THREE.Vector4(1, 1, 1, 0) }, crop: { value: WHOLE },
  bite: { value: new THREE.Vector3(0.92, 0.76, 0) },
});

/**
 * Light that only the actors get, the same for all of them: a floor under their brightness, so that a face can be read in a
 * dark room, a coloured light from behind on both edges, and bars of light through blinds. Set by the world before a picture.
 */
export const limelight = {
  uLift: { value: 0 }, uRimLeft: { value: new THREE.Vector3() }, uRimRight: { value: new THREE.Vector3() },
  /** Strength, and how many pixels from one bar to the next. */
  uBars: { value: new THREE.Vector2(0, 40) },
};
const LIME_DECLARE = /* glsl */ `
uniform float uLift; uniform vec3 uRimLeft, uRimRight; uniform vec2 uBars;
float gone(sampler2D picture, vec2 at) { return 1.0 - texture2D(picture, at).a * step(0.0, at.x) * step(at.x, 1.0); }
float edge(sampler2D picture, vec2 at, float to) {
  return gone(picture, at + vec2(0.014 * to, 0.0)) * 0.5 + gone(picture, at + vec2(0.03 * to, 0.004)) * 0.3 + gone(picture, at + vec2(0.052 * to, 0.008)) * 0.2;
}
`;
const LIME = /* glsl */ `
float bar = uBars.x * (smoothstep(-0.25, 0.25, sin((gl_FragCoord.y + gl_FragCoord.x * 0.12) * 6.2832 / uBars.y)) - 0.45);
totalEmissiveRadiance += diffuseColor.rgb * max(-0.3, uLift + bar);
`;
const RIM = /* glsl */ `
totalEmissiveRadiance += uRimLeft * edge(map, vMapUv, -1.0) + uRimRight * edge(map, vMapUv, 1.0);
`;
function lime(shader: { uniforms: object; fragmentShader: string }, rim: boolean) {
  Object.assign(shader.uniforms, limelight);
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${LIME_DECLARE}`)
    .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${LIME}${rim ? RIM : ''}`);
}
/** Lets the limelight fall on a material of an actor. `rim` needs a picture with a transparent ground. */
export function inLimelight<T extends THREE.Material>(material: T, rim = false): T {
  material.onBeforeCompile = (shader) => lime(shader, rim);
  material.customProgramCacheKey = () => (rim ? 'lime-rim' : 'lime');
  return material;
}

const DECLARE = /* glsl */ `
uniform vec4 uTint, uFill, uInside, uTurn;
uniform vec3 uBite;
uniform float uCrop, uEmpty, uFrost, uWrinkle, uCrack, uVanish, uGlow, uHalf, uGap, uTime;
float speck(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float jag(float v) { return abs(fract(v) - 0.5); }
/** Where a torn sheet shows which part of its picture; outside of it there is nothing. */
vec2 torn(vec2 at) {
  if (uGap < 0.002) return at;
  float x = 0.5 + (at.x - 0.5) * (1.0 + uGap), rip = 0.5 + 0.09 * (jag(at.y * 6.0) + 0.5 * jag(at.y * 15.0) - 0.37);
  if (abs(x - rip) < uGap * 0.5) discard;
  return vec2(x - sign(x - rip) * uGap * 0.5, at.y);
}
/** 1 where the paper goes on for so far (in shares of its shorter side) in every direction, 0 near its edge. */
float within(sampler2D picture, vec2 at, float far) {
  vec2 size = vec2(textureSize(picture, 0)), step1 = far * min(size.x, size.y) / size;
  float all = 0.0;
  for (int i = 0; i < 12; i++) {
    vec2 p = at + step1 * vec2(cos(0.5236 * float(i)), sin(0.5236 * float(i)));
    all += texture2D(picture, p).a * step(0.0, p.x) * step(p.x, 1.0) * step(0.0, p.y) * step(p.y, 1.0);
  }
  return smoothstep(0.93, 0.995, all / 12.0);
}
/** Cut through with a knife that comes from above: flesh with fibres, lighter under the peel. It changes its colour in blots. */
vec3 opened(sampler2D picture, vec2 q, vec3 peel, float grain) {
  float knife = 1.06 - 1.12 * uInside.a + 0.03 * jag(q.x * 5.0), below = step(q.y, knife);
  float flesh = within(picture, q, 0.082), pith = within(picture, q, 0.125);
  float blot = 0.5 + 0.22 * sin(q.x * 13.0 + 2.6 * sin(q.y * 8.0)) + 0.22 * sin(q.y * 15.0 + 2.2 * sin(q.x * 10.0 + 1.0));
  vec3 meat = mix(uInside.rgb, uTurn.rgb, smoothstep(blot - 0.22, blot + 0.22, uTurn.a * 1.5 - 0.25));
  vec2 out1 = q - vec2(0.5, 0.45);
  meat *= 0.965 + 0.05 * sin(atan(out1.y, out1.x) * 34.0) * smoothstep(0.08, 0.42, length(out1)) + 0.06 * (grain - 0.5);
  meat = mix(mix(meat, vec3(1.0), 0.32), meat, pith);
  vec3 skin = peel * (1.0 - 0.45 * flesh * (1.0 - flesh) * 4.0);
  float shine = smoothstep(0.035, 0.0, abs(q.y - knife)) * step(uInside.a, 0.985);
  return mix(mix(mix(skin, meat, flesh), peel, below), vec3(1.0), shine);
}
`;
const PICTURE = /* glsl */ `
vec2 q = torn(vMapUv);
diffuseColor *= texture2D(map, q);
`;
const PAINT = /* glsl */ `
{
  float grain = speck(floor(q * 72.0));
  if (grain < uVanish) discard;
  float brim = uCrop + 0.012 * sin(q.x * 31.0);
  if (q.y > brim) discard;
  if (q.y > brim - 0.016) diffuseColor.rgb = vec3(1.0, 0.99, 0.96); // the rim of the paper
  if (uBite.z > 0.001) {
    vec2 size = vec2(textureSize(map, 0)), away = (q - uBite.xy) * size / min(size.x, size.y);
    float teeth = length(away) - 0.37 * uBite.z * (0.84 + 0.16 * abs(sin(atan(away.y, away.x) * 4.5)));
    if (teeth < 0.0) discard;
    if (teeth < 0.022) diffuseColor.rgb = vec3(1.0, 0.99, 0.96);
  }
  if (uInside.a > 0.001) diffuseColor.rgb = opened(map, q, diffuseColor.rgb, grain);
  float edge = 0.5 + 0.05 * (jag(q.y * 9.0) + jag(q.y * 23.0) - 0.5);
  if (uHalf < -0.5 && q.x > edge) discard;
  if (uHalf > 0.5 && q.x < edge) discard;
  float lum = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
  diffuseColor.rgb = mix(diffuseColor.rgb, uTint.rgb * (0.4 + 0.9 * lum), uTint.a);
  float level = uFill.a + 0.012 * sin(q.x * 26.0 + uTime * 3.0);
  if (uFill.a > 0.001 && q.y < level) diffuseColor.rgb = mix(diffuseColor.rgb, uFill.rgb * (0.55 + 0.6 * lum), q.y > level - 0.018 ? 0.35 : 0.78);
  if (uEmpty > 0.001) {
    float left = 1.0 - uEmpty + 0.012 * sin(q.x * 26.0 + uTime * 3.0);
    vec3 shell = mix(vec3(0.90, 0.93, 0.97), vec3(1.0), smoothstep(0.35, 0.8, lum)) * (0.72 + 0.3 * lum);
    if (q.y > left) diffuseColor.rgb = q.y < left + 0.016 ? vec3(0.45, 0.62, 0.78) : mix(diffuseColor.rgb, shell, 0.86);
  }
  if (uWrinkle > 0.001) {
    float fold = sin(q.y * 46.0 + 3.0 * sin(q.x * 7.0) + 1.4 * sin(q.x * 19.0 + q.y * 11.0));
    diffuseColor.rgb *= 1.0 - uWrinkle * (0.62 * smoothstep(0.45, 1.0, fold) - 0.26 * smoothstep(0.4, 1.0, -fold));
  }
  if (uFrost > 0.001) {
    float rime = smoothstep(0.75, 0.2, min(min(q.x, 1.0 - q.x), min(q.y, 1.0 - q.y)) * 3.0 + 0.25 * grain + (1.0 - uFrost));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.82, 0.94, 1.0) * (0.75 + 0.35 * lum), 0.45 * uFrost + 0.5 * rime);
  }
  if (uCrack > 0.001) {
    float a = abs(q.x - 0.5 - 0.10 * (jag(q.y * 6.0) - 0.25) - 0.06 * jag(q.y * 17.0));
    float b = abs(q.y - 0.55 - 0.22 * (q.x - 0.5) - 0.08 * (jag(q.x * 8.0) - 0.25));
    float line = min(a + step(uCrack, 1.0 - q.y), b + step(uCrack, abs(q.x - 0.5) * 2.0));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.05, 0.07), smoothstep(0.012, 0.004, line));
  }
}
`;

export function paperMaterial(map: THREE.Texture, surface: Surface = newSurface()): THREE.MeshLambertMaterial & { surface: Surface } {
  const m = new THREE.MeshLambertMaterial({ map, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
  m.onBeforeCompile = (shader) => {
    const u = shader.uniforms as Record<string, unknown>;
    u.uTint = surface.tint;
    u.uFill = surface.fill;
    u.uEmpty = surface.empty;
    u.uFrost = surface.frost;
    u.uWrinkle = surface.wrinkle;
    u.uCrack = surface.crack;
    u.uVanish = surface.vanish;
    u.uGlow = surface.glow;
    u.uHalf = surface.half;
    u.uGap = surface.gap;
    u.uInside = surface.inside;
    u.uTurn = surface.turn;
    u.uCrop = surface.crop;
    u.uBite = surface.bite;
    u.uTime = surface.time;
    lime(shader, true);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${DECLARE}`)
      .replace('#include <map_fragment>', `${PICTURE}\n${PAINT}`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * uGlow;');
  };
  m.customProgramCacheKey = () => 'paper';
  return Object.assign(m, { surface });
}

/** Cloth, hands, scenery: paper to which nothing happens. */
export const plainPaper = (map: THREE.Texture, colour = 0xffffff): THREE.MeshLambertMaterial =>
  new THREE.MeshLambertMaterial({ map, color: colour, alphaTest: 0.5, alphaToCoverage: true, side: THREE.DoubleSide });
