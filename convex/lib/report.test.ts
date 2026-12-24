import { afterEach, expect, test, vi } from 'vitest';
import { posted, report } from './report';

const DSN = 'https://abc123@o1.ingest.us.sentry.io/42';
afterEach(() => (vi.unstubAllEnvs(), vi.unstubAllGlobals(), vi.restoreAllMocks()));

function post(answer: () => Promise<Response>) {
  const calls: { url: string; body: string }[] = [];
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('fetch', (url: string, init: RequestInit) => (calls.push({ url, body: String(init.body) }), answer()));
  return calls;
}

test('without an address a failure only goes to the log', () => {
  const calls = post(async () => new Response());
  report(new Error('no paper left'), 'drawing');
  expect(calls).toHaveLength(0);
  expect(console.error).toHaveBeenCalledWith('drawing: Error: no paper left');
});

test('with an address Sentry hears what failed and where, and no keys', async () => {
  vi.stubEnv('SENTRY_DSN', DSN);
  const calls = post(async () => new Response());
  report(new TypeError('refused with Bearer very-secret'), 'search');
  await posted();
  expect(calls).toHaveLength(1);
  expect(calls[0]!.url).toBe('https://o1.ingest.us.sentry.io/api/42/envelope/?sentry_key=abc123&sentry_version=7');
  const [head, item, event] = calls[0]!.body.split('\n').map((line) => JSON.parse(line));
  expect(item).toEqual({ type: 'event' });
  expect(event).toMatchObject({ event_id: head.event_id, level: 'error', tags: { where: 'search', side: 'convex' }, exception: { values: [{ type: 'TypeError', value: 'refused with …' }] } });
  expect(event.event_id).toMatch(/^[0-9a-f]{32}$/);
  expect(calls[0]!.body).not.toContain('very-secret');
});

test('an action waits until its letters are gone, and a letter that gets lost breaks nothing', async () => {
  vi.stubEnv('SENTRY_DSN', DSN);
  let sent = false;
  post(async () => {
    await new Promise((done) => setTimeout(done, 20));
    sent = true;
    throw new Error('the post is closed');
  });
  report(new Error('x'), 'y');
  await posted();
  expect(sent).toBe(true);
});

test('an address that makes no sense is no reason to fail', () => {
  vi.stubEnv('SENTRY_DSN', 'nonsense');
  const calls = post(async () => new Response());
  report('something', 'somewhere');
  expect(calls).toHaveLength(0);
});
