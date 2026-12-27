import type { Board, Mark, PhotoView, ReadyScene, Round, ShowView } from '@shared/types';
import { useMutation, useQuery } from 'convex/react';
import { useCallback, useMemo, useRef, useState } from 'react';
import { media } from '../../media';
import { api, device } from '../backend';
import { report } from '../errors';
import { useOwnEvening } from './own';

/** What the pages of a show need, whether it is being made right now or was recorded long ago. */
export interface ShowData {
  view: ShowView;
  scenes: ReadyScene[];
  board: Board | null;
  /** The film was finished when this phone came. Nothing is made any more. */
  recorded: boolean;
  /** Where other phones vote: at /v/ and this code. null: not here, or not yet. */
  poll: string | null;
  /** On a wall, for a class or a full room: everybody sits down with their phone first, and nothing goes on by itself. */
  together: boolean;
  mark(mark: Mark): void;
  /** `who` numbers the people who share this phone. */
  vote(who: number, name: string, round: Round, choice: number): Promise<boolean>;
  keep(): Promise<void>;
  /** Photo and film, for good and at once. false: not possible. */
  forget(): Promise<boolean>;
}

/** undefined: still asking. null: there is no such show. */
export function useLiveShow(code: string, together: boolean): ShowData | null | undefined {
  const view = useQuery(api.shows.view, { code, device });
  const scenes = useQuery(api.shows.scenes, view ? { code } : 'skip');
  const board = useQuery(api.votes.board, view ? { code } : 'skip');
  const markIt = useMutation(api.shows.mark), put = useMutation(api.votes.put), keepIt = useMutation(api.shows.keep), forgetIt = useMutation(api.cleaning.forgetMine);
  const photo = useSteady(view?.photo);
  const yours = !!view?.yours;
  // Decided once: a guest who came while the film was being made stays with the family that asked.
  const guest = useRef<boolean | null>(null);
  if (view) guest.current ??= !view.yours && view.status === 'done';
  const [seen, setSeen] = useState(false);
  // The family itself plays its finished film for others, or once more: the vote begins anew.
  const [again, setAgain] = useState(false);
  const isOwn = !!guest.current || (view?.status === 'done' && (again || together));
  const programme = useQuery(api.shows.programme, seen && view?.status === 'done' && !view.programme ? { code } : 'skip');

  const mark = useCallback((m: Mark) => {
    if (yours) markIt({ device, code, mark: m }).catch(report);
    if (m === 'finished') setSeen(true);
  }, [yours, code, markIt]);
  const vote = useCallback(
    (who: number, name: string, round: Round, choice: number) =>
      put({ code, voter: who ? `${device}-${who}` : device, name, round, choice }).catch((error) => (report(error), false)),
    [code, put],
  );
  const keep = useCallback(async () => void (await keepIt({ device, code })), [code, keepIt]);
  const forget = useCallback(() => forgetIt({ device, code }), [code, forgetIt]);
  const all = view?.programme ?? programme ?? null;
  const steady = useMemo(() => view && { ...view, photo: photo ?? view.photo }, [view, photo]);
  const own = useOwnEvening(steady ?? null, scenes ?? NONE, all, together && isOwn);
  if (!steady) return steady;
  if (isOwn && own) return { ...own, recorded: !yours, mark: (m) => (own.mark(m), mark(m)), keep, forget };
  // On a guest's phone the evening begins with the film, also when the family has finished theirs.
  return {
    view: { ...steady, programme: yours || seen ? all : null }, scenes: scenes ?? NONE, board: board ?? null, recorded: false, poll: code, together: false, vote, keep, forget,
    mark(m) {
      if (m !== 'guess' || !yours || steady.mark !== 'finished') return mark(m);
      setAgain(true);
      own?.mark(m);
    },
  };
}
const NONE: ReadyScene[] = [];

/** Every answer of the server brings the outlines again. As long as nothing about the photo is new, the old object stays. */
function useSteady(photo: PhotoView | undefined): PhotoView | undefined {
  const key = photo && [photo.id, photo.status, photo.photoUrl, photo.emptyUrl, photo.steps.length, photo.steps.filter((s) => s.endedAt).length, ...photo.things.map((t) => t.id)].join();
  return useMemo(() => photo && { ...photo, photoUrl: photo.photoUrl && media(photo.photoUrl), emptyUrl: photo.emptyUrl && media(photo.emptyUrl) }, [key]);
}
