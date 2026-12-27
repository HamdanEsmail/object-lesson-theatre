import { FILMS } from '@shared/words';
import { useEffect, useState } from 'react';
import { media } from '../../media';
import { KEPT } from '../show/recorded';
import { filmLink } from '../desk';
import { linkTo } from '../route';
import '../style/shows.css';

const BY_HAND = [
  ['The Way You Look Tonight', 'the dark part of the thin Moon is painted darker, one sentence is cut, and the programme says why 27 days and 29 and a half are both right.'],
  ['Is This Seat Taken?', 'the scene inside plays on another paper model: caffeine takes the seat of the sleepy stuff, where before it plugged a pipe. Two sentences are cut.'],
  ['The Fall Guy', 'the scene inside plays on another paper model: a fall from the table instead of two parts that fit together. The toast falls before the salt shaker explains it, not after.'],
  ['Give Me a Break', 'the stamp says “NO GIVE”. It said “IT GAVE WAY”, the opposite of the answer. The question above the vote got its missing verb.'],
  ['Made from Scratch', 'the narrator said that air gets into the cut onion, as if that started it. It does not, so those words are cut, a wall keeps the two substances apart until the knife comes, and the programme names them correctly. The juice splashes when somebody says so.'],
] as const;

/** Shows that start at once. */
export default function ShowsPage() {
  useEffect(() => void (document.title = 'Shows. Object Lesson'), []);
  const [open, setOpen] = useState(false);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap wide shows">
        <h1>Now showing</h1>
        <p>The app made these films itself, each from one photo and one question. Strict critics saw the first six, and we repaired five of those by hand; <a href="#by-hand" onClick={() => setOpen(true)}>what we changed</a> stands below. The two about bread and bananas came later, and nobody has touched them. All start at once.</p>
        <ul>
          {Object.entries(KEPT).map(([id, { kind, title, question, ...more }]) => (
            <li key={id}>
              <a className="poster" {...filmLink(id)}>
                <img src={media(`/shows/${id}/poster.webp`)} alt="" width="800" height="475" loading="lazy" />
                <span className="poster-title">{title}</span>
                <span className="cray">{question}</span>
                <span className="poster-kind">{'quiet' in more ? 'A quiet film, without a vote' : FILMS[kind].ticket}</span>
              </a>
              {!('quiet' in more) && <a className="lk with-phones" {...linkTo(`/t/${id}`)}>Play it for a class: everybody votes by phone</a>}
            </li>
          ))}
        </ul>
        <details className="by-hand" id="by-hand" open={open} onToggle={(e) => setOpen(e.currentTarget.open)}>
          <summary className="lk">What we changed by hand</summary>
          <p>No spoken word was changed. Three sentences were cut because the next scene says the same, and half of one because it was wrong.</p>
          <ul>{BY_HAND.map(([title, what]) => <li key={title}><b>{title}:</b> {what}</li>)}</ul>
          <p>Where the steps of an explanation are reasons and not events, the programme no longer asks for their order. New films know that by themselves.</p>
          <p>Another film, about why we get sleepy after eating, is gone. It named one cause, and the page it quotes calls that one of several ideas that hardly anybody has tested.</p>
        </details>
        <p className="small">The photos are free ones from public collections. No visitor’s table is ever shown here.</p>
        <a className="btn" {...linkTo('/new')}>Make one from your own table</a>
      </div>
    </main>
  );
}
