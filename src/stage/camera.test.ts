import { describe, expect, it } from 'vitest';
import { type ShotSize, type Subject, frame, project } from './camera';

const actor = (x: number, h = 2.6, z = 0): Subject => ({
  x, z, half: 1.2, feet: 0, top: h + 0.4, faceX: x + 0.1, faceY: h * 0.65, faceR: h * 0.25,
});
const aspects = [0.75, 1.33, 1.78, 2.16];

describe('frame', () => {
  for (const aspect of aspects) {
    for (const size of ['wide', 'full', 'medium'] as ShotSize[]) {
      it(`keeps every actor inside a ${size} picture of ${aspect}`, () => {
        const people = [actor(-2.6, 1.6), actor(0, 3.4, -1), actor(2.8, 2.2, 0.6)];
        for (const yaw of [-0.35, 0, 0.35]) for (const push of [0, 1]) for (const lead of [0, 0.8]) {
          const cam = frame(people, { size, aspect, yaw, push, lead });
          for (const s of people) {
            for (const x of [s.faceX - s.faceR, s.faceX + s.faceR]) for (const y of [s.faceY - s.faceR, s.faceY + s.faceR]) {
              const [px, py] = project(cam, aspect, [x, y, s.z]);
              expect(px).toBeGreaterThan(0);
              expect(px).toBeLessThan(1);
              expect(py).toBeGreaterThan(0);
              expect(py).toBeLessThan(1);
            }
          }
        }
      });
    }
    it(`fills a close picture of ${aspect} with the face`, () => {
      const s = actor(1);
      const cam = frame([s], { size: 'close', aspect });
      const [, top] = project(cam, aspect, [s.faceX, s.faceY + s.faceR, 0]), [, low] = project(cam, aspect, [s.faceX, s.faceY - s.faceR, 0]);
      expect(low - top).toBeGreaterThan(aspect < 1 ? 0.3 : 0.4);
    });
  }
  it('comes closer with a push', () => {
    const at = (push: number) => frame([actor(0)], { size: 'medium', aspect: 1.78, push }).p[2];
    expect(at(1)).toBeLessThan(at(0));
  });
});
