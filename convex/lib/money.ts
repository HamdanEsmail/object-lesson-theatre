import type { Model } from '../../writer';

/** Dollars for a million tokens are millionths of a dollar for one. platform.claude.com, December 2026. */
const PRICES: Record<Model, { in: number; out: number; read: number; write: number }> = {
  'claude-opus-5-6': { in: 4, out: 20, read: 0.2, write: 5 },
  'claude-sonnet-5-6': { in: 2, out: 10, read: 0.1, write: 2.5 },
  'claude-haiku-5-5': { in: 0.1, out: 0.5, read: 0.01, write: 0.125 },
};
export const MICROS_A_CENT = 10_000;

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_read_input_tokens?: number | null;
  cache_creation_input_tokens?: number | null;
  cache_creation?: { ephemeral_1h_input_tokens: number } | null;
}
export function costOf(model: Model, usage: Usage): number {
  const p = PRICES[model];
  const forAnHour = usage.cache_creation?.ephemeral_1h_input_tokens ?? 0;
  return Math.ceil(
    usage.input_tokens * p.in + usage.output_tokens * p.out +
      (usage.cache_read_input_tokens ?? 0) * p.read + ((usage.cache_creation_input_tokens ?? 0) - forAnHour) * p.write + forAnHour * p.in * 2,
  );
}

/** What a call may well cost, in cents. That much is set aside before it. */
const EXPECTED: Record<string, number> = { look: 3, glance: 0.2, gate: 0.2, grumble: 0.3, sheet: 7, script: 20, check: 2, draw: 2 };
export const expected = (ask: string): number => (EXPECTED[ask] ?? 5) * MICROS_A_CENT;
/** There has to be money for a whole show before one may start. */
export const WHOLE_SHOW = 60 * MICROS_A_CENT;

export const spendLimit = (): number => {
  const cents = Number(process.env.SPEND_LIMIT_CENTS ?? 2500);
  return (Number.isFinite(cents) ? cents : 0) * MICROS_A_CENT;
};
