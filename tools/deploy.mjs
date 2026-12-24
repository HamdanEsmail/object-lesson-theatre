// Puts the backend and the website on the web and looks whether they answer. Runs in the workflow "Deploy".
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { ConvexHttpClient } from 'convex/browser';
import { anyApi as api } from 'convex/server';
import { addresses, deployKey } from './deployment.mjs';

const { api: url, site } = addresses();
const env = { ...process.env, CONVEX_DEPLOY_KEY: deployKey(), VITE_CONVEX_URL: url, VITE_SENTRY_DSN: process.env.SENTRY_DSN ?? '' };
const run = (what, ...args) => {
  console.log(`\n$ ${args.join(' ')}`);
  const start = Date.now();
  execFileSync(args[0], args.slice(1), { env, stdio: ['ignore', 'inherit', 'inherit'] });
  console.log(`${what}: ${((Date.now() - start) / 1000).toFixed(1)} s`);
};

run('environment', 'node', 'tools/env.mjs', process.argv[2]);
run('backend', 'npx', 'convex', 'deploy', '--yes', '--typecheck=disable'); // checked in the step before
if (existsSync('index.html')) run('building the site', 'npm', 'run', 'build');
else run('placeholder', 'node', 'tools/placeholder.mjs');
run('site', 'npx', '@convex-dev/static-hosting', 'upload'); // the key decides which deployment

const page = await fetch(site);
const house = await new ConvexHttpClient(url).query(api.house.status, { device: 'the-deployment-itself' });
console.log(`\n${site} says ${page.status}, the house is ${house.open ? 'open' : `closed: ${house.say}`}`);
if (!page.ok) process.exit(1);
