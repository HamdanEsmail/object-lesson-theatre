import type { FilmKind } from '@shared/words';
import { type Ink, gold, halo, paintedLater, shade } from './canvas';
import { HudCard } from './hud';
import { TAU, ease, mix, pulse, ramp } from './math';
import { glovePicture } from './puppet/hands';
import type { World } from './world';

/** Seconds that the picture of the two hands lasts. */
export const TOUCH = 1.15;

/** One picture between the others, very near: two fingertips meet, or a hand falls on a shoulder. */
export function handsInsert(world: World, kind: FilmKind, runner: HTMLCanvasElement): (q: number) => void {
  const love = kind === 'soap', order = 640;
  const ground = new HudCard(world, love ? rosy() : rushing(), order), light = new HudCard(world, flare(love), order + 1);
  const right = new HudCard(world, arm(love ? 'point' : 'claw', love ? '#d8b23a' : '#b48d53', true), order + 4);
  const left = new HudCard(world, love ? arm('point', '#241a2c', false) : runner, order + 3);
  return (q) => {
    if (q < 0 || q > TOUCH) return;
    const { aspect } = world, narrow = aspect < 1, k = ramp(q, 0, 0.78, ease.soft), hit = q - 0.8;
    ground.set({ x: 0.5, y: 0.5, w: Math.max(1.04, 1.9 / aspect), tall: 9 });
    if (love) {
      const gap = mix(0.17, 0.0, k) + 0.006 * Math.sin(q * 31) * (1 - k);
      left.set({ x: (narrow ? 0.16 : 0.235) - gap, y: 0.53, w: narrow ? 0.72 : 0.56, tall: 0.6, rz: 0.03 });
      right.set({ x: (narrow ? 0.84 : 0.765) + gap, y: 0.47, w: narrow ? 0.72 : 0.56, tall: 0.6, rz: 0.03 });
      light.set({ x: 0.5, y: 0.5, w: narrow ? 1.5 : 0.8, tall: 2.6, k: 0.35 + 0.35 * k + 0.9 * ramp(hit, 0, 0.25, ease.out), rz: q * 0.5 });
      return;
    }
    left.set({ x: narrow ? 0.34 : 0.36, y: 0.62 + 0.02 * Math.sin(q * 26) + 0.06 * pulse(hit, 0, 0.3), w: narrow ? 0.86 : 0.5, tall: 0.92, rz: 0.12 });
    right.set({ x: mix(1.35, narrow ? 0.8 : 0.72, ramp(q, 0.15, 0.62, ease.in)), y: 0.42, w: narrow ? 0.8 : 0.56, tall: 0.6, rz: 0.1 });
    light.set({ x: 0.5, y: 0.42, w: narrow ? 1 : 0.55, tall: 1.6, k: ramp(hit, 0, 0.18, ease.back), alpha: hit > 0 ? 1 : 0, rz: 0.3 });
  };
}

const rosy = () => paintedLater(480, 480, (g) => {
  g.fillStyle = halo(g, 240, 240, 10, 330, [[0, '#fff0b8'], [0.35, '#ff9a8a'], [1, '#a81e5c']]);
  g.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 15; i++) {
    g.fillStyle = 'rgba(255,240,220,.16)';
    g.beginPath();
    g.arc((i * 137) % 480, (i * 211) % 480, 12 + ((i * 53) % 40), 0, TAU);
    g.fill();
  }
});
const rushing = () => paintedLater(480, 480, (g) => {
  g.fillStyle = shade(g, [0, 0, 480, 0], [[0, '#0f2f48'], [1, '#1f7488']]);
  g.fillRect(0, 0, 480, 480);
  for (let i = 0; i < 34; i++) {
    g.fillStyle = i % 3 ? 'rgba(190,240,245,.28)' : 'rgba(255,120,170,.4)';
    g.fillRect((i * 97) % 300 - 60, (i * 71) % 480, 160 + ((i * 37) % 200), 3 + (i % 4) * 2);
  }
});
/** Rays around the place where they touch. */
const flare = (love: boolean) => paintedLater(512, 512, (g) => {
  g.translate(256, 256);
  g.fillStyle = love ? 'rgba(255,250,214,.92)' : '#ffd23f';
  g.beginPath();
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * TAU, r = i % 2 ? 84 : 190 + 58 * Math.sin(i * 2.3);
    g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  g.fill();
  if (love) {
    g.fillStyle = halo(g, 0, 0, 4, 150, [[0, '#ffffff'], [1, 'rgba(255,255,255,0)']]);
    g.fillRect(-150, -150, 300, 300);
  }
});
function arm(shape: 'point' | 'claw', cloth: string, mirrored: boolean): HTMLCanvasElement {
  return paintedLater(1000, 460, (g: Ink) => {
    if (mirrored) {
      g.translate(1000, 0);
      g.scale(-1, 1);
    }
    g.fillStyle = '#fffdf6';
    g.fillRect(-20, 128, 420, 204);
    g.fillStyle = cloth;
    g.fillRect(-20, 140, 408, 180);
    g.fillStyle = 'rgba(255,255,255,.16)';
    g.fillRect(-20, 156, 408, 34);
    g.fillStyle = gold(g, 360, 120, 440, 340);
    g.beginPath();
    g.roundRect(356, 118, 74, 224, 24);
    g.fill();
    g.translate(650, 230);
    g.rotate(Math.PI / 2);
    if (shape === 'point') g.translate(52, 0); // the finger, not the palm, lies on the middle line
    g.drawImage(glovePicture(shape, 640), -330, -330, 660, 660);
  });
}
