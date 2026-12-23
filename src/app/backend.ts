import { ConvexReactClient } from 'convex/react';

export { api } from '../../convex/_generated/api';

/** The address comes from `npm run local` or from the deployment. */
const address = (import.meta.env.VITE_CONVEX_URL as string | undefined) ?? location.origin;
export const backend = new ConvexReactClient(address, { unsavedChangesWarning: false });

/** Reads and writes that may be forbidden, as in a private window. */
export const memo = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(`object-lesson:${key}`);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(`object-lesson:${key}`, value);
    } catch {
      // then it is forgotten when the page is closed
    }
  },
};

const made = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => (b % 36).toString(36)).join('');

/** There are no accounts: a browser is known by a random word. */
export const device: string = (() => {
  const known = memo.get('device');
  if (known) return known;
  const fresh = `d-${made()}`;
  memo.set('device', fresh);
  return fresh;
})();
