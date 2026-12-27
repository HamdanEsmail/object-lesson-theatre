import { useState } from 'react';
import { media } from '../../media';
import { pathOf, points } from '../figure/geometry';
import { Peeping } from '../figure/Peeping';
import { Camera } from './icons';
import { Qr } from './Qr';
import type { Table } from './useTable';

/** The photo with the scissors at work: a dashed line around everything that can act. */
export function TablePhoto({ table, again, leaveOut, useOurs }: { table: Table; again(): void; leaveOut: ((thing: string) => unknown) | null; useOurs(): void }) {
  const [names, setNames] = useState(false);
  const { picture, width: w, height: h, things, state, problem } = table;
  const n = things.length;
  return (
    <section className="table-photo" aria-label="Your table">
      <div className={`table-picture ${state}`} style={{ aspectRatio: `${w} / ${h}` }}>
        <img src={picture} alt="The photo of the table" />
        <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
          {things.map((t, i) => {
            const d = pathOf(points(t.outline, w, h));
            return (
              <g key={t.id} className="cut" style={{ animationDelay: `${i * 0.16}s` }}>
                <path d={d} stroke="#43102a" strokeWidth={w / 130} />
                <path d={d} stroke="#fffdf6" strokeWidth={w / 210} strokeDasharray={`${w / 75} ${w / 110}`} />
              </g>
            );
          })}
        </svg>
        {state === 'cutting' && <div className="scan" aria-hidden="true">✂</div>}
      </div>
      <div className="table-chip" role="status">
        {state === 'sending' ? 'Your photo is on its way' : state === 'cutting' ? 'Looking for actors' : state === 'ready' ? `${n} things here can act` : 'That did not work'}
      </div>
      {state === 'failed' ? (
        <div className="wrap"><div className="oops">
          <p role="alert">{problem}</p>
          <button className="btn" onClick={again}>Take a new photo</button>
          <button className="btn plain" onClick={useOurs}>Use our table</button>
        </div></div>
      ) : (
        <div className="table-tools">
          {leaveOut && n > 0 && <button className="lk" aria-expanded={names} onClick={() => setNames(!names)}>{names ? 'Done' : 'Who is it?'}</button>}
          <button className="lk" onClick={again}>Other table</button>
        </div>
      )}
      {names && leaveOut && state === 'ready' && (
        <div className="wrap table-names">
          <p>Somebody should stay out of the film? Tap their name.</p>
          {things.map((t) => (
            <button key={t.id} className="tag" disabled={n <= 2} onClick={() => leaveOut(t.id)} aria-label={`Leave out the ${t.name}`}>{t.name} <span aria-hidden="true">×</span></button>
          ))}
        </div>
      )}
    </section>
  );
}

export function ChooseTable({ take, useOurs }: { take(file: File): void; useOurs(): void }) {
  const input = (capture: boolean) => (
    <input type="file" accept="image/*" {...(capture && { capture: 'environment' as const })} onChange={(e) => e.target.files?.[0] && take(e.target.files[0])} />
  );
  return (
    <>
    <section className="wrap choose">
      <h1>Which table shall play?</h1>
      <p>Cups, spoons, fruit, a toy, a candle: three to eight things, close together, in good light. No people, please.</p>
      <label className="btn"><Camera /> Take a photo{input(true)}</label>
      <label className="btn plain">Pick a photo you have{input(false)}</label>
      <button className="choose-ours" onClick={useOurs}>
        <img src={media('/tables/breakfast/photo.jpg')} alt="" />
        <span><b>No table near you?</b>Use our breakfast. It is still warm.</span>
      </button>
    </section>
      <Peeping />
      <aside className="choose-phone paper">
        <Qr url={`${location.origin}/new`} label="QR code for this page" />
        <p><b>Easier with your phone</b>Point its camera here, then at your table.</p>
      </aside>
    </>
  );
}
