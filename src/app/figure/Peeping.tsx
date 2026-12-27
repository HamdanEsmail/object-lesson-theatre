import type { Mood, Wear } from '@shared/types';
import { useEffect, useState } from 'react';
import { media } from '../../media';
import { type OwnTable, ownTable } from '../table';
import { Figure } from './Figure';

const WHO: { id: string; mood: Mood; wears: Wear[] }[] = [
  { id: 't2', mood: 'puzzled', wears: [] },
  { id: 't1', mood: 'happy', wears: ['fedora'] },
  { id: 't8', mood: 'sly', wears: [] },
];

/** Three of our own things look over the lower edge of a quiet page. */
export function Peeping({ mood }: { mood?: Mood }) {
  const [table, setTable] = useState<OwnTable | null>(null);
  useEffect(() => void ownTable().then(setTable, () => {}), []);
  if (!table) return <div className="peeping" />;
  return (
    <div className="peeping" aria-hidden="true">
      {WHO.map(({ id, mood: own, wears }, i) => (
        <Figure key={id} thing={table.things.find((t) => t.id === id)!} photo={{ url: media(`/tables/${table.id}/photo.jpg`), width: table.width, height: table.height }} mood={mood ?? own} wears={wears} late={i * 1.3} />
      ))}
    </div>
  );
}
