import { useState } from 'react';
import { Mic } from './icons';
import { useMicrophone } from './useMicrophone';

const IDEAS = [
  'Why do my fingers go wrinkly in the bath?', 'Why do onions make me cry?', 'How does popcorn pop?', 'Why is the sea salty?',
  'Why do we yawn?', 'How does soap clean my hands?', 'Why does bread have holes?', 'Why is the sky blue?', 'How do planes stay up?',
  'Why does ice float?', 'Why do bubbles always go up?', 'Why do cats purr?',
];
const MOST_LETTERS = 200;

export function QuestionBox({ value, set }: { value: string; set(q: string): void }) {
  const mic = useMicrophone(set);
  const [from, setFrom] = useState(0);
  const ideas = [0, 1].map((i) => IDEAS[(from + i) % IDEAS.length]!);
  return (
    <section>
      <h2><label htmlFor="question">What do you want to know?</label></h2>
      <div className="paper ask-box">
        <textarea id="question" className="cray" rows={2} maxLength={MOST_LETTERS} value={value} placeholder={mic.state === 'on' ? 'I am listening' : 'Why…'}
          onChange={(e) => set(e.target.value.replace(/\n/g, ' '))} enterKeyHint="done"
          onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), e.currentTarget.blur())} />
        {mic.can && (
          <button type="button" className={`mic ${mic.state}`} onClick={mic.toggle} aria-label={mic.state === 'on' ? 'Stop listening' : 'Say your question'} disabled={mic.state === 'thinking'}><Mic /></button>
        )}
      </div>
      <p className="ask-mic" role="status">{mic.problem ?? (mic.state === 'on' ? 'I am listening. Tap again when you are done.' : mic.state === 'thinking' ? 'Writing down what you said.' : '')}</p>
      {!value && (
        <div className="ideas">
          <span>Or take one of these:</span>
          {ideas.map((idea) => <button type="button" key={idea} onClick={() => set(idea)}>{idea}</button>)}
          <button type="button" className="ideas-more" onClick={() => setFrom(from + 2)}>Others</button>
        </div>
      )}
    </section>
  );
}
