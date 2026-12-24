import { describe, expect, test, vi } from 'vitest';
import { api, internal } from './_generated/api';
import { instead } from './partners/fake';
import { DEVICE, OTHER, ask, backend, photograph, theEnd, wholeShow } from './test.setup';

const again = (n: number) => `Why is the sky blue, number ${n}?`;

describe('limits', () => {
  test('the third new show of a device on a day is refused, a neighbour still gets one', async () => {
    const t = backend();
    await theEnd(t, await ask(t, again(1)));
    await theEnd(t, await ask(t, again(2)));
    const third = await t.mutation(api.shows.ask, { device: DEVICE, table: 'breakfast', question: again(3), kind: 'soap' });
    expect(third).toMatchObject({ no: { kind: 'limit' } });
    expect(await t.query(api.house.status, { device: DEVICE })).toMatchObject({ open: false, left: { you: 0, today: 8 } });
    expect(await t.query(api.house.status, { device: OTHER })).toMatchObject({ open: true, say: null, left: { you: 2, today: 8 } });
  });

  test('everybody together has a limit too', async () => {
    vi.stubEnv('DAY_LIMIT', '1');
    const t = backend();
    await ask(t, again(1));
    expect(await t.mutation(api.shows.ask, { device: OTHER, table: 'breakfast', question: again(2), kind: 'soap' })).toMatchObject({ no: { kind: 'limit' } });
  });

  test('a second tap on the button is the same show', async () => {
    const t = backend();
    expect(await ask(t)).toBe(await ask(t));
    expect((await t.query(api.house.status, { device: DEVICE })).left.you).toBe(1);
  });

  test('behind the door only those who know the code start something, without a daily limit', async () => {
    vi.stubEnv('DOOR', 'a1b2c3d4');
    const t = backend();
    expect(await t.query(api.house.status, { device: DEVICE })).toMatchObject({ open: false });
    expect(await t.mutation(api.shows.ask, { device: DEVICE, table: 'breakfast', question: again(0), kind: 'soap' })).toMatchObject({ no: { kind: 'closed' } });
    expect(await t.mutation(api.house.door, { device: DEVICE, code: 'wrong' })).toBe(false);
    expect(await t.mutation(api.house.door, { device: DEVICE, code: ' A1B2C3D4 ' })).toBe(true);
    for (let i = 0; i < 3; i++) await theEnd(t, await ask(t, again(i)));
    expect(await t.query(api.house.status, { device: OTHER })).toMatchObject({ open: false });
    await expect(t.mutation(api.photos.uploadUrl, { device: OTHER })).rejects.toThrow('not opened');
  });

  test('without money nobody calls Claude', async () => {
    const asked = vi.fn();
    for (const name of ['gate', 'grumble', 'sheet', 'check', 'look']) instead[name] = asked;
    vi.stubEnv('SPEND_LIMIT_CENTS', '59');
    const t = backend();
    expect(await t.mutation(api.shows.ask, { device: DEVICE, table: 'breakfast', question: again(1), kind: 'soap' })).toMatchObject({ no: { kind: 'closed' } });
    expect(asked).not.toHaveBeenCalled();
  });

  test('a part of the money is kept for a later day, and the house says when', async () => {
    vi.stubEnv('SPEND_LIMIT_CENTS', '160');
    vi.stubEnv('RESERVE_CENTS', '101');
    vi.stubEnv('RESERVE_UNTIL', '2027-01-16');
    const now = vi.spyOn(Date, 'now').mockReturnValue(Date.UTC(2027, 0, 15, 23, 59));
    const t = backend(), house = () => t.query(api.house.status, { device: DEVICE });
    expect(await house()).toMatchObject({ open: false, say: 'The money for new shows is used up until January 16. The recorded shows still play.' });
    now.mockReturnValue(Date.UTC(2027, 0, 16, 0, 1));
    expect(await house()).toMatchObject({ open: true });
  });

  test('when the money runs out on the way the next call is not made, and what was reserved is given back', async () => {
    const sheet = vi.fn();
    instead.sheet = sheet;
    vi.stubEnv('SPEND_LIMIT_CENTS', '61');
    const t = backend();
    await t.run((ctx) => ctx.db.insert('spend', { spent: 0, reserved: 0 }));
    instead.search = async () => {
      await t.run(async (ctx) => ctx.db.patch((await ctx.db.query('spend').first())!._id, { spent: 600_000 }));
      return undefined;
    };
    const { show } = await wholeShow(t);
    expect(show).toMatchObject({ status: 'failed', problem: { kind: 'closed' } });
    expect(sheet).not.toHaveBeenCalled();
    expect((await t.run((ctx) => ctx.db.query('spend').first()))!.reserved).toBe(0);
  });
});

