import type { PhotoView, Thing } from '@shared/types';
import type { TablePhoto } from '../stage/api';

/** The visitors' own sharp photos of this visit, by the id of the upload. After a reload the uploaded one has to do. */
const originals = new Map<string, HTMLCanvasElement>();
export const remember = (photo: string, full: HTMLCanvasElement): void => void originals.set(photo, full);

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

/** Between the pages: the photo that was just taken on the front page. */
export const luggage: { file: File | null; ours: boolean; question: string } = { file: null, ours: false, question: '' };
