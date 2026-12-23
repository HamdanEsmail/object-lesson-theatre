import { afterEach, describe, expect, it, vi } from 'vitest';
import { DaytonaError, daytona } from './daytona';

const KEY = 'dtn_very_secret';
type Call = { url: string; method: string; headers: Record<string, string>; body: unknown };

function pretend(...answers: { status?: number; body?: unknown }[]) {
  const calls: Call[] = [];
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    calls.push({ url, method: init.method!, headers: init.headers as Record<string, string>, body: init.body ? JSON.parse(String(init.body)) : undefined });
    const a = answers[Math.min(calls.length, answers.length) - 1]!;
    return new Response(a.body === undefined ? '' : JSON.stringify(a.body), { status: a.status ?? 200 });
  });
  return calls;
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('Daytona', () => {
  it('creates a sandbox from a snapshot, private, labelled, going to sleep by itself', async () => {
    const calls = pretend({ body: { id: 's1', state: 'creating' } });
    expect(await daytona(KEY).create({ snapshot: 'w-1', label: 'cutter', stopAfterMinutes: 10 })).toEqual({ id: 's1', state: 'starting' });
    expect(calls[0]).toMatchObject({
      url: 'https://app.daytona.io/api/sandbox',
      method: 'POST',
      headers: { Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
      body: { snapshot: 'w-1', labels: { app: 'cutter' }, autoStopInterval: 10, public: false, target: 'us' },
    });
  });

  it('uses the right paths', async () => {
    const calls = pretend({ body: { id: 'a/b', state: 'started' } });
    const d = daytona(KEY, 'https://x.test');
    await d.get('a/b');
    await d.start('s1');
    await d.remove('s1');
    expect(calls.map((c) => `${c.method} ${c.url}`)).toEqual([
      'GET https://x.test/sandbox/a%2Fb',
      'POST https://x.test/sandbox/s1/start',
      'DELETE https://x.test/sandbox/s1',
    ]);
    expect(calls[1]!.headers).not.toHaveProperty('Content-Type');
  });

  it('reads the states', async () => {
    const states = { started: 'started', stopping: 'stopped', archived: 'archived', restoring: 'starting', pulling_snapshot: 'starting', destroying: 'gone', build_failed: 'error', something_new: 'starting' };
    for (const [theirs, ours] of Object.entries(states)) {
      pretend({ body: { id: 's1', state: theirs } });
      expect((await daytona(KEY).get('s1')).state).toBe(ours);
    }
  });

  it('takes a missing sandbox for gone', async () => {
    pretend({ status: 404, body: { message: 'Sandbox not found' } });
    expect(await daytona(KEY).get('s1')).toEqual({ id: 's1', state: 'gone' });
    await expect(daytona(KEY).remove('s1')).resolves.toBeUndefined();
    await expect(daytona(KEY).start('s1')).rejects.toMatchObject({ status: 404 });
  });

  it('lists all pages of one label', async () => {
    const calls = pretend({ body: { items: [{ id: 's1', state: 'started' }], nextCursor: 'n&2' } }, { body: { items: [{ id: 's2', state: 'stopped' }], nextCursor: null } });
    expect((await daytona(KEY).list('cutter')).map((w) => w.id)).toEqual(['s1', 's2']);
    expect(new URL(calls[0]!.url).searchParams.get('labels')).toBe('{"app":"cutter"}');
    expect(new URL(calls[1]!.url).searchParams.get('cursor')).toBe('n&2');
  });

  it('gives the address of a port with its token', async () => {
    const calls = pretend({ body: { sandboxId: 's1', url: 'https://8000-s1.proxy.test/', token: 't0' } });
    expect(await daytona(KEY).door('s1', 8000)).toEqual({
      url: 'https://8000-s1.proxy.test',
      headers: { 'x-daytona-preview-token': 't0', 'X-Daytona-Skip-Preview-Warning': 'true' },
    });
    expect(calls[0]!.url).toBe('https://app.daytona.io/api/sandbox/s1/ports/8000/preview-url');
  });

  it('never repeats the key in an error', async () => {
    pretend({ status: 401, body: { message: `Bad token ${KEY}` } });
    const e = await daytona(KEY).list('cutter').catch((x: unknown) => x);
    expect(e).toBeInstanceOf(DaytonaError);
    expect(String(e)).toContain('401');
    expect(JSON.stringify(e) + String(e) + (e as Error).stack).not.toContain(KEY);

    vi.stubGlobal('fetch', async () => {
      throw new TypeError(`cannot send Bearer ${KEY}`);
    });
    const f = (await daytona(KEY).get('s1').catch((x: unknown) => x)) as Error;
    expect(String(f) + f.stack + String(f.cause)).not.toContain(KEY);
  });

  it('gives up when no answer comes', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', (_: string, init: RequestInit) => new Promise((_ok, no) => init.signal!.addEventListener('abort', () => no(new Error('aborted')))));
    const wait = expect(daytona(KEY).get('s1')).rejects.toThrow('took too long');
    await vi.advanceTimersByTimeAsync(20_000);
    await wait;
  });
});
