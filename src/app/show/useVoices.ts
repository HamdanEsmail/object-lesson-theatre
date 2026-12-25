import type { Mood, Voice } from '@shared/types';
import { useCallback, useEffect, useRef, useState } from 'react';
import { desk, rate } from '../desk';
import { calm } from './useTheatre';

export interface SpokenLine {
  key: string;
  who: string;
  mood: Mood;
  text: string;
  /** Missing when no voice was made: then the line keeps quiet for as long as it takes to read it. */
  clip: { url: string; seconds: number; part: Voice | undefined } | undefined;
}

const PAUSE = 0.35, LETTER = 0.06; // seconds
const sleep = (seconds: number) => new Promise((go) => setTimeout(go, (seconds * 1000) / rate));

/** The voices of the play without its stage: one line after the other. With `more` to come they wait at the end of the lines. */
export function useVoices(lines: SpokenLine[], { more }: { more: boolean }) {
  const [on, setOn] = useState(false);
  const [at, setAt] = useState<string | null>(null);
  const now = useRef({ lines, more });
  now.current = { lines, more };
  const turn = useRef(0); // whoever has an older one keeps quiet
  const loaded = useRef(new Map<string, ReturnType<typeof desk.voice>>());

  const load = useCallback((line: SpokenLine | undefined) => {
    if (!line?.clip) return null;
    const { url, seconds, part } = line.clip;
    let voice = loaded.current.get(url);
    if (!voice) loaded.current.set(url, (voice = desk.voice(url, { ...(part && { part }), mood: line.mood, seconds })));
    return voice.catch(() => null);
  }, []);

  const stop = useCallback(() => {
    turn.current++;
    desk.hush();
    setOn(false);
  }, []);

  const hear = useCallback(async (from: string | undefined) => {
    const mine = ++turn.current;
    setOn(true);
    await desk.unlock();
    let i = Math.max(0, now.current.lines.findIndex((l) => l.key === from));
    while (turn.current === mine) {
      const line = now.current.lines[i];
      if (!line) {
        if (!now.current.more) break;
        await sleep(0.3);
        continue;
      }
      const voice = await load(line);
      if (turn.current !== mine) return;
      void load(now.current.lines[++i]);
      setAt(line.key);
      voice?.play(desk.now() + 0.05);
      await sleep((voice?.seconds ?? line.clip?.seconds ?? 1 + line.text.length * LETTER) + PAUSE);
    }
    if (turn.current !== mine) return;
    setOn(false);
    setAt(null);
  }, [load]);

  useEffect(() => () => {
    turn.current++;
    desk.hush();
  }, []);

  /** For the line that is spoken: it stays in the middle of the page. */
  const follow = useCallback((line: HTMLElement | null) => line?.scrollIntoView({ block: 'center', behavior: calm() ? 'auto' : 'smooth' }), []);
  return { on, at, hear, stop, follow };
}
