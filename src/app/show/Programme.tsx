import type { Board, Programme as Facts } from '@shared/types';
import { useState } from 'react';
import { memo } from '../backend';
import { report } from '../errors';
import { Figure } from '../figure/Figure';
import { go, linkTo } from '../route';
import { pack } from '../table';
import type { ShowData } from './data';
import { Explain } from './Explain';
import { type Poster } from './poster';
import { sharePoster } from './share';

/** What stays when the curtain has fallen: the true answer, where it comes from, and who knew it. */
export function Programme({ data, poster, again }: { data: ShowData; poster: Poster | null; again(): void }) {
  const { view, board, vote } = data;
  const { programme: p, header, photo } = view;
  if (!p) return (
    <div className="wrap no-show">
      <h1>Printing the programme</h1>
      <button className="btn" onClick={again}>Play it again</button>
    </div>
  );
  const cast = header?.cast.flatMap((r) => photo.things.filter((t) => t.id === r.body).map((thing) => ({ role: r, thing }))) ?? [];
  const next = (kind: 'same' | 'new') => {
    // The same table can play again at once: it is cut out already.
    const ours = photo.id.startsWith('table:');
    pack({ ours, photo: !ours && view.yours ? photo : null, question: kind === 'same' ? view.question : '' });
    if (kind === 'same') memo.set('kind', view.kind === 'soap' ? 'detective' : 'soap');
    go('/new');
  };
  return (
    <div className="programme">
      <article className="paper sheet">
        <div className={`sheet-poster ${poster ? (poster.titled ? 'titled' : '') : 'drawn'}`}>
          {poster ? <img src={poster.url} alt="A picture from the film" /> : photo.photoUrl && cast.slice(0, 3).map(({ role, thing }, i) => (
            <Figure key={role.id} thing={thing} photo={{ url: photo.photoUrl!, width: photo.width, height: photo.height }} wears={role.wears} mood={(['proud', 'happy', 'sly'] as const)[i]!} late={i} />
          ))}
          {header && <h1 className={poster?.titled ? 'unseen' : ''}>{header.title}</h1>}
        </div>
        <div className="sheet-text">
          {cast.length > 0 && <p className="sheet-cast">Played by {listOf(cast.map(({ thing }) => `${view.yours ? 'your' : 'the'} ${thing.name}`))}</p>}
          <h2 className="cray">{view.question}</h2>
          <p className="sheet-answer">{p.answer}</p>
          {view.hint && <p className="sheet-hint">{view.hint}</p>}
          {p.right >= 0 && <Verdicts choices={view.choices} programme={p} />}
          <Sources programme={p} />
          {/* It may be a dispute among experts or a simplification of ours; the label has to be true for both. */}
          {p.doubt && <p className="sheet-doubt"><b>To be honest:</b> {p.doubt}</p>}
          {p.right >= 0 && board && <Score board={board} programme={p} />}
        </div>
      </article>
      <div className="aside">
        {p.steps.length > 1 && <Explain steps={p.steps} known={(yes) => p.right >= 0 && yes && void vote(0, memo.get('name') ?? '', 'after', p.right)} />}
        {p.tryIt && <section className="try-it paper"><h2>Try it at the table</h2><p>{p.tryIt}</p></section>}
        <section className="doors">
          <button className="btn" onClick={() => next('new')}>{view.yours ? 'Ask the next one' : 'Ask your own table'}</button>
          <div>
            <Keep data={data} />
            <button className="btn plain" onClick={() => void sharePoster(poster, header?.title ?? 'Object Lesson', view.question).catch(report)}>Share the poster</button>
          </div>
          <div className="doors-links">
            <button className="lk" onClick={again}>Play it again</button>
            <button className="lk" onClick={() => next('same')}>Same question as a {view.kind === 'soap' ? 'detective case' : 'soap opera'}</button>
            <a className="lk" {...linkTo('/shows')}>Other shows</a>
            <Forget data={data} />
          </div>
          {view.cost && <p className="made-in">Made in {view.cost.seconds} seconds for {view.cost.cents} cents.</p>}
        </section>
      </div>
    </div>
  );
}

