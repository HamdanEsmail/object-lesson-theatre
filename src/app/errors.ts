import { ConvexError } from 'convex/values';

/** Errors meant for visitors arrive as one finished sentence. Everything else gets ours. */
export function sentenceOf(error: unknown, otherwise = 'That did not work. Please try again.'): string {
  return error instanceof ConvexError && typeof error.data === 'string' ? error.data : otherwise;
}

let send: ((error: unknown) => void) | null = null;

/** Tells the builders what broke. Without an address in the build it only writes to the console. */
export function report(error: unknown): void {
  console.error(error);
  send?.(error);
}

/** Sentry comes after the page is there: nobody waits for it. No names, questions, photos or addresses of visitors are kept. */
export function watchForErrors(): void {
  const dsn = import.meta.env.VITE_SENTRY_DSN as string | undefined;
  if (!dsn) return;
  void import('@sentry/react').then((sentry) => {
    sentry.init({ dsn, dataCollection: { userInfo: false }, defaultIntegrations: false, initialScope: { tags: { side: 'page' } }, integrations: [sentry.globalHandlersIntegration(), sentry.dedupeIntegration()] });
    send = (error) => sentry.captureException(error);
  });
}
