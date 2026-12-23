import type { Header, ReadyScene, Thing } from '@shared/types';
import { bathScript, bathSheet } from '../../../shared/examples/bath';
import { onionScript, onionSheet } from '../../../shared/examples/onion';
import { isMove, readScript } from '../../../shared/script';
import type { TablePhoto } from '../api';

/** Gives the parts of a play to other things: `t3,t1,t6` in the order of the cast. Without a wish whoever comes first. */
function recast(header: Header, things: readonly Thing[], wish?: string): Header {
  const ids = things.map((t) => t.id), queue = wish ? wish.split(',') : ids;
  let i = 0;
  const cast = header.cast.map((r) => (r.body.startsWith('paper:') ? r : { ...r, body: queue[i++] ?? r.body }));
  // a table with too few things: the rest of the play goes without them
  return { ...header, cast: cast.filter((r) => r.body.startsWith('paper:') || ids.includes(r.body)) };
}

/** The two plays written by hand, as they would arrive from the server, without voices. */
export function modelPlay(name: string, table?: TablePhoto, cast?: string) {
  const [text, sheet] = name === 'onion' ? [onionScript, onionSheet] as const : [bathScript, bathSheet] as const;
  const { header: written, scenes } = readScript(text).script;
  const header = table && (cast || table.things.length < 8 || !table.things.some((t) => t.name === 'teapot')) ? recast(written, table.things, cast) : written;
  const facts = new Map(sheet.facts.map((f) => [f.id, f]));
  const ready = scenes.map((scene): ReadyScene => ({
    ...scene, clips: [], drawn: [],
    pins: scene.beats.flatMap((b) => {
      const f = isMove(b) && b.verb === 'pin' ? facts.get(b.args[0] ?? '') : undefined;
      return f ? [{ fact: f.id, quote: f.quote, site: sheet.sources[f.source]!.site }] : [];
    }),
  }));
  return { kind: name === 'onion' ? 'soap' as const : 'detective' as const, header, scenes: ready };
}

/** What a sheet can wish from its play: another table or cast, another place, hour or weather. */
export type PlayOptions = Record<string, string | undefined>;

/** One of the two model plays, or `real`: a show that was made by the app and lies as play.json beside the photo of its table. */
export async function findPlay(name: string, table: TablePhoto, o: PlayOptions): Promise<ReturnType<typeof modelPlay>> {
  const play = name === 'real' ? await (await fetch(`/tables/${o.table}/play.json`)).json() : modelPlay(name, table, o.cast);
  for (const what of ['place', 'time', 'weather']) if (o[what]) play.header.set[what] = o[what];
  return play;
}
