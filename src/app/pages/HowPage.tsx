import type { ReadyScene, ShowView } from '@shared/types';
import { type ReactNode, useEffect, useState } from 'react';
import { media, withMedia } from '../../media';
import { filmLink } from '../desk';
import { linkTo } from '../route';
import { AnswerSheet, CutOut, Repair, Script, Slips, Table, Voices } from './making/pieces';
import { Timeline } from './making/Timeline';
import { type Making, clock } from './making/times';
import '../style/how.css';

const FILM = 'the-way-you-look-tonight', SHOW = `/shows/${FILM}`;

interface Kept { view: ShowView; scenes: ReadyScene[]; making: Making }

/** Follows one film through the house, from the photo to the curtain. Whatever is shown here is what was there that day. */
export default function HowPage() {
  const [kept, setKept] = useState<Kept>();
  useEffect(() => void (document.title = 'How it works. Object Lesson'), []);
  useEffect(() => {
    const file = <T,>(name: string) => fetch(`${SHOW}/${name}.json`).then((r) => r.text()).then((t) => withMedia<T>(t));
    void Promise.all([file<Omit<Kept, 'making'>>('show'), file<Making>('making')]).then(([show, making]) => setKept({ ...show, making }), () => {});
  }, []);
  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap how">
        <h1>The making of “The Way You Look Tonight”</h1>
        <p className="how-intro">One photo of a cheese board, one question about the Moon, and 80 seconds later the curtain rose. Nothing on this page is a mock-up: the photo, the sources, the script, the mistakes and the seconds are the real ones of that film.</p>
        {kept ? <Stations {...kept} /> : <div className="how-wait" aria-busy="true" />}
        <Honest />
        <a className="btn" {...linkTo('/new')}>Try it with your table</a>
      </div>
    </main>
  );
}

function Stations({ view, scenes, making }: Kept) {
  const { programme } = view, photo = { ...view.photo, photoUrl: media(`${SHOW}/photo.jpg`) }, start = (key: string) => making.steps.find((s) => s.key === key)?.from ?? 0;
  return (
    <>
      <section className="how-part">
        <h2>Who worked when</h2>
        <p>Convex is the stage manager. It starts everybody, keeps every step as a row in its database, and your phone sees each row the moment it changes. That is why so much can happen at once.</p>
        <Timeline making={making} />
      </section>
      <ol className="stations">
        <Station at={0} name="A photo and a question" who="Claude Sonnet">
          <p>Claude looks at the photo and names what could act: ten things, after five seconds. People in a photo never have to act.</p>
          <Table photo={photo} question={view.question} />
        </Station>
        <Station at={start('search')} name="Reading" who="Firecrawl">
          <p>Before the scissors have even begun, Firecrawl searches places we trust and the whole web side by side, and reads the best pages. After six seconds three were in, and the film quotes all three. When the pages cannot prove an answer, Claude names the articles that are missing and asks Wikipedia. That happened for <a className="in" {...filmLink('give-me-a-break')}>the film about the glass</a>.</p>
          <Slips read={making.steps.find((s) => s.key === 'search')?.note ?? ''} quoted={programme?.sources ?? []} />
        </Station>
        <Station at={start('cut')} name="Scissors" who="Daytona">
          <p>A sandbox at Daytona cuts the ten things out along their edges and paints the table behind them empty. It wakes up as soon as somebody opens the camera page, so nobody has to wait for it.</p>
          <div className="scissors">
            <img src={photo.emptyUrl ?? photo.photoUrl} width={photo.width} height={photo.height} alt="The same table without the things on it" loading="lazy" />
            <div className="cutouts">{photo.things.map((t) => <CutOut key={t.id} thing={t} photo={photo} />)}</div>
          </div>
        </Station>
        <Station at={start('sheet')} name="The answer first" who="Claude Sonnet, then plain code">
          <p>Before there is a play there is an answer sheet. Every fact needs a quote, and plain code looks if the quote really stands on the page, word for word. If it does not, the fact goes.</p>
          {programme && <AnswerSheet programme={programme} only={['f2', 'f4', 'f5']} />}
        </Station>
        <Station at={start('script-1')} name="The play" who="Claude Opus">
          <p>Claude casts your things and writes the play in a small language of its own: who speaks, how, and what happens to them. Plain code reads it line by line and drops whatever is not in the vocabulary. The numbers in brackets lead back to the answer sheet.</p>
          <Script play={making.play} scene="button" picture={media('/pictures/scene-button.webp')} alt="A cheese ball with a flower, a knife with a cape and a piece of cheese with a tie on a hill at night" />
          <Script play={making.play} scene="inside" picture={media('/pictures/scene-inside.webp')} alt="A paper Sun, Earth and Moon, and a round window that shows the half Moon as seen from Earth" />
        </Station>
        <Station at={start('check-0')} name="A second look" who="Another Claude">
          <p>Somebody else tries to prove every scene wrong before it goes on stage. Eight of the ten scenes it read passed. This one did not: nobody can watch the Moon <em>every</em> night, because at new Moon there is nothing to see.</p>
          {making.repairs[0] && <Repair text={making.repairs[0]} />}
          <p>It does not catch everything. In this film it let a mistake of ours pass: on wide screens our paper Moon went round the Earth the wrong way. In “Give Me a Break” it overlooked a stamp that said the opposite of the answer. Later critics found both. We turned the Moon round for all films and changed the stamp by hand.</p>
        </Station>
        <Station at={start('voice-0')} name="Voices" who="AssemblyAI">
          <p>Everybody gets a voice of their own. All voices are synthetic, none belongs to a real person. In the film your browser adds the mood of each line, a sob or a whisper; here you hear them as they come from AssemblyAI.</p>
          <Voices header={view.header} photo={photo} scenes={scenes} />
        </Station>
        <Station at={making.curtain} name="Curtain" who="Your own browser">
          <p>The film is not a video. Your browser plays it live as a paper theatre in 3D. The last scenes are still being checked and spoken while the first one is playing.</p>
          <a className="how-poster" {...filmLink(FILM)}>
            <img src={`${SHOW}/poster.webp`} width="800" height="475" alt="" loading="lazy" />
            <span className="btn small">Watch “The Way You Look Tonight”</span>
          </a>
        </Station>
      </ol>
    </>
  );
}

