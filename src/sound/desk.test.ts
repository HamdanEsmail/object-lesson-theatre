import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BEFORE, PLACE, ROUND } from './catalogue';
import { createDesk } from './desk';
import { DUCKED } from './duck';
import { Invented, type Source, answers, invent, pass } from './invented';

let world: ReturnType<typeof invent>;
beforeEach(() => void (world = invent()));
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ctx = () => Invented.all.at(-1)!;
/** What was started, without the single sample that wakes the speakers. */
const played = () => ctx().sources.filter((s) => s.started && s.buffer!.length > 1);
const loops = () => played().filter((s) => s.loop);
const faderOf = (s: Source) => s.to[0]!.gain;
const ready = async () => {
  const desk = createDesk();
  await Promise.all([desk.unlock(), pass(0.2)]);
  await pass(1);
  return desk;
};

describe('the clock', () => {
  it('stands still until somebody taps, then follows the sound', async () => {
    const desk = createDesk();
    await pass(1);
    expect(desk.state()).toBe('locked');
    const before = desk.now();
    await Promise.all([desk.unlock(), pass(0.2)]);
    await pass(2);
    expect(desk.state()).toBe('on');
    expect(desk.now() - before).toBeCloseTo(2.2, 1);
  });

  it('never runs backwards, whatever the browser does', async () => {
    const desk = await ready();
    let last = desk.now();
    const look = () => {
      expect(desk.now()).toBeGreaterThanOrEqual(last);
      last = desk.now();
    };
    for (const event of ['interrupted', 'running', 'suspended', 'running']) {
      ctx().turn(event);
      for (let i = 0; i < 10; i++) await pass(0.1), look();
    }
    ctx().currentTime -= 3;
    await pass(1), look();
    await ctx().close();
    await Promise.all([desk.unlock(), pass(0.2)]), look();
    await pass(1), look();
  });

  it('stands still with the sound during a phone call and goes on after it', async () => {
    const desk = await ready();
    Invented.willing = false;
    ctx().turn('interrupted');
    const before = desk.now();
    await pass(5);
    expect(desk.now()).toBeCloseTo(before, 1);
    expect(desk.state()).toBe('locked');
    Invented.willing = true;
    await pass(1);
    expect(desk.state()).toBe('on');
    await pass(1);
    expect(desk.now()).toBeGreaterThan(before + 1);
  });

  it('wakes a sound that says it runs and does not', async () => {
    const desk = await ready();
    ctx().stuck = true;
    const resumed = ctx().resumed;
    await pass(2);
    expect(ctx().resumed).toBeGreaterThan(resumed);
    const before = desk.now();
    await pass(4);
    expect(desk.state()).toBe('broken'); // the film goes on without it
    await pass(2);
    expect(desk.now()).toBeGreaterThan(before + 2);
    ctx().stuck = false;
    await pass(1);
    expect(desk.state()).toBe('on');
  });

  it('goes on without sound where there is none', async () => {
    Invented.willing = false;
    const desk = createDesk();
    await Promise.all([desk.unlock(), pass(2)]);
    expect(desk.state()).toBe('broken');
    const before = desk.now();
    await pass(1);
    expect(desk.now() - before).toBeCloseTo(1, 1);
    // the next tap may find a better mood
    Invented.willing = true;
    await Promise.all([desk.unlock(), pass(0.3)]);
    expect(desk.state()).toBe('on');
  });

  it('comes back when the page is seen again', async () => {
    await ready();
    ctx().turn('suspended');
    world.page.hidden = true;
    await pass(3);
    expect(ctx().state).toBe('suspended');
    world.page.hidden = false;
    world.page.dispatchEvent(new Event('visibilitychange'));
    expect(ctx().state).toBe('running');
  });
});

describe('voices', () => {
  it('play at their second and push the music down by nine decibels', async () => {
    const desk = await ready();
    answers.set('a.mp3', 2);
    const voice = await desk.voice('a.mp3');
    expect(voice.seconds).toBeCloseTo(2);
    expect(voice.loudness.length).toBe(100);
    desk.tune('morning', desk.now());
    await pass(0.1);
    const at = desk.now() + 1;
    voice.play(at);
    await pass(0.05);
    const source = played().at(-1)!, start = source.started!.at;
    expect(start - ctx().currentTime).toBeCloseTo(0.95, 1);
    const music = loops()[0]!.to[0]!.to[0]!.gain;
    expect(music.goal(start - 0.5)).toBe(1);
    expect(music.goal(start + 0.5)).toBeCloseTo(DUCKED);
    expect(music.goal(start + 2.5)).toBe(1);
  });

  it('that do not come become silence of the right length after six seconds, and are heard if they come later', async () => {
    const desk = await ready();
    for (const answer of ['never', 'broken', 'torn'] as const) {
      answers.set('x.mp3', answer);
      let done = false;
      const coming = desk.voice('x.mp3', { seconds: 3 }).then((v) => ((done = true), v));
      await pass(5.8);
      expect(done).toBe(answer !== 'never');
      await pass(0.4);
      const voice = await coming, before = played().length;
      expect(voice.seconds).toBe(3);
      expect(voice.loudness.length).toBe(150);
      expect(Math.max(...voice.loudness)).toBeGreaterThan(0.3); // the mouth moves for the caption
      expect(() => voice.play(desk.now())()).not.toThrow();
      expect(played().length).toBe(before);
    }
  });

  it('that begin too late skip what has passed, and stop when told', async () => {
    const desk = await ready();
    answers.set('a.mp3', 2);
    const voice = await desk.voice('a.mp3', { part: 'squeak', mood: 'shocked' });
    const stop = voice.play(desk.now() - 0.5);
    expect(played().at(-1)!.started!.from).toBeCloseTo(0.5, 1);
    stop();
    expect(played().at(-1)!.stopped).toBeGreaterThan(0);
  });
});

