import { expect, test } from 'vitest';
import { afterwards, collecting } from './afterwards';

test('without a collector a job is done at once', () => {
  let done = false;
  afterwards(() => (done = true));
  expect(done).toBe(true);
});

test('a collector gives the jobs back in their order and does none of them', () => {
  const done: number[] = [];
  const [made, jobs] = collecting(() => {
    afterwards(() => done.push(1));
    afterwards(() => done.push(2));
    return 'rig';
  });
  expect(made).toBe('rig');
  expect(done).toEqual([]);
  jobs.forEach((job) => job());
  expect(done).toEqual([1, 2]);
});

test('after a mistake while building, jobs are done at once again', () => {
  expect(() => collecting(() => { throw new Error('torn'); })).toThrow('torn');
  let done = false;
  afterwards(() => (done = true));
  expect(done).toBe(true);
});
