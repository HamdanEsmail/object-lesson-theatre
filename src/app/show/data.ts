import type { Board, Mark, PhotoView, ReadyScene, Round, ShowView } from '@shared/types';
import { useMutation, useQuery } from 'convex/react';
import { useCallback, useMemo } from 'react';
import { api, device } from '../backend';
import { report } from '../errors';

/** What the pages of a show need, whether it is being made right now or was recorded long ago. */
export interface ShowData {
  view: ShowView;
  scenes: ReadyScene[];
  board: Board | null;
  recorded: boolean;
  mark(mark: Mark): void;
  /** `who` numbers the people who share this phone. */
  vote(who: number, name: string, round: Round, choice: number): Promise<boolean>;
  keep(): Promise<void>;
}

/** undefined: still asking. null: there is no such show. */
export function useLiveShow(code: string): ShowData | null | undefined {
  const view = useQuery(api.shows.view, { code, device });
  const scenes = useQuery(api.shows.scenes, view ? { code } : 'skip');
  const board = useQuery(api.votes.board, view ? { code } : 'skip');
  const markIt = useMutation(api.shows.mark), put = useMutation(api.votes.put), keepIt = useMutation(api.shows.keep);
  const photo = useSteady(view?.photo);
  const yours = !!view?.yours;

  const mark = useCallback((m: Mark) => void (yours && markIt({ device, code, mark: m }).catch(report)), [yours, code, markIt]);
  const vote = useCallback(
    (who: number, name: string, round: Round, choice: number) =>
      put({ code, voter: who ? `${device}-${who}` : device, name, round, choice }).catch((error) => (report(error), false)),
    [code, put],
  );
  const keep = useCallback(async () => void (await keepIt({ device, code })), [code, keepIt]);
  if (!view) return view;
  return { view: { ...view, photo: photo ?? view.photo }, scenes: scenes ?? NONE, board: board ?? null, recorded: false, mark, vote, keep };
}
const NONE: ReadyScene[] = [];

/** Every answer of the server brings the outlines again. As long as nothing about the photo is new, the old object stays. */
function useSteady(photo: PhotoView | undefined): PhotoView | undefined {
  const key = photo && [photo.id, photo.status, photo.photoUrl, photo.emptyUrl, photo.steps.length, photo.steps.filter((s) => s.endedAt).length, ...photo.things.map((t) => t.id)].join();
  return useMemo(() => photo, [key]);
}
