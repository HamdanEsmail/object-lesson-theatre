// What the deploy key tells about the deployment. The key itself never leaves this process.
import { createHash } from 'node:crypto';

/** The secret was saved with %7C for the bar in it. */
export const deployKey = () => decodeURIComponent((process.env.CONVEX_DEPLOY_KEY ?? '').trim());

/** "prod:aromatic-llama-220|…" */
export function addresses() {
  const name = /^(?:prod:)?([a-z]+-[a-z]+-\d+)\|/.exec(deployKey())?.[1];
  if (!name) throw new Error('CONVEX_DEPLOY_KEY does not look like the key of a production deployment');
  return { api: `https://${name}.convex.cloud`, site: `https://${name}.convex.site` };
}

/** The code of the door before the opening. Whoever has the key can work it out again, nobody else can. */
export const doorCode = () => createHash('sha256').update(`${deployKey()}:door`).digest('hex').slice(0, 8);
