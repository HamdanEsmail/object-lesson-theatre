import type { PhotoView, Thing } from '@shared/types';
import type { TablePhoto } from '../stage/api';

/** The visitors' own sharp photos of this visit, by the id of the upload. After a reload the uploaded one has to do. */
const originals = new Map<string, HTMLCanvasElement>();
export function remember(photo: string, full: HTMLCanvasElement): void {
  originals.set(photo, full);
  // Each one takes some twenty megabytes: the last two are enough.
  for (const old of [...originals.keys()].slice(0, -2)) originals.delete(old);
}

const pictures = new Map<string, Promise<HTMLImageElement>>();
function load(url: string): Promise<HTMLImageElement> {
  const known = pictures.get(url);
  if (known) return known;
  const picture = new Image();
  picture.crossOrigin = 'anonymous'; // or the stage may not read its pixels
  picture.src = url;
  const ready = picture.decode().then(() => picture);
  ready.catch(() => pictures.delete(url));
  pictures.set(url, ready);
  return ready;
}

/** Everything the theatre has to know about the table. Without the emptied photo the stage paints over the holes itself. */
export async function tableOf(view: PhotoView): Promise<TablePhoto> {
  const [photo, empty] = await Promise.all([
    originals.get(view.id) ?? load(view.photoUrl!),
    view.emptyUrl ? load(view.emptyUrl).catch(() => null) : null,
  ]);
  return { photo, empty, things: view.things };
}

export interface OwnTable {
  id: string;
  name: string;
  width: number;
  height: number;
  things: Thing[];
}
let breakfast: Promise<OwnTable> | null = null;
export const ownTable = (): Promise<OwnTable> =>
  (breakfast ??= fetch('/tables/breakfast/table.json').then((r) => r.json() as Promise<OwnTable>));

/** Between the pages: the photo that was just taken on the front page, or the table of the last show. */
export interface Luggage {
  file: File | null;
  /** A photo that is cut out already. */
  photo: Pick<PhotoView, 'id' | 'photoUrl' | 'width' | 'height'> | null;
  ours: boolean;
  question: string;
}
const NOTHING: Luggage = { file: null, photo: null, ours: false, question: '' };
let luggage: Luggage = NOTHING;
export const pack = (what: Partial<Luggage>): void => void (luggage = { ...NOTHING, ...what });
/** Empties it, but looking twice at the question is allowed. */
export function unpack(): Luggage {
  const had = luggage;
  luggage = { ...NOTHING, question: had.question };
  return had;
}
export const packedQuestion = (): string => luggage.question;
