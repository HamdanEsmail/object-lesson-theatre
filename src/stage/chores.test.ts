import { expect, test } from 'vitest';
import { Chores, type Steps, atOnce, tidying } from './chores';

function* counting(name: string, n: number, log: string[]): Steps<string> {
  for (let i = 1; i <= n; i++) {
    log.push(`${name}${i}`);
    yield;
  }
  return name;
}

test('stops when the time is used up and goes on with the next picture', async () => {
  const chores = new Chores(), log: string[] = [];
  let clock = 0;
  const done = chores.do(1, counting('a', 5, log));
  chores.work(2, () => clock++);
  expect(log).toEqual(['a1', 'a2']);
  while (!chores.idle) chores.work(0, () => clock++);
  expect(log).toHaveLength(5);
  expect(await done).toBe('a');
});

test('what is needed first is done first, however late it came', () => {
  const chores = new Chores(), log: string[] = [];
  void chores.do(3, counting('late', 2, log));
  chores.work(0, () => 0);
  void chores.do(2, counting('soon', 2, log));
  while (!chores.idle) chores.work(0, () => 0);
  expect(log).toEqual(['late1', 'soon1', 'soon2', 'late2']);
});

test('one broken piece of work does not stop the others', async () => {
  const chores = new Chores(), log: string[] = [];
  const broken = chores.do(1, (function* (): Steps<void> {
    throw new Error('torn paper');
  })());
  const fine = chores.do(2, counting('b', 1, log));
  const seen = expect(broken).rejects.toThrow('torn paper');
  while (!chores.idle) chores.work(0, () => 0);
  await seen;
  expect(await fine).toBe('b');
});

test('all at once', () => {
  const log: string[] = [];
  expect(atOnce(counting('c', 3, log))).toBe('c');
  expect(log).toHaveLength(3);
});
test('somebody tidies up after every step, also after the last one', () => {
  const log: string[] = [];
  expect(atOnce(tidying(counting('d', 2, log), () => log.push('tidy')))).toBe('d');
  expect(log).toEqual(['d1', 'tidy', 'd2', 'tidy', 'tidy']);
});
