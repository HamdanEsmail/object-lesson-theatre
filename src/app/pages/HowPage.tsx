import { useEffect } from 'react';
import { linkTo } from '../route';
import '../style/shows.css';

const STEPS: [string, string][] = [
  ['Who is on the table?', 'Claude looks at your photo and names the things that could act. People never have to.'],
  ['Scissors', 'A workshop at Daytona cuts them out along their edges and paints the table behind them empty.'],
  ['Reading', 'Firecrawl searches museums, universities and journals, and reads what they say about your question. When it is busy, TinyFish or the encyclopedia helps out.'],
  ['The answer first', 'Claude writes an answer sheet. Every sentence needs a quote, and plain code looks if the quote really stands on the page. If not, the sentence goes.'],
  ['The play', 'Claude writes the play for exactly your things. A crumpled napkin plays wrinkled skin better than a spoon does.'],
  ['A second look', 'Another Claude tries to prove every scene wrong. What fails is written again before anybody speaks it.'],
  ['Voices', 'AssemblyAI gives everybody a voice. They are all synthetic; none belongs to a real person.'],
  ['Curtain', 'Your browser plays the film live, as a paper theatre. It is not a video.'],
];

export default function HowPage() {
  useEffect(() => void (document.title = 'How it works. Object Lesson'), []);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap how">
        <h1>What happens in that minute</h1>
        <p>In our last test the curtain rose 72 seconds after the question, in the middle of nine films. The fastest took 62 seconds, the slowest 112.</p>
        <ol>{STEPS.map(([name, what], i) => <li key={name} className="paper"><b>{i + 1}</b><h2>{name}</h2><p>{what}</p></li>)}</ol>
        <h2>What we promise</h2>
        <p>Where experts still argue, or where we made something simpler, the programme says so. Where we find nothing we trust, there is no show. Questions about illness or grief get a quiet scene without jokes.</p>
        <p>Photos, spoken questions and shows are deleted after a day, unless you press “Keep the film”. Only people who have the link of a show can open it. When something breaks, Sentry tells us what and where, without your photo or your question.</p>
        <a className="btn" {...linkTo('/new')}>Try it with your table</a>
      </div>
    </main>
  );
}
