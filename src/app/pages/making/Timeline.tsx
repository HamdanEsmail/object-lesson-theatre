import type { Step } from '@shared/types';
import { type Making, type Work, bars, clock } from './times';

const ROWS: { name: string; partner: string; hue: Step['partner']; of: RegExp }[] = [
  { name: 'Looking and listening', partner: 'Claude', hue: 'Claude', of: /^(look|gate|glance|grumble)$/ },
  { name: 'Reading', partner: 'Firecrawl, Wikipedia', hue: 'Firecrawl', of: /^search/ },
  { name: 'Cutting out', partner: 'Daytona', hue: 'Daytona', of: /^cut/ },
  { name: 'Answer with proof', partner: 'Claude', hue: 'Claude', of: /^sheet/ },
  { name: 'Writing the play', partner: 'Claude', hue: 'Claude', of: /^script/ },
  { name: 'Drawing what is missing', partner: 'Claude', hue: 'Claude', of: /^draw/ },
  { name: 'Trying to prove it wrong', partner: 'Claude', hue: 'Claude', of: /^check/ },
  { name: 'Speaking', partner: 'AssemblyAI', hue: 'AssemblyAI', of: /^voice/ },
];

/** Rows of work under one clock. The line is the curtain: what is right of it happens while the film is running. */
export function Timeline({ making: { steps, curtain } }: { making: Making }) {
  const whole = Math.max(...steps.map((s) => s.to)), end = Math.ceil(whole / 20) * 20, at = (s: number) => `${(s / end) * 100}%`;
  const rows = ROWS.map((r) => ({ ...r, work: steps.filter((s) => r.of.test(s.key)) })).filter((r) => r.work.length);
  return (
    <figure className="line-up">
      <div className="line-rows" role="img" aria-label={`Eight kinds of work beside and after each other. The curtain rises after ${Math.round(curtain)} seconds, the last voice is ready after ${Math.round(whole)}.`}>
        {rows.map(({ name, partner, hue, work }) => (
          <div key={name} className="line-row">
            <p>{name}<small><i data-hue={hue} />{partner}</small></p>
            <div className="line-track">
              {bars(work).map((b) => (
                <span key={b.from} data-hue={hue} style={{ left: at(b.from), width: at(b.to - b.from) }}>
                  <em>{`From ${clock(b.from)}, ${(b.to - b.from).toFixed(1)} seconds${b.many > 1 ? `, ${b.many} steps` : ''}`}</em>
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="line-row line-scale">
          <p />
          <div className="line-track">
            {Array.from({ length: end / 20 + 1 }, (_, i) => <b key={i} style={{ left: at(i * 20) }}>{clock(i * 20)}</b>)}
          </div>
        </div>
        <div className="line-curtain"><strong style={{ left: at(curtain) }}><span>Curtain</span></strong></div>
      </div>
      <details>
        <summary className="lk">The same in numbers</summary>
        <div className="how-scroll"><table className="how-table">
          <thead><tr><th scope="col">Work</th><th scope="col">Who</th><th scope="col">From</th><th scope="col">To</th></tr></thead>
          <tbody>{rows.flatMap((r) => r.work.map((w: Work) => <tr key={w.key}><th scope="row">{r.name}</th><td>{w.partner}</td><td>{w.from.toFixed(1)} s</td><td>{w.to.toFixed(1)} s</td></tr>))}</tbody>
        </table></div>
      </details>
    </figure>
  );
}
