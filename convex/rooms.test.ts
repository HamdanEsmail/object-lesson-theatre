import { expect, test, vi } from 'vitest';
import type { Mark } from '../shared/types';
import { api, internal } from './_generated/api';
import { DEVICE, OTHER, type Backend, backend, wholeShow } from './test.setup';

const FILM = 'the-fall-guy';
const open = async (t: Backend, film = FILM, device = DEVICE) => (await t.mutation(api.rooms.open, { device, film }))!;
const mark = (t: Backend, code: string, m: Mark, device = DEVICE) => t.mutation(api.rooms.mark, { device, code, mark: m });
const vote = (t: Backend, code: string, voter: string, choice: number, round: 'before' | 'during' = 'during') => t.mutation(api.votes.put, { code, voter, name: voter, round, choice });
const board = async (t: Backend, code: string) => (await t.query(api.votes.board, { code }))!;

test('a recorded film can be voted on from other phones, and the answer comes with the film', async () => {
  const t = backend(), code = await open(t);
  expect(code).toMatch(/^[a-z0-9]{6}$/);
  expect(await board(t, code)).toMatchObject({ question: 'Why does toast always fall butter side down?', mark: 'before', right: null, votes: [], thinking: 0 });
  expect((await board(t, code)).choices).toHaveLength(3);
  expect(await vote(t, code, 'grandma', 1)).toBe(false);
  await mark(t, code, 'guess', OTHER); // not the screen on which it plays
  expect((await board(t, code)).mark).toBe('before');
  await mark(t, code, 'guess');
  expect(await vote(t, code, 'grandma', 1)).toBe(true);
  await mark(t, code, 'voted');
  expect(await vote(t, code, 'grandma', 0)).toBe(false);
  expect((await board(t, code)).right).toBeNull();
  await mark(t, code, 'revealed');
  await mark(t, code, 'guess');
  expect(await board(t, code)).toMatchObject({ mark: 'revealed', right: 0, votes: [{ name: 'grandma', round: 'during', choice: 1 }] });
});

test('whoever has the page open counts as thinking until they have voted', async () => {
  const t = backend(), code = await open(t);
  for (const voter of ['grandma', 'uncle', 'grandma']) await t.mutation(api.votes.sit, { code, voter });
  expect(await board(t, code)).toMatchObject({ thinking: 2, votes: [] });
  await vote(t, code, 'uncle', 2, 'before');
  await mark(t, code, 'guess');
  await vote(t, code, 'uncle', 2);
  expect(await board(t, code)).toMatchObject({ thinking: 1, votes: expect.arrayContaining([{ name: 'uncle', round: 'during', choice: 2 }]) });
  await t.mutation(api.votes.sit, { code, voter: 'uncle' });
  expect((await board(t, code)).thinking).toBe(1);
  await mark(t, code, 'voted');
  await t.mutation(api.votes.sit, { code, voter: 'latecomer' });
  expect((await board(t, code)).thinking).toBe(1);
});

test('the screen gets the votes of the others only, because it knows its own', async () => {
  const t = backend(), code = await open(t);
  await mark(t, code, 'guess');
  for (const voter of [DEVICE, `${DEVICE}-1`, 'grandma']) await vote(t, code, voter, 0);
  expect((await t.query(api.votes.board, { code, without: DEVICE }))!.votes.map((v) => v.name)).toEqual(['grandma']);
  expect((await board(t, code)).votes).toHaveLength(3);
});

test('a finished film of a family can be played for others, one that is still being made cannot, and no other word opens anything', async () => {
  const t = backend(), { code: film } = await wholeShow(t), code = await open(t, film, OTHER);
  await mark(t, code, 'guess', OTHER);
  expect(await vote(t, code, 'grandma', 1)).toBe(true);
  expect(await board(t, code)).toMatchObject({ votes: [{ choice: 1 }], choices: (await board(t, film)).choices });
  expect((await board(t, film)).votes).toEqual([]);
  await t.run(async (ctx) => ctx.db.patch((await ctx.db.query('shows').first())!._id, { status: 'writing' }));
  for (const other of [film, 'constructor', 'the-songs-that-stay', '']) expect(await open(t, other)).toBeNull();
});

test('a room and its votes are gone after a day', async () => {
  const t = backend(), code = await open(t);
  await t.mutation(api.votes.sit, { code, voter: 'grandma' });
  await t.mutation(internal.cleaning.sweep, {});
  expect(await board(t, code)).not.toBeNull();
  vi.spyOn(Date, 'now').mockReturnValue(new Date().getTime() + 25 * 3600_000);
  await t.mutation(internal.cleaning.sweep, {});
  expect(await board(t, code)).toBeNull();
  expect(await t.run(async (ctx) => (await ctx.db.query('votes').collect()).length)).toBe(0);
});

test('nobody opens rooms without end', async () => {
  const t = backend();
  let n = 0;
  while (n < 50 && (await open(t))) n++;
  expect(n).toBe(12);
  expect(await open(t, FILM, OTHER)).not.toBeNull();
});