describe('music', () => {
  it('loops from the first bar without its margins, and changes hands', async () => {
    const desk = await ready();
    desk.tune('soap-theme', desk.now());
    await pass(0.1);
    const [first] = loops();
    expect(first).toMatchObject({ loopStart: BEFORE, loopEnd: BEFORE + ROUND['soap-theme'] });
    expect(first!.started!.from).toBe(BEFORE);
    await pass(3);
    desk.tune('soap-love', desk.now() + 1);
    await pass(0.1);
    const now = ctx().currentTime;
    expect(faderOf(first!).goal(now + 0.5)).toBe(1);
    expect(faderOf(first!).goal(now + 1.1)).toBe(0);
    await pass(5);
    expect(first!.stopped).not.toBeNull();
    expect(loops()).toHaveLength(2);
    desk.tune(null, desk.now());
    await pass(4);
    expect(loops().every((l) => l.stopped !== null)).toBe(true);
  });

  it('goes on over the border of a scene when the next one wants the same tune', async () => {
    const desk = await ready();
    desk.tune('inside', desk.now());
    await pass(4);
    desk.hush();
    desk.tune('inside', desk.now() + 0.06);
    await pass(3);
    expect(loops()).toHaveLength(1);
    expect(loops()[0]!.stopped).toBeNull();
    expect(faderOf(loops()[0]!).goal(ctx().currentTime)).toBe(1);
  });

  it('plays on when the next scene says nothing about it, and ends when it asks for silence', async () => {
    const desk = await ready();
    desk.tune('soap-theme', desk.now());
    await pass(4);
    desk.hush();
    desk.noise('whoosh', desk.now() + 0.06);
    await pass(3);
    expect(loops()[0]!.stopped).toBeNull();
    desk.hush();
    desk.noise('whoosh', desk.now() + 0.06);
    desk.tune(null, desk.now() + 0.06);
    await pass(3);
    expect(loops()[0]!.stopped).not.toBeNull();
  });

  it('takes up its thread after a pause', async () => {
    const desk = await ready();
    desk.tune('inside', desk.now());
    await pass(4);
    desk.hush();
    await pass(10);
    expect(loops()[0]!.stopped).not.toBeNull();
    desk.tune('inside', desk.now());
    await pass(0.1);
    expect(loops()[1]!.started!.from).toBeCloseTo(BEFORE + 4.15, 1);
  });

  it('does not play a tune that was planned for a scene that is over', async () => {
    const desk = await ready();
    desk.tune('morning', desk.now() + 5);
    await pass(1);
    desk.hush();
    expect(loops()[0]!.stopped).not.toBeNull();
  });

  it('is there again on new wires', async () => {
    const desk = await ready();
    desk.tune('finale', desk.now());
    await pass(2);
    await ctx().close();
    await Promise.all([desk.unlock(), pass(0.3)]);
    await pass(0.2);
    expect(Invented.all).toHaveLength(2);
    expect(loops()).toHaveLength(1);
  });
});

describe('noises', () => {
  it('come from their place in the one file, once', async () => {
    const desk = await ready();
    const at = desk.now() + 0.5;
    desk.noise('slap', at, 1.2);
    desk.noise('slap', at + 0.01);
    await pass(0.1);
    expect(played()).toHaveLength(1);
    expect(played()[0]!.started!.long).toBe(PLACE.slap[1]);
    expect(faderOf(played()[0]!).value).toBe(1.2);
  });

  it('are left out when their moment is over or the scene is', async () => {
    const desk = await ready();
    desk.noise('ding', desk.now() - 1);
    expect(played()).toHaveLength(0);
    desk.noise('ding', desk.now() + 3);
    desk.hush();
    expect(played()[0]!.stopped).not.toBeNull();
  });

  it('do nothing without a sound file', async () => {
    answers.clear();
    vi.stubGlobal('fetch', async () => Promise.reject(new Error('offline')));
    const desk = await ready();
    expect(() => (desk.noise('ding', desk.now()), desk.tune('morning', desk.now()))).not.toThrow();
    await pass(1);
    expect(played()).toHaveLength(0);
  });
});
