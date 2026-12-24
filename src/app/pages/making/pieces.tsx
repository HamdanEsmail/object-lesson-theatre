import type { Programme, ReadyScene, ShowView, Thing } from '@shared/types';
import { Fragment, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { Figure } from '../../figure/Figure';
import { pathOf, points } from '../../figure/geometry';
import { changes, differs, sceneOf } from './times';

type Photo = Pick<ShowView['photo'], 'width' | 'height' | 'things'> & { photoUrl: string };

/** The photo with a dashed line around everybody, their names and the question. */
export function Table({ photo: { photoUrl, width: w, height: h, things }, question }: { photo: Photo; question: string }) {
  return (
    <div className="how-photo">
      <img src={photoUrl} width={w} height={h} alt="A wooden table with a notepad, a pen, a glass of water, a laptop, a phone and a plant" />
      <svg viewBox={`0 0 ${w} ${h}`} aria-hidden="true">
        {things.map((t) => {
          const d = pathOf(points(t.outline, w, h));
          return <g key={t.id} fill="none" strokeLinejoin="round"><path d={d} stroke="#43102a" strokeWidth={w / 130} /><path d={d} stroke="#fffdf6" strokeWidth={w / 210} strokeDasharray={`${w / 75} ${w / 110}`} /></g>;
        })}
      </svg>
      <p className="cray how-question">{question}</p>
    </div>
  );
}

/** One thing as the scissors leave it: with a white rim, still without a face. */
export function CutOut({ thing: { box, outline, name }, photo: { photoUrl, width: w, height: h } }: { thing: Thing; photo: Photo }) {
  const id = useId(), d = pathOf(points(outline, w, h)), rim = Math.max(box.w * w, box.h * h) * 0.03;
  return (
    <figure>
      <svg viewBox={[box.x * w - rim, box.y * h - rim, box.w * w + rim * 2, box.h * h + rim * 2].map((v) => v.toFixed(1)).join(' ')} aria-hidden="true">
        <clipPath id={id}><path d={d} /></clipPath>
        <path d={d} fill="#fffaf0" stroke="#fffaf0" strokeWidth={rim * 2} strokeLinejoin="round" />
        <g clipPath={`url(#${id})`}><image href={photoUrl} width={w} height={h} preserveAspectRatio="none" /></g>
      </svg>
      <figcaption>{name}</figcaption>
    </figure>
  );
}

/** Where was looked, and which of it was good enough to be quoted. */
export function Slips({ read, quoted }: { read: string; quoted: Programme['sources'] }) {
  const pages = read.split(',').map((p) => p.trim()).filter(Boolean), more = quoted.filter((q) => !pages.includes(q.site));
  return (
    <ul className="slips">
      {pages.map((site) => {
        const page = quoted.find((q) => q.site === site);
        return <li key={site} className={page ? 'quoted' : ''}>{page ? <a href={page.url} target="_blank" rel="noreferrer">{site}</a> : site}<small>{page ? 'quoted' : 'read, not used'}</small></li>;
      })}
      {more.map(({ url, site, title }) => <li key={url} className="quoted"><a href={url} target="_blank" rel="noreferrer">{site}: {title}</a><small>quoted</small></li>)}
    </ul>
  );
}

export function AnswerSheet({ programme: { facts, sources }, only }: { programme: Programme; only: readonly string[] }) {
  return (
    <div className="sheet paper">
      {only.flatMap((id) => facts.find((f) => f.id === id) ?? []).map((f) => {
        const from = sources[f.source];
        return (
          <div key={f.id} className="fact">
            <b>{f.id}</b>
            <p>{f.simply ?? f.say}</p>
            <blockquote>“{f.quote}”</blockquote>
            <p className="fact-from"><span>Found word for word</span>{from && <a href={from.url} target="_blank" rel="noreferrer">{from.site}: {from.title}</a>}</p>
          </div>
        );
      })}
    </div>
  );
}

/** The speaker, the mood and the proof have their own ink. */
function Line({ children: text }: { children: string }): ReactNode {
  const said = /^(\w+|\?)( \([^)]*\))?:( .*?)( \{[^}]+\})?$/.exec(text);
  if (/^[*]/.test(text)) return <i>{text}</i>;
  if (!said || /^SCENE/.test(text)) return <strong>{text}</strong>;
  return <><b>{said[1]}</b>{said[2] && <small>{said[2]}</small>}:{said[3]}{said[4] && <small>{said[4]}</small>}</>;
}

/** A page of the script as it was written, and beside it what the stage made of it. */
export function Script({ play, scene, picture, alt }: { play: string; scene: string; picture: string; alt: string }) {
  return (
    <div className="script">
      <div className="script-page">{sceneOf(play, scene).map((line, i) => <p key={i}><Line>{line}</Line></p>)}</div>
      <img src={picture} width="800" height="450" alt={alt} loading="lazy" />
    </div>
  );
}

export function Repair({ text }: { text: string }) {
  return (
    <div className="script-page repair">
      {changes(text).map(({ was, now }, i) => {
        if (was === now) return <p key={i}><Line>{now!}</Line></p>;
        if (was === null) return <p key={i} className="new"><ins>{now}</ins></p>;
        if (now === null) return <p key={i}><del>{was}</del></p>;
        const d = differs(was, now), name = d.head.split(' ')[0]!;
        return <p key={i}><b>{name}</b>{d.head.slice(name.length)}<del>{d.was}</del> <ins>{d.now}</ins>{d.tail}</p>;
      })}
    </div>
  );
}

const HEARD: [scene: number, beat: number][] = [[0, 0], [6, 2], [7, 1]];

/** Three lines to listen to, by the ones who say them. */
export function Voices({ header, photo, scenes }: { header: ShowView['header']; photo: Photo; scenes: ReadyScene[] }) {
  const [on, setOn] = useState<string>(), player = useRef<HTMLAudioElement>(null);
  useEffect(() => () => player.current?.pause(), []);
  const speak = (url: string) => {
    const p = player.current!;
    if (on === url) return p.pause();
    p.src = url;
    p.play().then(() => setOn(url), () => setOn(undefined));
  };
  return (
    <div className="heard">
      {HEARD.map(([n, beat]) => {
        const scene = scenes.find((s) => s.n === n), line = scene?.beats[beat], clip = scene?.clips.find((c) => c.beat === beat);
        if (line?.k !== 'line' || !clip) return null;
        const actor = header?.cast.find((c) => c.id === line.who), thing = photo.things.find((t) => t.id === actor?.body);
        return (
          <Fragment key={clip.url}>
            {actor && thing && (
              <button className="heard-one" aria-pressed={on === clip.url} onClick={() => speak(clip.url)}>
                <Figure thing={thing} photo={{ url: photo.photoUrl, width: photo.width, height: photo.height }} mood={line.mood} wears={actor.wears} late={n} />
                <span className="heard-name">{actor.name}</span>
                <span className="heard-line">{line.text}</span>
                <span className="heard-mood"><i aria-hidden="true">{on === clip.url ? '■' : '▶'}</i>{on === clip.url ? 'Stop' : 'Listen'}</span>
              </button>
            )}
          </Fragment>
        );
      })}
      <audio ref={player} onEnded={() => setOn(undefined)} onPause={() => setOn(undefined)} />
    </div>
  );
}