function Station({ at, name, who, children }: { at: number; name: string; who: string; children: ReactNode }) {
  return (
    <li className="station">
      <p className="station-time"><span className="unseen">After </span>{clock(at)}</p>
      <div className="station-work">
        <h2>{name}</h2>
        <p className="station-who">{who}</p>
        {children}
      </div>
    </li>
  );
}

const ROUNDS = [['1', '6', '4', 'not counted'], ['2', '6', '5', 'not counted'], ['3', '4', '3', '8 sentences'], ['4', '4', '4', '6 sentences'], ['5', '7', '4', '0 sentences, 4 pictures']];

function Honest() {
  return (
    <section className="how-part">
      <h2>How good is it?</h2>
      <p>Five times we took ten new photos of strangers’ tables and ten new questions and changed nothing by hand. Two strict judges, a teacher and a film critic, said which of the ten plays they would show to a family as they are. The judges were Claude too, but had seen nothing before.</p>
      <div className="how-scroll">
        <table className="how-table">
          <thead><tr><th scope="col">Test</th><th scope="col">Teacher</th><th scope="col">Critic</th><th scope="col">Found wrong</th></tr></thead>
          <tbody>{ROUNDS.map(([n, a, b, wrong]) => <tr key={n}><th scope="row">{n}</th><td>{a} of 10</td><td>{b} of 10</td><td>{wrong}</td></tr>)}</tbody>
        </table>
      </div>
      <p>We wanted six from each, so the critic is not convinced yet. The four pictures have been repaired since. Another strict critic then saw nine of these films again, with the same scripts, and “Give Me a Break”: seven of ten. We do not count that as a sixth test. It missed two weak explanations in the films we had recorded for this site. One is corrected, the other film is gone. Half of the nine films of the last test began within 72 seconds; the fastest took 62, the slowest 112.</p>
      <h2>What we promise</h2>
      <p>Where experts still argue, or where we made something simpler, the programme says so. Where we find nothing we trust, there is no show. Questions about illness or grief get a quiet scene without jokes.</p>
      <p>Photos, spoken questions and shows are deleted after a day, unless you press “Keep the film”. “Delete photo and film” does it at once. Only people who have the link of a show can open it. When something breaks, Sentry tells us what and where, without your photo or your question.</p>
    </section>
  );
}
