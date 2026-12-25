import type { Board, Programme as Facts } from '@shared/types';
import { useState } from 'react';
import type { Theatre } from '../../stage/api';
import { memo } from '../backend';
import { report } from '../errors';
import { Figure } from '../figure/Figure';
import { go, linkTo } from '../route';
import { SendFilm, canSend } from '../short/SendFilm';
import { pack } from '../table';
import type { ShowData } from './data';
import { Explain } from './Explain';
import { Forget } from './Forget';
import { type Poster } from './poster';
import { sharePoster } from './share';

/** What stays when the curtain has fallen: the true answer, where it comes from, and who knew it. */
export function Programme({ data, poster, stage, again }: { data: ShowData; poster: Poster | null; stage: { theatre: Theatre; canvas: HTMLCanvasElement } | null | 'none'; again(): void }) {
  const [sending, setSending] = useState(false);
  const { view, board, vote } = data;
  const { programme: p, header, photo } = view, gentle = view.tone === 'gentle';
  if (!p) return (
    <div className="wrap no-show">
      <h1>Printing the programme</h1>
      <button className="btn" onClick={again}>Play it again</button>
    </div>
  );
  // The answers in the words of the ballot, which can be a little shorter than those of the answer sheet.
  const ballot = data.scenes.find((s) => s.piece === 'guess')?.choices, choices: Answers = ballot?.[p.right]?.right && ballot.length === view.choices.length ? ballot : view.choices;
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
          {p.right >= 0 && <Verdicts choices={choices} programme={p} />}
          <div className="on-paper">
            {p.steps.length > 1 && <><h3>Now you explain it</h3>{p.ordered !== false ? <ol>{p.steps.map((s) => <li key={s}>{s}</li>)}</ol> : <ul>{p.steps.map((s) => <li key={s}>{s}</li>)}</ul>}</>}
            {p.tryIt && <><h3>Try it at the table</h3><p>{p.tryIt}</p></>}
          </div>
          <Sources programme={p} />
          {/* It may be a dispute among experts or a simplification of ours; the label has to be true for both. */}
          {p.doubt && <p className="sheet-doubt"><b>To be honest:</b> {p.doubt}</p>}
          {p.right >= 0 && board && <Score board={board} choices={choices} programme={p} />}
          <p className="on-paper from">{header?.title}. A film by Object Lesson, {location.host}/s/{view.code}</p>
        </div>
      </article>
      <div className="aside">
        {p.steps.length > 1 && <Explain steps={p.steps} ordered={p.ordered !== false && !gentle} known={(yes) => p.right >= 0 && yes && void vote(0, memo.get('name') ?? '', 'after', p.right)} />}
        {p.tryIt && <section className="try-it paper"><h2>Try it at the table</h2><p>{p.tryIt}</p></section>}
        <section className="doors">
          <button className="btn" onClick={() => next('new')}>{view.yours ? 'Ask the next one' : 'Ask your own table'}</button>
          {stage !== 'none' && canSend(data) && <button className="btn plain" onClick={() => setSending(true)}>Send the answer as a short film</button>}
          <div>
            <Keep data={data} />
            <button className="btn plain" onClick={() => void sharePoster(poster, header?.title ?? 'Object Lesson', view.question, data.recorded || view.keep ? `/s/${view.code}` : '').catch(report)}>Share the poster</button>
          </div>
          <div className="doors-links">
            <button className="lk" onClick={again}>Play it again</button>
            {!gentle && <button className="lk" onClick={() => next('same')}>Same question as a {view.kind === 'soap' ? 'detective case' : 'soap opera'}</button>}
            {p.right >= 0 && !data.together && <a className="lk" {...linkTo(`/t/${view.code}`)}>Play it for a class</a>}
            <button className="lk" onClick={() => print()}>Print it</button>
            <a className="lk" {...linkTo('/shows')}>Other shows</a>
            <Forget data={data} />
          </div>
          {view.cost && <p className="made-in">Made in {view.cost.seconds} seconds for {view.cost.cents} cents.</p>}
        </section>
      </div>
      {sending && stage !== 'none' && <SendFilm data={data} stage={stage} done={() => setSending(false)} />}
    </div>
  );
}

function Sources({ programme: { facts, sources } }: { programme: Facts }) {
  const [all, setAll] = useState(false);
  const solid = facts.filter((f) => sources[f.source]);
  // What we say, and below it what stands on the page. One is enough to read; the rest is one tap away.
  const order = [...solid].sort((a, b) => WEIGHT.indexOf(a.kind) - WEIGHT.indexOf(b.kind));
  return (
    <div className="quotes">
      {order.map((f, i) => {
        const s = sources[f.source]!;
        return (
          <figure key={f.id} className={all || !i ? '' : 'rest'}>
            <p>{f.say}</p>
            <blockquote>“{f.quote}”</blockquote>
            <figcaption><a href={/^https?:/.test(s.url) ? s.url : undefined} target="_blank" rel="noreferrer noopener">{s.site}</a><span className="on-paper"> {s.url}</span></figcaption>
          </figure>
        );
      })}
      {order.length > 1 && <button className="more" aria-expanded={all} onClick={() => setAll(!all)}>{all ? 'Only one of them' : `${order.length - 1} more facts, each with its quote`}</button>}
    </div>
  );
}
const WEIGHT = ['evidence', 'cause', 'step', 'number', 'myth', 'doubt'];

type Answers = readonly { text: string; common?: boolean }[];
/** The three answers of the vote: whoever was wrong wants to know why. */
function Verdicts({ choices, programme: { right, why } }: { choices: Answers; programme: Facts }) {
  const order = choices.map((_, i) => i).sort((a, b) => Number(b === right) - Number(a === right));
  return (
    <ul className="verdicts">
      {order.map((i) => (
        <li key={i} className={i === right ? 'right' : ''}><b>{choices[i]!.text}{i === right ? '. Yes!' : '? No.'}</b> {why[i]}</li>
      ))}
    </ul>
  );
}

function Score({ board, choices, programme }: { board: Board; choices: Answers; programme: Facts }) {
  const count = (round: Board['votes'][number]['round']) => {
    const all = board.votes.filter((v) => v.round === round);
    return { right: all.filter((v) => v.choice === programme.right).length, all: all.length, names: all.filter((v) => v.choice === programme.right).map((v) => v.name) };
  };
  const before = count('before'), during = count('during'), after = count('after');
  if (!before.all && !during.all) return null;
  // One against a film that wants to mislead: that is no score, it is what the film was after.
  const alone = during.all === 1 && !during.right ? choices[board.votes.find((v) => v.round === 'during')!.choice] : undefined;
  return (
    <div className="score">
      {before.all > 0 && <p><b>{before.right} of {before.all}</b>knew it before</p>}
      {alone ? <p className="sun"><b>Fooled!</b>You said “{alone.text}”.{alone.common ? ' So do many people.' : ''}</p> : during.all > 0 && <p className="sun"><b>{during.right} of {during.all}</b>{during.right ? `guessed it: ${listOf([...new Set(during.names)].slice(0, 4))}` : 'guessed it'}</p>}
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

const listOf = (all: string[]): string => (all.length < 2 ? all.join('') : `${all.slice(0, -1).join(', ')} and ${all.at(-1)}`);
