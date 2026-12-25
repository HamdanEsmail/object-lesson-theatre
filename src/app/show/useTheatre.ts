import { type RefObject, useEffect, useRef, useState } from 'react';
import type { StageEvents, Theatre } from '../../stage/api';
import { desk } from '../desk';
import { report } from '../errors';

export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Builds the theatre into `host`. null while it is on its way, 'none' when this browser cannot draw in 3D. */
export function useTheatre(host: RefObject<HTMLDivElement | null>, events: StageEvents): Theatre | 'none' | null {
  const [theatre, setTheatre] = useState<Theatre | 'none' | null>(null);
  const now = useRef(events);
  now.current = events;
  useEffect(() => {
    let gone = false, made: Theatre | null = null;
    // A new canvas each time: one that has lost its 3D picture never gets it back.
    const canvas = document.createElement('canvas');
    canvas.setAttribute('role', 'img');
    canvas.setAttribute('aria-label', 'The paper theatre. The words of the play appear as captions.');
    host.current!.append(canvas);
    const none = (why: unknown) => {
      if (gone) return;
      // A browser without 3D is nobody's mistake: its visitor gets the play on paper, and nobody has to be woken.
      if (canvas.getContext('webgl2')) report(why);
      setTheatre('none');
    };
    canvas.addEventListener('webglcontextlost', () => none(new Error('the 3D picture was lost')));
    void import('../../stage').then(({ createTheatre }) => {
      if (gone) return;
      made = createTheatre(canvas, desk, {
        caption: (c) => now.current.caption(c), guess: (ask, choices) => now.current.guess(ask, choices),
        scene: (n, piece) => now.current.scene(n, piece), waiting: (on) => now.current.waiting(on),
        end: () => now.current.end(), tap: (thing) => now.current.tap(thing),
      }, { calm: calm() });
      setTheatre(made);
    }).catch(none);
    const watch = new ResizeObserver(() => made?.resize());
    watch.observe(host.current!);
    return () => {
      gone = true;
      watch.disconnect();
      made?.close();
      canvas.remove();
      setTheatre(null);
    };
  }, [host]);
  return theatre;
}

/** Phones switch off after half a minute without a finger. Not during a show. */
export function useAwake(on: boolean): void {
  useEffect(() => {
    if (!on || !navigator.wakeLock) return;
    let lock: WakeLockSentinel | null = null, over = false;
    const hold = () => {
      if (document.visibilityState !== 'visible') return;
      navigator.wakeLock.request('screen').then((l) => (over ? void l.release() : void (lock = l)), () => {});
    };
    hold();
    document.addEventListener('visibilitychange', hold);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', hold);
      void lock?.release();
    };
  }, [on]);
}
