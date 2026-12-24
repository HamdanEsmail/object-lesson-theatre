// Copies the keys of the partners, the code of the door and the name of the workshop's snapshot into the environment of
// the Convex deployment. Prints names only. Runs in the workflow "Deploy".
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { deployKey, doorCode } from './deployment.mjs';

const KEYS = ['ANTHROPIC_API_KEY', 'FIRECRAWL_API_KEY', 'ASSEMBLYAI_API_KEY', 'DAYTONA_API_KEY'];
const values = Object.fromEntries(KEYS.map((name) => [name, (process.env[name] ?? '').trim()]));

// The rules of the house: whether everybody may make films, how many a day, when the money is used up, and how much of it
// is kept until a later day.
const house = JSON.parse(readFileSync(new URL('../.github/house.json', import.meta.url), 'utf8'));
values.DOOR = house.open === true ? '' : doorCode();
values.SHOWS_A_DEVICE = String(house.filmsADevice);
values.DAY_LIMIT = String(house.filmsADay);
values.SPEND_LIMIT_CENTS = String(house.cents);
values.RESERVE_CENTS = String(house.kept?.cents ?? 0);
values.RESERVE_UNTIL = house.kept?.until ?? 'never';
values.WORKSHOP_SNAPSHOT = JSON.parse(readFileSync(process.argv[2], 'utf8')).snapshot;

// The second librarian and the address for error reports: without them the app works too.
for (const name of ['TINYFISH_API_KEY', 'SENTRY_DSN']) if (process.env[name]?.trim()) values[name] = process.env[name].trim();

const missing = Object.keys(values).filter((name) => !values[name] && name !== 'DOOR');
if (missing.length) throw new Error(`these are empty: ${missing.join(', ')}`);
const text = Object.entries(values).map(([name, value]) => `${name}=${JSON.stringify(value)}`).join('\n');
execFileSync('npx', ['convex', 'env', 'set', '--force'], {
  input: `${text}\n`, stdio: ['pipe', 'ignore', 'inherit'], env: { ...process.env, CONVEX_DEPLOY_KEY: deployKey() },
});
console.log('set:', Object.keys(values).join(', '));
