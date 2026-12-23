import { describe, expect, it } from 'vitest';
import { Clock } from './clock';

describe('the clock of a scene', () => {
  it('stands still until it runs, and goes on where it was held', () => {
    let now = 100;
    const clock = new Clock(() => now);
    expect(clock.u).toBe(0);
    clock.run(0);
    now = 103;
    expect(clock.u).toBe(3);
    clock.hold();
    now = 200;
    expect(clock.u).toBe(3);
    clock.run(clock.u);
    now = 201.5;
    expect(clock.u).toBe(4.5);
  });
  it('says when a second of the scene is on the clock of the sound', () => {
    const clock = new Clock(() => 50);
    clock.run(2);
    expect(clock.at(2)).toBe(50);
    expect(clock.at(5)).toBe(53);
  });
});
