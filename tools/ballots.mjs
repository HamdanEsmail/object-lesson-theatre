// The ballots of the recorded films for the backend, so that other phones can vote on them. Run `node tools/ballots.mjs`
// after a change in public/shows; tools/record.mjs does so by itself.
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SHOWS = new URL('../public/shows/', import.meta.url), TO = new URL('../shared/ballots.json', import.meta.url);

/** As the audience reads it: the words of the scene in which the film stops. */
export function ballots() {
  const all = {};
  for (const film of readdirSync(SHOWS).sort()) {
    const file = new URL(`${film}/show.json`, SHOWS);
    if (!existsSync(file)) continue;
    const { view, scenes } = JSON.parse(readFileSync(file, 'utf8')), vote = scenes.find((s) => s.piece === 'guess' && s.choices?.length);
    if (vote) all[film] = { question: view.question, ask: vote.opts.ask ?? view.ask, choices: vote.choices.map((c) => c.text), right: vote.choices.findIndex((c) => c.right) };
  }
  return all;
}

export const writeBallots = () => writeFileSync(TO, `${JSON.stringify(ballots(), null, 2)}\n`);
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) writeBallots();
