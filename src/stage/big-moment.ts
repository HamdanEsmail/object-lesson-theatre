import type { Doing, Mood } from './acts';
import type { Subject } from './camera';
import { hitOf } from './coverage';
import { ring } from './effects';
import { type Light, LIGHTS, mixLight } from './light';
import { pulse, ramp } from './math';
import type { Performance } from './performance';
import type { Film } from './pieces/api';
import { mixFace, moodFace } from './puppet/moods';

const state = moodFace('calm');

/** Everybody holds their breath, the room goes dark, one light stays; then the hit, and everybody jumps. */
export function bigMoment(d: Doing, u: number, { film, mood, light, show, subject: s }: { film: Film; mood: Mood; light: Light; show: Performance; subject: Subject | null }): void {
  const hit = hitOf(d), q = u - hit;
  const hush = ramp(u, d.a - 0.5, 0.7) * (1 - ramp(u, hit, 0.12));
  mixLight(light, LIGHTS.dark, 0.55 * hush, light);
  if (s) {
    show.attention = { x: s.x, y: s.faceY, k: ramp(u, d.a - 0.4, 0.3) * (1 - ramp(u, d.b + 0.9, 0.4)) };
    const lit = Math.max(hush, 0.45 * (1 - ramp(u, d.b, 0.6)) * ramp(u, hit, 0.1));
    if (!mood.spot || mood.spot.k < lit) mood.spot = { x: s.x, y: s.faceY, z: s.z, k: lit };
  }
  // after the hit it is brighter than before, and everybody can see what has happened
  light.lift += 0.16 * ramp(u, hit, 0.12) * (1 - ramp(u, d.b + 1, 0.6));
  if (film.gentle) return;
  if (!film.calm) {
    mood.shake += 0.3 * pulse(q, 0, 0.5);
    mood.flash = Math.max(mood.flash, q > 0 ? 0.5 * Math.exp(-q * 7) : 0);
  }
  if (s && d.args[1] !== 'multiply') ring({ x: s.x, y: s.feet, z: s.z, height: s.top - s.feet }, film.bits, q, 12, 2.8);
  for (const p of show.parts) {
    if (p.id === d.args[0]) continue;
    const { pose } = p.puppet, stunned = ramp(u, d.a - 0.2, 0.4) * (1 - ramp(u, d.b + 0.7, 0.5));
    pose.y += 0.5 * pulse(q, 0.02, 0.4);
    pose.squash += 0.06 * hush - 0.08 * pulse(q, 0, 0.35);
    if (stunned > 0) mixFace(pose.mask, moodFace(q < 0 ? 'scared' : 'shocked', state), 0.85 * stunned, pose.mask);
  }
}