describe('cleaning', () => {
  test('a show, its photo and its files go after a day; what was kept stays', async () => {
    instead.speak = () => ({ mp3: new ArrayBuffer(1000), seconds: 1 });
    const t = backend();
    const codes: string[] = [];
    for (const n of [1, 2]) {
      const { photoId } = await photograph(t);
      const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: again(n), kind: 'detective' })) as { code: string };
      await theEnd(t, code);
      codes.push(code);
    }
    const files = () => t.run(async (ctx) => (await ctx.db.system.query('_storage').collect()).length);
    const all = await files();
    await t.mutation(api.shows.keep, { device: OTHER, code: codes[0]! });
    await t.mutation(api.shows.keep, { device: DEVICE, code: codes[1]! });
    vi.spyOn(Date, 'now').mockReturnValue(new Date().getTime() + 25 * 3600_000);
    await t.mutation(internal.cleaning.sweep, {});
    expect(await t.query(api.shows.view, { code: codes[0]!, device: DEVICE })).toBeNull();
    expect(await t.query(api.shows.view, { code: codes[1]!, device: DEVICE })).toMatchObject({ status: 'done', keep: true });
    expect(await files()).toBe(all / 2);
    expect(await t.run(async (ctx) => (await ctx.db.query('photos').collect()).length)).toBe(1);
  });

  test('a table is forgotten at once when somebody asks for it', async () => {
    instead.speak = () => ({ mp3: new ArrayBuffer(1000), seconds: 1 });
    const t = backend();
    const { photoId } = await photograph(t);
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: again(1), kind: 'detective' })) as { code: string };
    await theEnd(t, code);
    expect(await t.mutation(internal.cleaning.forget, { code })).toBe(1);
    expect(await t.mutation(internal.cleaning.forget, { code })).toBe(0);
    expect(await t.run(async (ctx) => (await ctx.db.system.query('_storage').collect()).length)).toBe(0);
    expect(await t.query(api.photos.view, { photoId })).toBeNull();
  });

  test('a photo without a question goes when the visitor takes another one, a failed show when they say so', async () => {
    const t = backend();
    const { photoId } = await photograph(t);
    expect(await t.mutation(api.cleaning.forgetPhoto, { device: OTHER, photoId })).toBe(false);
    expect(await t.mutation(api.cleaning.forgetPhoto, { device: DEVICE, photoId })).toBe(true);
    instead.sheet = () => ({ lacks: '' });
    const second = await photograph(t);
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId: second.photoId, question: again(1), kind: 'detective' })) as { code: string };
    expect((await theEnd(t, code)).status).toBe('failed');
    // The family has its show back, but the house has read for it.
    expect((await t.query(api.house.status, { device: DEVICE })).left).toEqual({ you: 2, today: 9 });
    expect(await t.mutation(api.cleaning.forgetMine, { device: DEVICE, code })).toBe(true);
    expect(await t.run(async (ctx) => (await ctx.db.system.query('_storage').collect()).length)).toBe(0);
  });

  test('the family can delete photo and film itself, nobody else can', async () => {
    instead.speak = () => ({ mp3: new ArrayBuffer(1000), seconds: 1 });
    const t = backend();
    const { photoId } = await photograph(t);
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: again(1), kind: 'detective' })) as { code: string };
    expect(await t.mutation(api.cleaning.forgetMine, { device: DEVICE, code })).toBe(false); // still being made
    expect(await t.mutation(api.cleaning.forgetPhoto, { device: DEVICE, photoId })).toBe(false); // it is needed
    await theEnd(t, code);
    await t.mutation(api.shows.keep, { device: DEVICE, code });
    expect(await t.mutation(api.cleaning.forgetMine, { device: OTHER, code })).toBe(false);
    expect(await t.query(api.shows.view, { code, device: DEVICE })).toMatchObject({ status: 'done' });
    expect(await t.mutation(api.cleaning.forgetMine, { device: DEVICE, code })).toBe(true);
    expect(await t.query(api.shows.view, { code, device: DEVICE })).toBeNull();
    expect(await t.query(api.photos.view, { photoId })).toBeNull();
    expect(await t.run(async (ctx) => (await ctx.db.system.query('_storage').collect()).length)).toBe(0);
  });

  test('uploads that nobody used and voices of scenes that never came go, everything else stays', async () => {
    instead.speak = () => ({ mp3: new ArrayBuffer(1000), seconds: 1 });
    const t = backend();
    const { photoId } = await photograph(t);
    await theEnd(t, ((await t.mutation(api.shows.ask, { device: DEVICE, photoId, question: again(1), kind: 'detective' })) as { code: string }).code);
    const files = () => t.run(async (ctx) => (await ctx.db.system.query('_storage').collect()).map((f) => f._id));
    const used = await files();
    await t.run((ctx) => ctx.storage.store(new Blob(['a voice'], { type: 'audio/mpeg' })));
    await t.run((ctx) => ctx.storage.store(new Blob(['a photo'], { type: 'image/jpeg' })));
    vi.spyOn(Date, 'now').mockReturnValue(new Date().getTime() + 26 * 3600_000);
    await t.mutation(internal.cleaning.strays, {});
    expect(await files()).toEqual(used);
  });
});

describe('workshops', () => {
  const claim = (t: ReturnType<typeof backend>, warming = false) => t.mutation(internal.workshops.claim, { warming, snapshot: 's1' });

  test('there are two at most, and one is taken by one photo at a time', async () => {
    const t = backend();
    const first = await claim(t);
    expect(await claim(t)).not.toBeNull();
    expect(await claim(t)).toBeNull();
    await t.mutation(internal.workshops.built, { workshop: first!.workshop, sandbox: 'box' });
    await t.mutation(internal.workshops.release, { workshop: first!.workshop, broken: false });
    expect(await claim(t)).toEqual({ workshop: first!.workshop, sandbox: 'box' });
  });

  test('one that is being warmed up is worth waiting for, and a warm one is left alone', async () => {
    const t = backend();
    const warm = await claim(t, true);
    expect(await claim(t)).toBeNull();
    expect(await claim(t, true)).toBeNull();
    await t.mutation(internal.workshops.built, { workshop: warm!.workshop, sandbox: 'box' });
    await t.mutation(internal.workshops.release, { workshop: warm!.workshop, broken: false });
    expect(await claim(t, true)).toBeNull();
    expect((await claim(t))!.sandbox).toBe('box');
  });
});
