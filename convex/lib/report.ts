/** The one place where failures leave the backend. Sentry will be connected here. */
export function report(error: unknown, where: string): void {
  console.error(`${where}: ${messageOf(error)}`);
}

/** Short, and without anything that looks like a key. */
export function messageOf(error: unknown): string {
  const text = error instanceof Error ? `${error.name}: ${error.message}` : String(error);
  return text.replace(/\b(sk-|fc-|dtn_|Bearer )[\w-]+/g, '…').replace(/\s+/g, ' ').slice(0, 300);
}
