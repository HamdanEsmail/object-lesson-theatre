import { SECOND, within } from './time';

/** Reports that are still on their way to Sentry. */
const letters = new Set<Promise<void>>();

/** The one place where failures leave the backend: always for the log, and for Sentry when SENTRY_DSN names a project. */
export function report(error: unknown, where: string): void {
  console.error(`${where}: ${messageOf(error)}`);
  const to = addressOf(process.env.SENTRY_DSN);
  if (!to) return;
  const letter: Promise<void> = within(3 * SECOND, 'Sentry', (signal) => fetch(to, { method: 'POST', body: envelopeOf(error, where), signal }))
    .then(() => {}, () => {}) // a report that gets lost must not break the show
    .finally(() => letters.delete(letter));
  letters.add(letter);
}

/** Every action that reports waits for this before it ends: Convex drops whatever is still unsent then. */
export const posted = async (): Promise<void> => void (await Promise.all(letters));

/** Short, and without anything that looks like a key. */
export function messageOf(error: unknown): string {
  return tidy(error instanceof Error ? `${error.name}: ${error.message}` : String(error));
}
const tidy = (text: string, most = 300) => text.replace(/\b(sk-|fc-|dtn_|Bearer )[\w-]+/g, '…').replace(/\s+/g, ' ').slice(0, most);

/** develop.sentry.dev/sdk/foundations/transport/envelopes */
function addressOf(dsn = ''): string | null {
  const [, key, host, project] = /^https:\/\/(\w+)@([\w.-]+)\/(\d+)$/.exec(dsn) ?? [];
  return project ? `https://${host}/api/${project}/envelope/?sentry_key=${key}&sentry_version=7` : null;
}

/** The message, the place in the chain and the place in the code. No question, no photo, no visitor. */
function envelopeOf(error: unknown, where: string): string {
  const event_id = crypto.randomUUID().replaceAll('-', ''), type = error instanceof Error ? error.name : 'Error';
  const event = {
    event_id, timestamp: Date.now() / 1000, platform: 'javascript', level: 'error', tags: { where, side: 'convex' }, fingerprint: [where, type],
    exception: { values: [{ type, value: tidy(error instanceof Error ? error.message : String(error)) }] },
    ...(error instanceof Error && error.stack && { extra: { stack: tidy(error.stack, 2000) } }),
  };
  return [{ event_id, sent_at: new Date().toISOString() }, { type: 'event' }, event].map((part) => JSON.stringify(part)).join('\n');
}