function Sources({ programme: { facts, sources } }: { programme: Facts }) {
  const [all, setAll] = useState(false);
  const solid = facts.filter((f) => sources[f.source]);
  // One quote is enough to read; the rest is one tap away.
  const order = [...solid].sort((a, b) => WEIGHT.indexOf(a.kind) - WEIGHT.indexOf(b.kind));
  return (
    <div className="quotes">
      {(all ? order : order.slice(0, 1)).map((f) => {
        const s = sources[f.source]!;
        return (
          <figure key={f.id}>
            <blockquote>“{f.quote}”</blockquote>
            <figcaption><a href={/^https?:/.test(s.url) ? s.url : undefined} target="_blank" rel="noreferrer noopener">{s.site}</a></figcaption>
          </figure>
        );
      })}
      {order.length > 1 && <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Fewer quotes' : `${order.length - 1} more quotes, word for word`}</button>}
    </div>
  );
}
const WEIGHT = ['evidence', 'cause', 'step', 'number', 'myth', 'doubt'];

/** The three answers of the vote: whoever was wrong wants to know why. */
function Verdicts({ choices, programme: { right, why } }: { choices: ShowData['view']['choices']; programme: Facts }) {
  const order = choices.map((_, i) => i).sort((a, b) => Number(b === right) - Number(a === right));
  return (
    <ul className="verdicts">
      {order.map((i) => (
        <li key={i} className={i === right ? 'right' : ''}><b>{choices[i]!.text}{i === right ? '. Yes!' : '? No.'}</b> {why[i]}</li>
      ))}
    </ul>
  );
}

function Score({ board, programme }: { board: Board; programme: Facts }) {
  const count = (round: Board['votes'][number]['round']) => {
    const all = board.votes.filter((v) => v.round === round);
    return { right: all.filter((v) => v.choice === programme.right).length, all: all.length, names: all.filter((v) => v.choice === programme.right).map((v) => v.name) };
  };
  const before = count('before'), during = count('during'), after = count('after');
  if (!before.all && !during.all) return null;
  return (
    <div className="score">
      {before.all > 0 && <p><b>{before.right} of {before.all}</b>knew it before</p>}
      {during.all > 0 && <p className="sun"><b>{during.right} of {during.all}</b>{during.right ? `guessed it: ${listOf([...new Set(during.names)].slice(0, 4))}` : 'guessed it'}</p>}
      {after.right > 0 && <p className="sun"><b>{after.right}</b>can explain it now</p>}
    </div>
  );
}

function Keep({ data }: { data: ShowData }) {
  const [state, setState] = useState<'no' | 'yes' | 'failed'>('no');
  if (data.recorded || !data.view.yours) return null;
  const kept = data.view.keep || state === 'yes';
  return (
    <button className="btn plain" aria-disabled={kept} title="Photos and shows are deleted after 24 hours unless you keep them."
      onClick={() => !kept && data.keep().then(() => setState('yes'), (e: unknown) => (report(e), setState('failed')))}>
      {kept ? 'Kept for you' : state === 'failed' ? 'Try again' : 'Keep the film'}
    </button>
  );
}

const inSight = (box: HTMLElement | null): void => box?.scrollIntoView({ block: 'nearest' });

/** Asks once more, because nobody can bring a film back. */
function Forget({ data }: { data: ShowData }) {
  const [state, setState] = useState<'no' | 'sure' | 'going' | 'failed'>('no');
  if (data.recorded || !data.view.yours) return null;
  if (state === 'no') return <button className="lk" onClick={() => setState('sure')}>Delete photo and film</button>;
  const gone = () => {
    setState('going');
    data.forget().then((ok) => (ok ? go('/', { replace: true }) : setState('failed')), (e: unknown) => (report(e), setState('failed')));
  };
  return (
    <div className="forget" role="group" aria-label="Delete photo and film" ref={inSight}>
      <p>{state === 'failed' ? 'That did not work. Try it again?' : 'Delete the photo and every film from it? Nobody can bring them back.'}</p>
      <button className="btn plain small" disabled={state === 'going'} onClick={gone}>Delete</button>
      <button className="btn plain small" disabled={state === 'going'} onClick={() => setState('no')}>Leave it</button>
    </div>
  );
}

const listOf = (all: string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
