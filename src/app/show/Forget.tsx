import { useState } from 'react';
import { report } from '../errors';
import { go } from '../route';
import type { ShowData } from './data';

const inSight = (box: HTMLElement | null): void => box?.scrollIntoView({ block: 'nearest' });

/** Asks once more, because nobody can bring a film back. */
export function Forget({ data }: { data: ShowData }) {
  const [state, setState] = useState<'no' | 'sure' | 'going' | 'failed'>('no');
  if (data.recorded || !data.view.yours) return null;
  if (state === 'no') return <button className="lk" onClick={() => setState('sure')}>Delete photo and film</button>;
  const gone = () => {
    setState('going');
    data.forget().then((ok) => (ok ? go('/', { replace: true }) : setState('failed')), (e: unknown) => (report(e), setState('failed')));
  };
  return (
    <div className="forget" role="group" aria-label="Delete photo and film" ref={inSight}>
      <p>{state === 'failed' ? 'That did not work. Try it again?' : 'Delete the photo and every film from it? Nobody can bring them back.'}</p>
      <button className="btn plain small" disabled={state === 'going'} onClick={gone}>Delete</button>
      <button className="btn plain small" disabled={state === 'going'} onClick={() => setState('no')}>Leave it</button>
    </div>
  );
}
