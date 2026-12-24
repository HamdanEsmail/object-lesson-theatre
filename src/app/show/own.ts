import type { Board, Mark, Programme, ReadyScene, Round, ShowView } from '@shared/types';
import { useCallback, useMemo, useState } from 'react';
import type { ShowData } from './data';

/**
 * A film that is finished, watched by somebody who did not ask for it: they get the whole evening from the first scene,
 * and their guesses stay on their own phone, because the family that asked has voted long ago.
 */
export function useOwnEvening(view: ShowView | null, scenes: ReadyScene[], programme: Programme | null): ShowData | null {
  const [mark, setMark] = useState<Mark>('before');
  const [votes, setVotes] = useState<(Board['votes'][number] & { who: number })[]>([]);
  const vote = useCallback(async (who: number, name: string, round: Round, choice: number) => {
    setVotes((all) => [...all.filter((v) => v.who !== who || v.round !== round), { who, name: name.trim() || 'Somebody', round, choice }]);
    return true;
  }, []);
  const mine = useMemo(() => view && { ...view, mark, programme: mark === 'finished' ? programme : null }, [view, mark, programme]);
  if (!mine) return null;
  const right = mark === 'finished' && programme && programme.right >= 0 ? programme.right : null;
  return {
    view: mine, scenes, recorded: true, mark: setMark, vote,
    board: { question: mine.question, ask: mine.ask, choices: mine.choices, mark, right, votes },
    async keep() {},
    forget: async () => false,
  };
}
