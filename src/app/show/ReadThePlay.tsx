import { isLine } from '@shared/script';
import type { ReadyScene, Role } from '@shared/types';
import { useMemo, useState } from 'react';
import { media } from '../../media';
import { Figure } from '../figure/Figure';
import { linkTo } from '../route';
import type { ShowData } from './data';
import { type SpokenLine, useVoices } from './useVoices';

interface Row extends SpokenLine {
  scene: number;
  name: string;
  /** Whose picture stands beside the words. The narrator is never seen; on the star cards the star is. */
  shown: Role | null;
}

/** For browsers without 3D: the same play, with its actors in costume, to be heard or to be read aloud with parts. */
export function ReadThePlay({ data, done }: { data: ShowData; done(): void }) {
  const { view, scenes } = data, { photo, header } = view;
  const [voted, setVoted] = useState<number | null>(null);
  const [stage, setStage] = useState(false);
  const cast = header?.cast ?? [];
  const vote = scenes.find((s) => s.choices?.length);
  const rows = useMemo(() => rowsOf(scenes, header?.cast ?? []), [scenes, header]);
  const open = rows.filter((r) => voted !== null || !vote || r.scene < vote.n);
  const stop = !!vote && voted === null; // the voices wait for the vote
  const voices = useVoices(open, { more: stop || view.status !== 'done' });
  const played = [...new Set(open.map((r) => r.scene))];

  const actor = (role: Role | null, late = 0, mood = role ? open.find((r) => r.who === role.id)?.mood : undefined) => {
    const thing = role && photo.things.find((t) => t.id === role.body);
    return thing && photo.photoUrl ? <Figure thing={thing} photo={{ url: photo.photoUrl, width: photo.width, height: photo.height }} wears={role.wears} mood={mood ?? 'calm'} late={late} /> : null;
  };
  const visible = cast.filter((r) => photo.photoUrl && photo.things.some((t) => t.id === r.body));

  return (
    <main className="page velvet">
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap read">
        <h1>{header?.title ?? 'Your play is being written'}</h1>
        {visible.length > 0 && (
          <ul className="read-cast" aria-label="The actors">
            {visible.map((r, i) => <li key={r.id}>{actor(r, i * 0.8)}<span className="tag">{r.name}</span></li>)}
          </ul>
        )}
        <p>This browser cannot show our 3D stage. So here is the play on paper, with its actors and their voices. Or give everybody a part and read it aloud.</p>
        <div className="read-hear">
          <button className="btn" onClick={() => (voices.on ? voices.stop() : voices.hear(voices.at ?? open[0]?.key))} disabled={!open.length}>{voices.on ? 'Quiet, please' : voices.at ? 'Go on' : 'Hear the play'}</button>
          <button className="lk" aria-expanded={stage} onClick={() => setStage(!stage)}>{stage ? 'Put the film away' : 'See how the stage looks in other browsers'}</button>
        </div>
        {stage && (
          <figure className="read-stage">
            <video src={media('/trailer/wide.mp4')} controls autoPlay muted loop playsInline />
            <figcaption>20 seconds of “The Fall Guy”. Almost every phone and laptop can show it. Open the same address there.</figcaption>
          </figure>
        )}
        {played.map((n) => (
          <section key={n} className="paper">
            {open.filter((r) => r.scene === n).map((r) => (
              <div key={r.key} ref={voices.at === r.key ? voices.follow : undefined} className="read-line" aria-current={voices.at === r.key || undefined}>
                <span className="read-face">{actor(r.shown, 0, r.mood)}</span>
                <p><b>{r.name}</b> {r.text}</p>
              </div>
            ))}
          </section>
        ))}
        {vote?.choices && voted === null && (
          <section>
            <h2>{vote.opts.ask ?? view.ask}</h2>
            {vote.choices.map((c, i) => <button key={c.text} className="pick" onClick={() => setVoted(i)}><b>{i + 1}</b><span>{c.text}</span></button>)}
          </section>
        )}
        {view.status === 'done' && (voted !== null || !vote) && <button className="btn" onClick={() => (voices.stop(), done())}>Read the programme</button>}
        {view.status !== 'done' && <p role="status">The next scene is still being written.</p>}
      </div>
    </main>
  );
}

function rowsOf(scenes: ReadyScene[], cast: Role[]): Row[] {
  return scenes.filter((s) => !s.skip).sort((a, b) => a.n - b.n).flatMap((s) =>
    s.beats.flatMap((b, i) => {
      if (!isLine(b)) return [];
      const role = cast.find((r) => r.id === b.who) ?? null, clip = s.clips.find((c) => c.beat === i);
      const star = s.piece === 'stars' ? cast.find((r) => b.text.startsWith(r.name)) : undefined;
      return [{
        key: `${s.n}.${i}`, scene: s.n, who: b.who, name: b.who === 'narrator' ? 'Narrator' : (role?.name ?? b.who), shown: role ?? star ?? null,
        mood: b.mood, text: b.text, clip: clip && { url: clip.url, seconds: clip.seconds, part: clip.voice ?? role?.voice },
      }];
    }),
  );
}
