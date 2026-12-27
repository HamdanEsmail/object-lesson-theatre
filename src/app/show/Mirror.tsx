import type { FilmKind, Mood, ShowView, Thing, Wear } from '@shared/types';
import { useEffect, useMemo, useState } from 'react';
import { media } from '../../media';
import { Figure } from '../figure/Figure';
import { type OwnTable, ownTable } from '../table';

/** The wardrobe before the writer has said who plays what. */
const TRY: Record<FilmKind, { wears: Wear[]; mood: Mood; say: string }[]> = {
  detective: [
    { wears: ['fedora'], mood: 'sly', say: 'Mysterious. I like it.' },
    { wears: ['cap', 'badge'], mood: 'stern', say: 'You are under arrest!' },
    { wears: ['tophat', 'monocle', 'moustache'], mood: 'smug', say: 'Too rich for this table?' },
    { wears: ['eyepatch', 'scarf'], mood: 'grumpy', say: 'I cannot see a thing.' },
    { wears: ['fedora', 'trench', 'moustache'], mood: 'proud', say: 'That is the one!' },
    { wears: ['veil', 'pearls'], mood: 'crying', say: 'I did not do it!' },
  ],
  soap: [
    { wears: ['pearls', 'flower'], mood: 'loving', say: 'Is it too much?' },
    { wears: ['curlers'], mood: 'shocked', say: 'Do not look! Not ready!' },
    { wears: ['crown', 'chain'], mood: 'proud', say: 'Finally, my real hat.' },
    { wears: ['tophat', 'cape', 'moustache'], mood: 'sly', say: 'I will be the bad one.' },
    { wears: ['veil', 'pearls'], mood: 'crying', say: 'He never loved me!' },
    { wears: ['glasses', 'bow'], mood: 'puzzled', say: 'Now I look clever.' },
  ],
};

export function Mirror({ view }: { view: ShowView }) {
  const { photo, header, kind, tone } = view;
  const parts = useMemo(
    () => header?.cast.flatMap((role) => {
      const thing = photo.things.find((t) => t.id === role.body);
      return thing ? [{ role, thing }] : [];
    }) ?? [],
    [header, photo.things],
  );
  const [n, setN] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setN((k) => k + 1), 3800);
    return () => clearInterval(timer);
  }, [parts.length, n]);
  // Until the scissors are done, somebody from our own table keeps the mirror warm.
  const [ours, setOurs] = useState<OwnTable | null>(null);
  const waiting = !photo.things.length || !photo.photoUrl;
  useEffect(() => void (waiting && ownTable().then(setOurs, () => {})), [waiting]);
  if (tone === 'gentle' && !parts.length) return null;
  const from = waiting ? ours && { url: media(`/tables/${ours.id}/photo.jpg`), width: ours.width, height: ours.height, things: ours.things } : { url: photo.photoUrl!, width: photo.width, height: photo.height, things: photo.things };
  if (!from) return null;

  const cast = parts[n % Math.max(1, parts.length)];
  const good = from.things.filter((t) => t.box.w * t.box.h > 0.012);
  const trial = TRY[kind][n % TRY[kind].length]!;
  const thing: Thing = cast?.thing ?? (good.length ? good : from.things)[Math.floor(n / 2) % (good.length || from.things.length)]!;
  const wears = cast ? cast.role.wears : trial.wears, say = cast ? cast.role.intro : trial.say;
  const paper = header?.cast.filter((r) => r.body.startsWith('paper:')) ?? [];
  return (
    <section className="mirror-side">
      <h2>{cast ? 'Tonight on this table' : waiting ? 'Yours are still asleep. Ours try on hats.' : 'Trying on hats'}</h2>
      <button className="mirror" onClick={() => setN(n + 1)} aria-label={cast ? 'Show the next actor' : 'Try the next costume'}>
        <span className="mirror-glass" aria-hidden="true" />
        <Bulbs />
        <Figure key={`${thing.id}${n}`} thing={thing} photo={from} wears={wears} mood={cast ? 'proud' : trial.mood} late={n % 3} />
        <span className="mirror-say">{say}</span>
      </button>
      {cast ? <p className="mirror-name"><b>{cast.role.name}</b> {view.yours ? 'your' : 'the'} {cast.thing.name} as {cast.role.part}</p> : <p className="mirror-name">Tap the mirror for another hat.</p>}
      {cast && paper.length > 0 && <p className="mirror-paper">Also on stage, cut from paper: {paper.map((r) => r.name).join(', ')}</p>}
    </section>
  );
}

/** Light bulbs around the frame, one after the other a little brighter. */
function Bulbs() {
  const spots: [number, number][] = [
    ...[0, 1, 2, 3, 4].map((i): [number, number] => [10 + i * 20, 0]), ...[1, 2, 3].map((i): [number, number] => [100, i * 25 - 0]),
    ...[4, 3, 2, 1, 0].map((i): [number, number] => [10 + i * 20, 100]), ...[3, 2, 1].map((i): [number, number] => [0, i * 25]),
  ];
  return <span className="bulbs" aria-hidden="true">{spots.map(([x, y], i) => <i key={i} style={{ left: `${x}%`, top: `${y}%`, animationDelay: `${i * 0.12}s` }} />)}</span>;
}
