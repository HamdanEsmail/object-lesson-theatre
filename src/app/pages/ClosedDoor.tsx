import { useMutation } from 'convex/react';
import { type FormEvent, useState } from 'react';
import { api, device } from '../backend';
import { report, sentenceOf } from '../errors';
import { Peeping } from '../figure/Peeping';
import { linkTo } from '../route';

/** The theatre is shut, or this visitor has had their shows. There is always something to watch. */
export function ClosedDoor({ say }: { say: string | null }) {
  const door = useMutation(api.house.door);
  const [code, setCode] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const knock = async (e: FormEvent) => {
    e.preventDefault();
    try {
      if (!(await door({ device, code }))) setAnswer('That is not the word. Try once more.');
    } catch (error) {
      report(error);
      setAnswer(sentenceOf(error));
    }
  };
  return (
    <>
    <div className="wrap closed">
      <div className="closed-sign paper"><b>Closed</b><span>but not for everybody</span></div>
      <h1>{say ?? 'The theatre is closed right now.'}</h1>
      <a className="btn" {...linkTo('/shows')}>Watch a recorded show</a>
      <form className="closed-door" onSubmit={knock}>
        <label htmlFor="door">Do you know the door code?</label>
        <div>
          <input id="door" className="field" value={code} onChange={(e) => (setCode(e.target.value), setAnswer(null))} autoComplete="off" autoCapitalize="none" />
          <button className="btn small plain" disabled={!code.trim()}>Knock</button>
        </div>
        <p role="alert">{answer}</p>
      </form>
    </div>
    <Peeping mood="sad" />
    </>
  );
}
