import type { PhotoProblem, PhotoView, Thing } from '@shared/types';
import { CAN_ACT } from '@shared/types';
import { useMutation, useQuery } from 'convex/react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { media } from '../../media';
import { api, device } from '../backend';
import { report, sentenceOf } from '../errors';
import { PhotoError, preparePhoto } from '../photo';
import { type Luggage, type OwnTable, ownTable, remember } from '../table';

/** The table of the visitor, from the first tap until every thing on it is cut out. */
export interface Table {
  /** An address for an <img>: at once, long before anything is uploaded. */
  picture: string;
  width: number;
  height: number;
  things: Thing[];
  /** What `shows.ask` wants to know. */
  ask: { photoId: string } | { table: string } | null;
  state: 'sending' | 'cutting' | 'ready' | 'failed';
  problem: string | null;
}

const WHY: Record<PhotoProblem, string> = {
  'too-few-things': 'I found fewer than two things that can act. Put three or four things close together and take a new photo.',
  'only-people': 'People never have to act here. Take a photo of the things on the table.',
  'not-a-photo': 'I cannot find a table in this picture. Please take a new photo.',
  closed: 'Our scissors are busy. You can take our table, it is laid already.',
  error: 'The scissors slipped. Take the photo again, or take our table.',
};

export function useTable() {
  const [mine, setMine] = useState<{ picture: string; width: number; height: number; photoId: string | null; problem: string | null } | null>(null);
  const [ours, setOurs] = useState<OwnTable | null>(null);
  const uploadUrl = useMutation(api.photos.uploadUrl), start = useMutation(api.photos.start), drop = useMutation(api.photos.drop), forget = useMutation(api.cleaning.forgetPhoto);
  const view: PhotoView | null | undefined = useQuery(api.photos.view, mine?.photoId ? { photoId: mine.photoId } : 'skip');
  const turn = useRef(0); // a second photo overtakes the first

  const take = useCallback(async (file: Blob) => {
    const now = ++turn.current;
    const picture = URL.createObjectURL(file);
    setOurs(null);
    setMine({ picture, width: 4, height: 3, photoId: null, problem: null });
    try {
      const { jpeg, full, width, height } = await preparePhoto(file);
      if (now !== turn.current) return;
      setMine({ picture, width, height, photoId: null, problem: null });
      const to = await uploadUrl({ device });
      const sent = await fetch(to, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: jpeg });
      if (!sent.ok) throw new Error(`upload ${sent.status}`);
      const { storageId } = await sent.json();
      const photoId = await start({ device, file: storageId, width, height });
      remember(photoId, full);
      if (now === turn.current) setMine({ picture, width, height, photoId, problem: null });
    } catch (error) {
      if (!(error instanceof PhotoError)) report(error);
      if (now !== turn.current) return;
      const say = error instanceof PhotoError ? error.message : sentenceOf(error, 'The photo did not get through. Look at your connection and try again.');
      setMine({ picture, width: 4, height: 3, photoId: null, problem: say });
    }
  }, [uploadUrl, start]);

  const reuse = useCallback((photo: NonNullable<Luggage['photo']>) => {
    turn.current++;
    setOurs(null);
    setMine({ picture: photo.photoUrl ?? '', width: photo.width, height: photo.height, photoId: photo.id, problem: null });
  }, []);
  const useOurs = useCallback(() => {
    turn.current++;
    setMine(null);
    ownTable().then(setOurs, report);
  }, []);
  const photoId = mine?.photoId;
  const clear = useCallback(() => {
    turn.current++;
    setMine(null);
    setOurs(null);
    // Nobody asked anything about it, so there is no reason to keep it for a day.
    if (photoId) void forget({ device, photoId }).catch(report);
  }, [photoId, forget]);
  useEffect(() => {
    const url = mine?.picture;
    return () => void (url?.startsWith('blob:') && setTimeout(URL.revokeObjectURL, 60_000, url));
  }, [mine?.picture]);

  const table: Table | null = ours
    ? { picture: media(`/tables/${ours.id}/photo.jpg`), width: ours.width, height: ours.height, things: ours.things, ask: { table: ours.id }, state: 'ready', problem: null }
    : mine && {
        picture: mine.picture, width: mine.width, height: mine.height,
        things: (view?.things ?? []).filter((t) => t.quality >= CAN_ACT),
        ask: mine.photoId && view?.status !== 'failed' ? { photoId: mine.photoId } : null,
        state: mine.problem || view?.status === 'failed' ? 'failed' : !mine.photoId ? 'sending' : view?.status === 'ready' ? 'ready' : 'cutting',
        problem: mine.problem ?? (view?.status === 'failed' ? WHY[view.problem ?? 'error'] : null),
      };
  const leaveOut = (thing: string) => mine?.photoId && void drop({ device, photoId: mine.photoId as never, thing }).catch(report);
  return { table, take, reuse, useOurs, clear, leaveOut: mine ? leaveOut : null };
}
