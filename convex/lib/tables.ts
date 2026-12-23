import breakfast from '../../public/tables/breakfast/table.json';
import type { PhotoView, Thing } from '../../shared/types';

/** Our own tables: cut out long ago, so a question about one of them needs no workshop. */
interface OwnTable {
  id: string;
  name: string;
  width: number;
  height: number;
  things: Thing[];
}
const ALL: OwnTable[] = [breakfast as OwnTable];

export const ownTable = (id: string): OwnTable | null => ALL.find((t) => t.id === id) ?? null;

export function tableView(id: string): PhotoView {
  const t = ownTable(id)!;
  return {
    id: `table:${id}`, status: 'ready', photoUrl: `/tables/${id}/photo.jpg`, emptyUrl: `/tables/${id}/empty.jpg`,
    width: t.width, height: t.height, things: t.things, steps: [],
  };
}
