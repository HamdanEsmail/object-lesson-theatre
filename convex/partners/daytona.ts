/**
 * The few calls we need from Daytona, where the cutter (workshop/) runs in a sandbox. Only `fetch`, so that it works in
 * Convex's default runtime. The key never appears in an error.
 */

export interface Workshop {
  id: string;
  state: 'started' | 'stopped' | 'archived' | 'starting' | 'error' | 'gone';
}

export interface Daytona {
  create(o: { snapshot: string; label: string; stopAfterMinutes: number }): Promise<Workshop>;
  get(id: string): Promise<Workshop>;
  start(id: string): Promise<void>;
  remove(id: string): Promise<void>;
  /** Without broken ones: Daytona hides those. */
  list(label: string): Promise<Workshop[]>;
  /** The preview address with its token. Ask again after every start: the token is new then. */
  door(id: string, port: number): Promise<{ url: string; headers: Record<string, string> }>;
}

export class DaytonaError extends Error {
  readonly status: number;
  constructor(what: string, status: number, detail = '') {
    super(`Daytona, ${what}: ${status || 'no answer'}${detail && ` (${detail})`}`);
    this.status = status;
    this.name = 'DaytonaError';
  }
}

const REGION = 'us';
/** Creating waits until the sandbox has a machine; everything else answers at once. */
const PATIENCE = { create: 60_000, other: 20_000 };

/** Daytona's many words for what a sandbox is doing, as the few that matter to somebody waiting for it. */
const STATES: Record<string, Workshop['state']> = {
  started: 'started',
  stopped: 'stopped',
  stopping: 'stopped',
  paused: 'stopped',
  pausing: 'stopped',
  archived: 'archived',
  archiving: 'archived',
  destroyed: 'gone',
  destroying: 'gone',
  error: 'error',
  build_failed: 'error',
};

export function daytona(key: string, base = 'https://app.daytona.io/api'): Daytona {
  const clean = (text: string) => (key ? text.split(key).join('…') : text).replace(/\s+/g, ' ').slice(0, 160);

  async function call(what: string, method: string, path: string, body?: unknown): Promise<unknown> {
    // AbortSignal.timeout is not there in every runtime this has to run in.
    const stop = new AbortController();
    const clock = setTimeout(() => stop.abort(), what === 'create' ? PATIENCE.create : PATIENCE.other);
    try {
      const res = await fetch(base + path, {
        method,
        signal: stop.signal,
        headers: {
          Authorization: `Bearer ${key}`,
          Accept: 'application/json',
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
        },
        ...(body !== undefined && { body: JSON.stringify(body) }),
      });
      const text = await res.text();
      const data = parse(text);
      if (!res.ok) throw new DaytonaError(what, res.status, clean(messageOf(data)));
      return data;
    } catch (e) {
      if (e instanceof DaytonaError) throw e;
      throw new DaytonaError(what, 0, stop.signal.aborted ? 'it took too long' : 'the connection failed');
    } finally {
      clearTimeout(clock);
    }
  }

  const at = (id: string) => `/sandbox/${encodeURIComponent(id)}`;
  const isGone = (e: unknown) => e instanceof DaytonaError && e.status === 404;

  return {
    async create({ snapshot, label, stopAfterMinutes }) {
      return workshopOf('create', await call('create', 'POST', '/sandbox', {
        snapshot,
        labels: { app: label },
        autoStopInterval: stopAfterMinutes,
        public: false,
        target: REGION,
      }));
    },
    async get(id) {
      try {
        return workshopOf('get', await call('get', 'GET', at(id)));
      } catch (e) {
        if (isGone(e)) return { id, state: 'gone' };
        throw e;
      }
    },
    async start(id) {
      await call('start', 'POST', `${at(id)}/start`);
    },
    async remove(id) {
      try {
        await call('remove', 'DELETE', at(id));
      } catch (e) {
        if (!isGone(e)) throw e;
      }
    },
    async list(label) {
      const labels = encodeURIComponent(JSON.stringify({ app: label }));
      const found: Workshop[] = [];
      let cursor = '';
      do {
        const page = (await call('list', 'GET', `/sandbox?labels=${labels}${cursor && `&cursor=${encodeURIComponent(cursor)}`}`)) as {
          items?: unknown[];
          nextCursor?: string | null;
        } | null;
        for (const item of page?.items ?? []) found.push(workshopOf('list', item));
        cursor = page?.nextCursor ?? '';
      } while (cursor && found.length < 200);
      return found;
    },
    async door(id, port) {
      const d = (await call('door', 'GET', `${at(id)}/ports/${port}/preview-url`)) as { url?: unknown; token?: unknown } | null;
      if (typeof d?.url !== 'string' || typeof d.token !== 'string') throw new DaytonaError('door', 200, 'no address in the answer');
      return {
        url: d.url.replace(/\/+$/, ''),
        headers: { 'x-daytona-preview-token': d.token, 'X-Daytona-Skip-Preview-Warning': 'true' },
      };
    },
  };
}

function parse(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function messageOf(data: unknown): string {
  const m = (data as { message?: unknown } | null)?.message;
  return typeof m === 'string' ? m : '';
}

function workshopOf(what: string, data: unknown): Workshop {
  const d = data as { id?: unknown; state?: unknown } | null;
  if (typeof d?.id !== 'string') throw new DaytonaError(what, 200, 'no sandbox in the answer');
  return { id: d.id, state: STATES[String(d.state)] ?? 'starting' };
}
