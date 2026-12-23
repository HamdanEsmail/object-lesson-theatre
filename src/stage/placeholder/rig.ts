import * as THREE from 'three';
import type { Cam, Label, MakeRig, PaperSprite } from '../api';
import { ease, pulse, ramp } from '../math';

/** Stands in for the eleven paper models: whatever a move names comes to the middle and jumps. */
export const placeholderRig: MakeRig = (ctx) => {
  const group = new THREE.Group();
  const names = [...new Set([...Object.entries(ctx.opts).filter(([key]) => !['rig', 'view'].includes(key)).map(([, v]) => v), ...ctx.moves.flatMap((m) => m.args)])].slice(0, 4);
  const parts: { sprite: PaperSprite; label: Label; name: string; x: number; y: number }[] = names.map((name, i) => {
    const sprite = ctx.paper(name), label = ctx.label(name);
    group.add(sprite.group, label.group);
    const upright = ctx.aspect < 1;
    const across = upright ? (i % 2) - 0.5 : i - (names.length - 1) / 2;
    return { sprite, label, name, x: across * 2.9, y: upright ? 0.6 + (names.length > 2 && i < 2 ? 3.1 : 0) : 1 };
  });
  return {
    group, cues: ctx.moves.map((m) => ({ t: m.a, noise: m.big ? 'squeeze' : 'pop' })),
    draw(u): Cam {
      parts.forEach(({ sprite, label, name, x, y }, i) => {
        let k = ramp(u, 0.2 + i * 0.2, 0.5, ease.back), squash = 0, glow = 0;
        for (const m of ctx.moves) {
          const named = m.args.length === 0 || m.args.includes(name) || Object.entries(ctx.opts).some(([key, v]) => v === name && m.args.includes(key));
          if (!named) continue;
          squash += 0.4 * pulse(u, m.a, m.b - m.a);
          glow = Math.max(glow, 0.4 * pulse(u, m.a, m.b - m.a));
          if (m.big) k *= 1 + 0.25 * pulse(u, m.a, m.b - m.a);
        }
        sprite.set({ x, y: y + 0.06 * Math.sin(u * 2 + i), k, squash, glow }, u);
        label.set({ x, y: y - 0.32, z: 0.4, k });
      });
      const tall = ctx.aspect < 1 ? 8.2 : 5.6;
      const wide = (ctx.aspect < 1 ? 6.2 : names.length * 2.9 + 1.4) / ctx.aspect;
      const far = Math.max(tall, wide) / 2 / Math.tan(0.26);
      return { p: [0, ctx.aspect < 1 ? 3.6 : 2.3, far - u * 0.05], l: [0, ctx.aspect < 1 ? 3.4 : 2.05, 0], f: 30 };
    },
  };
};
