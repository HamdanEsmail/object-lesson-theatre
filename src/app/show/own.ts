import type { Board, Mark, Programme, ReadyScene, Round, ShowView } from '@shared/types';
import { useMutation, useQuery } from 'convex/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, device } from '../backend';
import { report } from '../errors';
import type { ShowData } from './data';

type Own = Board['votes'][number] & { who: number };

/**
 * A film that is finished, watched by somebody who did not ask for it, or once more: they get the whole evening from
 * the first scene. Their guesses stay on their own phone, so it works without a line. Others vote along in a room.
 */
export function useOwnEvening(view: ShowView | null, scenes: ReadyScene[], programme: Programme | null, together: boolean): ShowData | null {
  const [mark, setMark] = useState<Mark>('before');
  const [votes, setVotes] = useState<Own[]>([]);
  const room = useRoom(view?.code ?? null);
  const { open, tell, played } = room, votable = !!view && view.choices.length > 1 && view.tone !== 'gentle';
  // Where everybody votes the code is on the wall before the film begins. Otherwise it comes with the vote.
  useEffect(() => void (together && votable && open()), [together, votable, open]);
  const go = useCallback((m: Mark) => {
    setMark(m);
    if (m === 'guess' && votable && open()) setVotes([]);
    tell((code, { markIt }) => markIt({ device, code, mark: m }));
    if (m === 'voted') played();
  }, [votable, open, tell, played]);
  const vote = useCallback(async (who: number, name: string, round: Round, choice: number) => {
    const called = name.trim() || 'Somebody';
    setVotes((all) => [...all.filter((v) => v.who !== who || v.round !== round), { who, name: called, round, choice }]);
    tell((code, { put }) => put({ code, voter: who ? `${device}-${who}` : device, name: called, round, choice }));
    return true;
  }, [tell]);
  const mine = useMemo(() => view && { ...view, mark, programme: mark === 'finished' ? programme : null }, [view, mark, programme]);
  if (!mine) return null;
  const right = mark === 'finished' && programme && programme.right >= 0 ? programme.right : null;
  return {
    view: mine, scenes, recorded: true, poll: room.code, together, mark: go, vote,
    board: { question: mine.question, ask: mine.ask, choices: mine.choices, mark, right, votes: [...votes, ...(room.board?.votes ?? [])], thinking: room.board?.thinking ?? 0 },
    async keep() {},
    forget: async () => false,
  };
}

/** The room of one showing. All that is said to it is said in order, and the film waits for none of it. */
function useRoom(film: string | null) {
  const [code, setCode] = useState<string | null>(null);
  const openIt = useMutation(api.rooms.open), markIt = useMutation(api.rooms.mark), put = useMutation(api.votes.put);
  const board = useQuery(api.votes.board, code ? { code, without: device } : 'skip');
  const line = useRef<Promise<string | null>>(Promise.resolve(null));
  const showing = useRef<'none' | 'open' | 'played'>('none');

  /** true: a new room, because there was none or its vote is over. */
  const open = useCallback((): boolean => {
    if (!film || showing.current === 'open') return false;
    showing.current = 'open';
    setCode(null);
    line.current = openIt({ device, film }).catch((error) => (report(error), null));
    void line.current.then(setCode);
    return true;
  }, [film, openIt]);
  const tell = useCallback((say: (code: string, to: { markIt: typeof markIt; put: typeof put }) => Promise<unknown>) => {
    line.current = line.current.then(async (there) => {
      if (there) await say(there, { markIt, put }).catch(report);
      return there;
    });
  }, [markIt, put]);
  const played = useCallback(() => void (showing.current === 'open' && (showing.current = 'played')), []);
  return { code, board, open, tell, played };
}
