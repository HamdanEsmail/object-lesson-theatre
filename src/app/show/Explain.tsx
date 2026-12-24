import { useMemo, useState } from 'react';

/** "Now you explain it": the steps of the mechanism, to be tapped in the right order, where there is one. */
export function Explain({ steps, ordered, known }: { steps: string[]; ordered: boolean; known(atOnce: boolean): void }) {
  const mixed = useMemo(() => mix(steps), [steps]);
  const [done, setDone] = useState<number[]>([]);
  const [wrong, setWrong] = useState<number | null>(null);
  const [slips, setSlips] = useState(0);
  const over = done.length === steps.length;
  const tap = (i: number) => {
    if (over || done.includes(i)) return;
    if (i !== done.length) {
      setWrong(i);
      return setSlips(slips + 1);
    }
    setWrong(null);
    setDone([...done, i]);
    if (done.length + 1 === steps.length) known(slips === 0);
  };
  if (!ordered) return (
    <section className="explain">
      <h2>Now you explain it</h2>
      <p>Tell it to somebody who missed the film:</p>
      <ul>{steps.map((s) => <li key={s} className="paper">{s}</li>)}</ul>
    </section>
  );
  return (
    <section className="explain">
      <h2>Now you explain it</h2>
      <p role="status">{over ? (slips ? 'That is the order. Tell it to somebody who missed the film.' : 'Right at the first try! You can explain it now.') : wrong !== null ? 'Not yet. Something has to happen before that.' : done.length ? 'And then?' : 'What happens first? Tap it.'}</p>
      <ol>
        {(over ? steps.map((_, i) => i) : mixed).map((i) => (
          <li key={i}>
            <button className={`pick ${done.includes(i) ? 'on' : ''} ${wrong === i ? 'wrong' : ''}`} aria-pressed={done.includes(i)} onClick={() => tap(i)}>
              <b>{done.includes(i) ? i + 1 : '?'}</b><span>{steps[i]}</span>
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Never already in the right order. The same steps give the same mix. */
export function mix(steps: readonly string[]): number[] {
  const order = steps.map((_, i) => i);
  if (order.length < 2) return order;
  const turn = 1 + (steps.join('').length % (order.length - 1));
  const turned = [...order.slice(turn), ...order.slice(0, turn)];
  return order.length > 2 && steps[0]!.length % 2 ? [turned[1]!, turned[0]!, ...turned.slice(2)].some((v, i) => v !== i) ? [turned[1]!, turned[0]!, ...turned.slice(2)] : turned : turned;
}
