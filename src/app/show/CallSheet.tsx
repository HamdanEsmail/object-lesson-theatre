import { useEffect, useRef, useState } from 'react';
import type { Row } from './callsheet';

/** Who is doing what right now, with real seconds. */
export function CallSheet({ rows, begun }: { rows: Row[]; begun: boolean }) {
  return (
    <section className="call-sheet">
      <h2>Behind the stage</h2>
      <ol>
        {!begun && <li className="now"><span>Knocking on the doors</span><b>now</b></li>}
        {rows.map((r) => (
          <li key={r.key} className={r.seconds === null ? 'now' : ''}>
            <span>{r.label} <small>{r.partner}</small></span>
            {r.seconds === null ? <Running /> : <b>{r.seconds.toFixed(1)} s</b>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Counts on this phone, because its clock and the clock of the server never agree. */
function Running() {
  const [seconds, set] = useState(0);
  const from = useRef(performance.now());
  useEffect(() => {
    const timer = setInterval(() => set((performance.now() - from.current) / 1000), 100);
    return () => clearInterval(timer);
  }, []);
  return <b aria-label="in progress">{seconds.toFixed(1)} s</b>;
}
