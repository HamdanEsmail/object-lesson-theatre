import { FILMS } from '@shared/words';
import { useEffect } from 'react';
import { KEPT } from '../show/recorded';
import { filmLink } from '../desk';
import { linkTo } from '../route';
import '../style/shows.css';

/** Shows that start at once. */
export default function ShowsPage() {
  useEffect(() => void (document.title = 'Shows. Object Lesson'), []);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap wide shows">
        <h1>Now showing</h1>
        <p>The app made these films itself, each from one photo and one question, in about a minute and a half. Every spoken word is as it came; on the stage of three of them we changed something small afterwards. They start at once.</p>
        <ul>
          {Object.entries(KEPT).map(([id, { kind, title, question, ...more }]) => (
            <li key={id}>
              <a className="poster" {...filmLink(id)}>
                <img src={`/shows/${id}/poster.webp`} alt="" width="800" height="475" loading="lazy" />
                <span className="poster-title">{title}</span>
                <span className="cray">{question}</span>
                <span className="poster-kind">{'quiet' in more ? 'A quiet film, without a vote' : FILMS[kind].ticket}</span>
              </a>
            </li>
          ))}
        </ul>
        <p className="small">The photos are free ones from public collections. No visitor’s table is ever shown here.</p>
        <a className="btn" {...linkTo('/new')}>Make one from your own table</a>
      </div>
    </main>
  );
}
