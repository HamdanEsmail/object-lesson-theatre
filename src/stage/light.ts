import { mix } from './math';

/** The light on stage as plain numbers, so that one mood of light can fade into another. */
export interface Light {
  /** Red, green, blue (0 to 1) and strength. */
  ambient: Lamp; key: Lamp; left: Lamp; right: Lamp;
  keyAt: Spot3; leftAt: Spot3; rightAt: Spot3;
  /** Dark edges of the picture, 0 to 1. */
  vignette: number;
}
type Lamp = [number, number, number, number];
type Spot3 = [number, number, number];

const lamp = (hex: number, strength: number): Lamp => {
  const c = (shift: number) => ((hex >> shift) & 255) / 255;
  return [c(16), c(8), c(0), strength];
};
const OFF = lamp(0xffffff, 0);

export const newLight = (o: Partial<Light> = {}): Light => ({
  ambient: lamp(0xffeeee, 1.5), key: lamp(0xfff0dc, 2.1), left: OFF, right: OFF,
  keyAt: [-5, 9, 9], leftAt: [-4, 3.6, 2], rightAt: [4, 3.6, 2], vignette: 0.32, ...o,
});

/** What the word after `light` means, and the light of the sets. */
export const LIGHTS = {
  day: newLight({ ambient: lamp(0xffffff, 1.6), key: lamp(0xfff8ea, 2.1), vignette: 0.15 }),
  warm: newLight({ left: lamp(0xffa45a, 0.9), right: lamp(0xffa45a, 0.9), leftAt: [-3, 3.6, -2.4], rightAt: [3, 3.6, -2.4] }),
  cold: newLight({ ambient: lamp(0x9fb4ff, 0.95), key: lamp(0xc4d6ff, 1.7), keyAt: [4, 8, 7], vignette: 0.45 }),
  red: newLight({ ambient: lamp(0xff8a8a, 0.8), key: lamp(0xff6a5a, 2), left: lamp(0xff2a3a, 1.2), right: lamp(0xff2a5a, 0.8), vignette: 0.5 }),
  green: newLight({ ambient: lamp(0xb4e8b0, 0.85), key: lamp(0xc8ff9a, 1.6), left: lamp(0x6adf5a, 0.9), vignette: 0.45 }),
  gold: newLight({ ambient: lamp(0xfff0dc, 1.35), key: lamp(0xffecc8, 2.4), left: lamp(0xffb850, 1), right: lamp(0xffb850, 1), vignette: 0.28 }),
  dark: newLight({ ambient: lamp(0x5a5f96, 0.42), key: lamp(0x8a96d8, 0.45), vignette: 0.75 }),
  storm: newLight({ ambient: lamp(0xa8a4ff, 1.05), key: lamp(0xd2d4ff, 1.7), keyAt: [4, 8, 6], left: lamp(0xffa45a, 0.5), leftAt: [-3, 3.6, -2.4], vignette: 0.5 }),
  office: newLight({
    ambient: lamp(0xb4c0e2, 1.2), key: lamp(0xdce2ff, 1.75), keyAt: [-6, 7, 8], left: lamp(0xff3f86, 0.5), leftAt: [-5.4, 3.8, -1],
    right: lamp(0xffc27a, 1.35), rightAt: [0.6, 3, 3.6], vignette: 0.5,
  }),
  gentle: newLight({ ambient: lamp(0xffe8d8, 1.25), key: lamp(0xfff0dc, 1.6), left: lamp(0xffc89a, 0.6), vignette: 0.3 }),
  photo: newLight({ ambient: lamp(0xffffff, 3.14), key: lamp(0xffffff, 0), vignette: 0 }),
  burst: newLight({ ambient: lamp(0xffe2ea, 1.3), key: lamp(0xfff4e2, 2.5), keyAt: [-4, 7, 10], vignette: 0.25 }),
} satisfies Record<string, Light>;
export type LightName = keyof typeof LIGHTS;

const mixList = (a: number[], b: number[], k: number, into: number[]) => {
  for (let i = 0; i < a.length; i++) into[i] = mix(a[i]!, b[i]!, k);
};
export function mixLight(a: Light, b: Light, k: number, into: Light): Light {
  for (const name of ['ambient', 'key', 'left', 'right', 'keyAt', 'leftAt', 'rightAt'] as const) mixList(a[name], b[name], k, into[name]);
  into.vignette = mix(a.vignette, b.vignette, k);
  return into;
}
/** A copy that may be written into. */
export const copyLight = (l: Light): Light => ({
  ambient: [...l.ambient], key: [...l.key], left: [...l.left], right: [...l.right],
  keyAt: [...l.keyAt], leftAt: [...l.leftAt], rightAt: [...l.rightAt], vignette: l.vignette,
});
