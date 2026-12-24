import type { Programme, Sheet } from './types';

/** What the family reads after the film. */
export function programmeOf(sheet: Sheet): Programme {
  const step = (id: string) => sheet.facts.filter((f) => f.id === id).map((f) => f.simply ?? f.say);
  return {
    answer: sheet.answer, facts: sheet.facts, sources: sheet.sources, doubt: sheet.doubt?.text ?? null, tryIt: sheet.tryIt,
    right: sheet.choices.findIndex((c) => c.right), why: sheet.choices.map((c) => c.why),
    steps: [...new Set(sheet.chain.flatMap(step))].slice(0, 4), ...(sheet.ordered === false && { ordered: false }),
  };
}
