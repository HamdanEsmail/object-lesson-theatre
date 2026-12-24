import { useMutation, useQuery } from 'convex/react';
import { useEffect, useState } from 'react';
import { Lost } from '../App';
import { api, device, memo } from '../backend';
import { report, sentenceOf } from '../errors';
import { linkTo } from '../route';
import { Tag } from './Tag';
import '../style/vote.css';

/** On everybody else's phone: a name, three answers, and later who was right. Nothing here gives the answer away early. */
export default function VotePage({ code }: { code: string }) {
  const board = useQuery(api.votes.board, { code });
  const put = useMutation(api.votes.put), sit = useMutation(api.votes.sit);
  const [name, setName] = useState(memo.get('name') ?? '');
  const [mine, setMine] = useState<number | null>(() => {
    const kept = memo.get(`vote:${code}`);
    return kept === null ? null : Number(kept);
  });
  const [sent, setSent] = useState<string | null>(null);
  useEffect(() => void (document.title = 'Your guess. Object Lesson'), []);
  const mark = board?.mark;
  const round = mark === 'before' ? 'before' as const : 'during' as const;
  const vote = async (choice: number, called = name) => {
    setMine(choice);
    memo.set(`vote:${code}`, String(choice));
    memo.set('name', called.trim());
    try {
      setSent((await put({ code, voter: device, name: called, round, choice })) ? null : 'Too late, the film goes on.');
    } catch (error) {
      report(error);
      setSent(sentenceOf(error, 'Your guess did not get through. Tap it again.'));
    }
  };
  // The screen counts who is here, and the film waits a little for them.
  const early = mark === 'before' || mark === 'guess';
  useEffect(() => void (early && sit({ code, voter: device }).catch(report)), [early, code]);
  // A guess from the dressing room counts for the vote too, without a second tap.
  useEffect(() => {
    if (mark === 'guess' && mine !== null) void vote(mine);
  }, [mark]);

  if (board === undefined) return <main className="page velvet" aria-busy="true"><p className="show-wait">Finding your seat</p></main>;
  if (board === null) return <Lost say="I do not know this show. Look at the code again." />;
  const { right, ask, choices, votes } = board;
  const closed = mark === 'voted', over = right !== null, won = over && mine === right;
  const seen = votes.filter((v) => v.round === round || (over && v.round === 'during'));
  return (
    <main className={`page velvet vote ${over && mine !== null ? (won ? 'won' : 'lost') : ''}`}>
      <header className="bar"><a className="logo" {...linkTo('/')}>Object Lesson</a></header>
      <div className="wrap">
        <p className="cray vote-question">{board.question}</p>
        {over ? (
          <div role="status"><h1 className="big">{mine === null ? 'The answer is out!' : won ? 'You knew it!' : 'Fooled you!'}</h1></div>
        ) : (
          <h1>{ask ?? 'The answers are still being written. Stay here.'}</h1>
        )}
        {!over && !closed && choices.length > 0 && (
          <p className="vote-name"><label htmlFor="name">Your name</label>
            <input id="name" className="field" value={name} maxLength={20} autoComplete="given-name" enterKeyHint="done" onChange={(e) => setName(e.target.value)} onBlur={() => mine !== null && void vote(mine)} />
          </p>
        )}
        <div className="vote-picks">
          {choices.map((c, i) => (
            <button key={c.text} className={`pick ${over && i === right ? 'right' : ''}`} aria-pressed={mine === i} disabled={over || closed} onClick={() => void vote(i)}>
              <b>{over && i === right ? '✓' : i + 1}</b><span>{c.text}</span>
            </button>
          ))}
        </div>
        <p role="status" className="vote-state">
          {sent ?? (over ? (mark === 'finished' ? 'The film is over. Now it is your turn to ask.' : 'Look at the big screen: it shows why.') : closed ? 'The vote is closed. Look at the big screen.' : mine !== null ? (mark === 'guess' ? 'Your name is on the screen. You can still change your mind.' : 'Good. The film stops for the vote later.') : choices.length ? 'Tap what you think.' : '')}
        </p>
        {seen.length > 0 && <p className="vote-all">{seen.map((v, i) => <Tag key={i} name={v.name} />)}</p>}
        {over && <a className="btn" {...linkTo('/')}>Ask your own table</a>}
      </div>
    </main>
  );
}
