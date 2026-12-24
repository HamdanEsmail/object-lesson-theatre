// Copies the keys of the partners, the code of the door and the name of the workshop's snapshot into the environment of
// the Convex deployment. Prints names only. Runs in the workflow "Deploy".
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { deployKey, doorCode } from './deployment.mjs';

const KEYS = ['ANTHROPIC_API_KEY', 'FIRECRAWL_API_KEY', 'ASSEMBLYAI_API_KEY', 'DAYTONA_API_KEY'];
const values = Object.fromEntries(KEYS.map((name) => [name, (process.env[name] ?? '').trim()]));
values.DOOR = process.env.OPEN === 'yes' ? '' : doorCode();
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
