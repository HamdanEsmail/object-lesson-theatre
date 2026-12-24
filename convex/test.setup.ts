/// <reference types="vite/client" />
// What the tests of the backend share: an empty backend with invented partners who do not take any time.
// Convex leaves out files with two dots in their name.
import rateLimiter from '@convex-dev/rate-limiter/test';
import { convexTest } from 'convex-test';
import { afterEach, beforeEach, expect, vi } from 'vitest';
import type { FilmKind, ShowView } from '../shared/types';
import { api } from './_generated/api';
import { instead } from './partners/fake';
import schema from './schema';

export const DEVICE = 'device-of-the-family';
export const OTHER = 'device-of-the-neighbour';

const VARIABLES = ['DOOR', 'DAY_LIMIT', 'SHOWS_A_DEVICE', 'SPEND_LIMIT_CENTS', 'RESERVE_CENTS', 'RESERVE_UNTIL', 'WORKSHOP_SNAPSHOT', 'ANTHROPIC_API_KEY', 'DAYTONA_API_KEY'];

beforeEach(() => {
  for (const name of VARIABLES) vi.stubEnv(name, undefined);
  vi.stubEnv('PARTNERS', 'fake');
  vi.stubEnv('FAKE_PACE', '0');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', () => Promise.reject(new Error('no test may use the network')));
});
afterEach(() => {
  for (const name of Object.keys(instead)) delete instead[name];
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

export type Backend = ReturnType<typeof backend>;
export function backend() {
  const t = convexTest(schema, import.meta.glob('./**/*.ts'));
  rateLimiter.register(t);
  return t;
}

export async function until<T>(look: () => Promise<T>, isThere: (value: T) => boolean): Promise<T> {
  // Long enough for a slow machine that does ten other things.
  for (const end = performance.now() + 15_000; performance.now() < end; ) {
    const value = await look();
    if (isThere(value)) return value;
    await new Promise((ok) => setTimeout(ok, 5));
  }
  throw new Error(`it never came to that: ${JSON.stringify(await look()).slice(0, 600)}`);
}

/** The head of a JPEG that says 1600 × 1200. */
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, 1200 >> 8, 1200 & 255, 1600 >> 8, 1600 & 255, 3, 0, 0, 0, 0, 0, 0, 0, 0, 0xff, 0xd9]);

export async function photograph(t: Backend, bytes = JPEG, device = DEVICE) {
  const file = await t.run((ctx) => ctx.storage.store(new Blob([bytes], { type: 'image/jpeg' })));
  const photoId = await t.mutation(api.photos.start, { device, file, width: 1600, height: 1200 });
  const view = await until(() => t.query(api.photos.view, { photoId }), (p) => p?.status !== 'cutting');
  return { photoId, file, view: view! };
}

export async function ask(t: Backend, question = 'Why do my fingers go wrinkly?', kind: FilmKind = 'detective', device = DEVICE): Promise<string> {
  const answer = await t.mutation(api.shows.ask, { device, table: 'breakfast', question, kind });
  expect(answer).toHaveProperty('code');
  return (answer as { code: string }).code;
}

const OVER = ['done', 'failed', 'refused'];
export const theEnd = (t: Backend, code: string): Promise<ShowView> =>
  until(() => t.query(api.shows.view, { code, device: DEVICE }), (s) => OVER.includes(s!.status)) as Promise<ShowView>;

export async function wholeShow(t: Backend, question?: string, kind?: FilmKind) {
  const code = await ask(t, question, kind);
  const show = await theEnd(t, code);
  return { code, show, scenes: await t.query(api.shows.scenes, { code }) };
}
