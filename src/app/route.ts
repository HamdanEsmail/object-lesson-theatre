import { type MouseEvent, useSyncExternalStore } from 'react';

/** Six pages need no library: the address is the state. */
const changed = 'object-lesson:went';

function follow(tell: () => void) {
  addEventListener('popstate', tell);
  addEventListener(changed, tell);
  return () => {
    removeEventListener('popstate', tell);
    removeEventListener(changed, tell);
  };
}

export const usePath = (): string => useSyncExternalStore(follow, () => location.pathname);

export function go(to: string, how: { replace?: boolean } = {}): void {
  // Switches for the development stay with us from page to page.
  const search = here ? location.search : '';
  history[how.replace ? 'replaceState' : 'pushState'](null, '', to + search);
  dispatchEvent(new Event(changed));
  scrollTo(0, 0);
}

/** On the machine of a builder. Only there the film can be told to hurry. */
export const here = ['localhost', '127.0.0.1'].includes(location.hostname);
export const devSwitch = (name: string): string | null => (here ? new URLSearchParams(location.search).get(name) : null);
if (devSwitch('photo') !== null) void import('./photo').then(({ preparePhoto }) => (window.preparePhoto = preparePhoto));

/** For links: a normal click stays in the app, a click with a key does what the browser does. */
export const linkTo = (to: string) => ({
  href: to,
  onClick(e: MouseEvent) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    go(to);
  },
});
