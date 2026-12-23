import { stampArt } from '../cards';
import { HudCard } from '../hud';
import { clamp, ease, mix, pulse, ramp } from '../math';
import { stampTool } from '../props';
import { rays } from '../sets/burst';
import type { Piece } from './api';
import { lastLine, talk } from './talk';
import { soap } from './tone';

/** The answer in one sentence. Then a big white glove brings the stamp down on it, and the sun rises behind everybody. */
export const truth: Piece = {
  gaps: { head: 0.6, tail: 3 },
  make(ctx) {
    const { film, scene } = ctx, { world } = film, narrow = world.aspect < 1;
    const words = scene.opts.stamp, end = lastLine(ctx)?.b ?? 1, hit = end + 0.75;
    const print = words ? new HudCard(world, stampArt(words.toUpperCase(), film.gentle ? '#1f6b78' : undefined), 760) : null, tool = print && !film.gentle ? new HudCard(world, stampTool(), 770) : null;
    const sun = film.gentle ? null : film.hang(rays(soap(ctx) ? ['#ffcf4a', '#ff8fa8'] : ['#ffd23f', '#38b6c9']));
    return talk(ctx, {
      light: soap(ctx) || film.gentle ? 'gold' : 'warm', tune: film.gentle ? 'gentle' : 'finale',
      cues: tool ? [{ t: end + 0.25, noise: 'whoosh' }, { t: hit, noise: 'stamp' }, { t: hit + 0.45, noise: 'tada' }] : [],
      dress(u, { acts, show }) {
        // in a quiet film the words only appear
        if (print && film.gentle) print.set({ x: 0.5, y: 0.72, w: narrow ? 0.86 : 0.52, tall: 0.3, alpha: ramp(u, end + 0.3, 0.9, ease.soft), k: 0.96 + 0.04 * ramp(u, end + 0.3, 1.2, ease.soft) });
        if (!print || !tool || !sun) return;
        const y = 0.7, down = ramp(u, end + 0.2, hit - end - 0.2, ease.in), up = ramp(u, hit + 0.24, 0.55, ease.in), q = u - hit;
        const w = narrow ? 0.92 : 0.6;
        // the tool stands on the print; with it goes the hand
        tool.set({ x: mix(0.62, 0.5, down) + 0.12 * up, y: mix(-0.62, y - (narrow ? 0.2 : 0.3), down) - 1.25 * up, w: w * (narrow ? 0.95 : 0.8), tall: narrow ? 0.62 : 0.86, rz: 0.22 * (1 - down) - 0.2 * up, k: 1 - 0.05 * pulse(u, hit, 0.2), alpha: u > end + 0.2 && up < 1 ? 1 : 0 });
        print.set({ x: 0.5, y, w, tall: 0.36, alpha: q > 0 ? 1 : 0, k: 1 + 0.08 * pulse(u, hit + 0.26, 0.3), rz: 0.08 });
        if (!film.calm) acts.mood.shake += 0.4 * pulse(q, 0, 0.45);
        for (const { puppet: { pose } } of show.parts) {
          pose.squash += 0.22 * pulse(q, 0, 0.28);
          pose.y += 0.75 * pulse(q, 0.14, 0.5);
        }
        sun.visible = q > 0.02;
        sun.scale.setScalar(ramp(q, 0, 0.5, ease.back));
        sun.rotation.z = u * 0.16;
        const middle = (show.parts[0]?.z ?? 0) + 0.9;
        for (let i = 0; i < 20 && q > 0 && q < 1.5; i++) {
          const angle = (i / 20) * Math.PI * 2, far = 1 + 4.6 * (1 - Math.exp(-q * 3));
          film.bits.add('star', Math.cos(angle) * far * (narrow ? 0.55 : 1.35), 1.7 + Math.sin(angle) * far * 0.75 - q * q, middle, 0.62 * (1 - ramp(q, 0.9, 0.6)), angle + q * 3);
        }
      },
      camera(u, cam) {
        // a punch towards them at the hit
        const k = clamp(pulse(u, hit, 0.5)) * (film.calm ? 0 : 0.1);
        return { ...cam, p: [mix(cam.p[0], cam.l[0], k), mix(cam.p[1], cam.l[1], k), mix(cam.p[2], cam.l[2], k)] };
      },
    });
  },
};
