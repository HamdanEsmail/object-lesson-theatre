import { describe, expect, test } from 'vitest';
import { bathScript, bathSheet } from '../shared/examples/bath';
import { api, internal } from './_generated/api';
import type { Call } from './lib/calls';
import { type Work, traceOf } from './lib/trace';
import { instead } from './partners/fake';
import { type Backend, DEVICE, backend, theEnd } from './test.setup';

const AT = 1_800_000_000_000;
const step = (key: string, partner: Work['partner'], from: number, to: number | null, more: Partial<Work> = {}): Work =>
  ({ key, partner, startedAt: AT + from * 1000, endedAt: to === null ? null : AT + to * 1000, micros: 0, ...more });
const call = (from: number, to: number, more: Partial<Call> = {}): Call =>
  ({ model: 'claude-opus-5-6', effort: 'low', most: 16_000, from: AT + from * 1000, to: AT + to * 1000, stop: 'end_turn', tokens: { in: 100, read: 9000, written: 0, out: 5000, thought: 4000 }, micros: 41_000, ...more });
const soap = { kind: 'soap', tone: 'playful', status: 'done', createdAt: AT, curtainAt: AT + 62_000, doneAt: AT + 95_000 } as const;
/** "agent > model or tool", as Sentry will draw it. */
const tree = ({ spans }: ReturnType<typeof traceOf>) => spans.map((s) => [spans.find((p) => p.span_id === s.parent_span_id)?.description, s.description].filter(Boolean).join(' > '));

describe('a film is one trace', () => {
  test('every agent with its models and tools, its seconds and its price', () => {
    const trace = traceOf(soap, [
      step('cut', 'Daytona', -5, 6), step('sheet', 'Claude', 9, 30, { micros: 41_000, calls: [call(9, 30)] }),
      step('voice-2', 'AssemblyAI', 50, 52, { failed: 'nobody there' }), step('check-9', 'Claude', 90, null),
    ]);
    expect(trace).toMatchObject({ transaction: 'film: soap', start_timestamp: AT / 1000 - 5, timestamp: AT / 1000 + 95, measurements: { curtain: { value: 62 } }, tags: { outcome: 'done', table: 'photo' } });
    expect(tree(trace)).toEqual(['invoke_agent Researcher', 'invoke_agent Researcher > chat claude-opus-5-6', 'execute_tool cut_out_things', 'execute_tool speak_lines']);
    expect(trace.spans.map((s) => [s.op, s.timestamp - s.start_timestamp, s.status])).toEqual([
      ['gen_ai.invoke_agent', 21, 'ok'], ['gen_ai.chat', 21, 'ok'], ['gen_ai.execute_tool', 11, 'ok'], ['gen_ai.execute_tool', 2, 'internal_error'],
    ]);
    expect(trace.contexts.trace.data).toMatchObject({ 'film.cents': 4.1, 'gen_ai.agent.name': 'Director' });
    // One conversation, and whoever works for the director hangs below the film.
    expect(new Set([trace.contexts.trace, ...trace.spans].map((s) => s.data['gen_ai.conversation.id'])).size).toBe(1);
    expect(trace.spans.filter((s) => s.op !== 'gen_ai.chat').map((s) => s.parent_span_id)).toEqual(Array(3).fill(trace.contexts.trace.span_id));
  });

  test('the researcher looks again until the answer is whole: one run with all its rounds', () => {
    const trace = traceOf(soap, [
      step('search', 'Firecrawl', 1, 8), step('sheet', 'Claude', 8, 13, { lost: 'a piece of the answer is missing', calls: [call(8, 13)] }),
      step('search-2', 'Wikipedia', 13, 14), step('sheet-2', 'Claude', 14, 30, { calls: [call(14, 30)] }),
    ]);
    expect(tree(trace)).toEqual(['invoke_agent Researcher', ...['execute_tool search_web', 'chat claude-opus-5-6', 'execute_tool look_up_articles', 'chat claude-opus-5-6'].map((s) => `invoke_agent Researcher > ${s}`)]);
    expect(trace.spans[0]).toMatchObject({ status: 'ok', data: { 'film.rounds': 2 } });
  });

  test('tokens for nothing can be counted: the call says what became of its answer, although the call itself went well', () => {
    const { spans } = traceOf(soap, [
      step('sheet', 'Claude', 8, 13, { lost: 'a piece of the answer is missing', calls: [call(8, 9, { failed: 'HTTP 529', stop: undefined }), call(10, 13)] }),
      step('sheet-2', 'Claude', 14, 30, { spared: 'only one half of the question is answered', calls: [call(14, 30)] }), step('gate', 'Claude', 0, 1, { calls: [call(0, 1)] }),
    ]);
    expect(spans.filter((s) => s.op === 'gen_ai.chat').map((s) => [s.status, s.data['film.thrown_away'], s.data['film.spared']])).toEqual([
      ['internal_error', undefined, undefined], ['ok', 'a piece of the answer is missing', undefined], ['ok', undefined, 'only one half of the question is answered'], ['ok', undefined, undefined],
    ]);
  });

  test('tokens as Sentry counts them: what came from the cache is a part of the input', () => {
    const [, chat] = traceOf(soap, [step('script-1', 'Claude', 30, 80, { calls: [call(30, 80, { first: AT + 74_000, tokens: { in: 100, read: 9000, written: 400, out: 5000, thought: 4000 } })] })]).spans;
    expect(chat!.data).toMatchObject({
      'gen_ai.usage.input_tokens': 9500, 'gen_ai.usage.cache_read.input_tokens': 9000, 'gen_ai.usage.cache_creation.input_tokens': 400, 'gen_ai.usage.output_tokens': 5000,
      'gen_ai.usage.reasoning.output_tokens': 4000, 'gen_ai.usage.total_tokens': 14_500, 'gen_ai.cost.total_tokens': 0.041, 'gen_ai.response.time_to_first_chunk': 44, 'gen_ai.response.finish_reasons': '["end_turn"]',
    });
  });

  test('a try that came to nothing is a call of its own, and the agent is only as good as its last one', () => {
    const { spans } = traceOf(soap, [step('check-3', 'Claude', 70, 80, { calls: [call(70, 71, { stop: undefined, tokens: undefined, micros: undefined, failed: 'HTTP 529' }), call(72, 80)] })]);
    expect(spans.map((s) => [s.description, s.status, s.data['error.type'], s.data['film.try']])).toEqual([
      ['invoke_agent Checker', 'ok', undefined, undefined], ['chat claude-opus-5-6', 'internal_error', 'HTTP 529', 1], ['chat claude-opus-5-6', 'ok', undefined, 2],
    ]);
  });

  test('work that was thrown away does not look like success', () => {
    const { spans } = traceOf(soap, [step('script-1', 'Claude', 30, 80, { micros: 200_000, lost: 'plan: at most 11 scenes, not 12', calls: [call(30, 80, { stop: undefined, micros: undefined, tokens: { in: 100, read: 9000, written: 0 } })] })]);
    expect(spans[0]).toMatchObject({ status: 'failed_precondition', data: { 'film.thrown_away': 'plan: at most 11 scenes, not 12', 'film.cents': 20 } });
    expect(spans[1]!.data).toMatchObject({ 'film.cut_short': true, 'gen_ai.usage.input_tokens': 9100 });
    expect(spans[1]!.data).not.toHaveProperty('gen_ai.usage.output_tokens'); // nobody has counted them
  });

  test('a second film from an old photo does not begin yesterday', () => {
    const show = { kind: 'detective', tone: 'playful', status: 'failed', problem: { kind: 'no-sources', say: 'Nothing found.' }, createdAt: AT, doneAt: AT + 9_000 } as const;
    const trace = traceOf(show, [step('cut', 'Daytona', -9000, -8990), step('gate', 'Claude', 0, 1)]);
    expect(trace.spans).toHaveLength(1);
    expect(trace).toMatchObject({ start_timestamp: AT / 1000, tags: { outcome: 'no-sources' }, contexts: { trace: { status: 'internal_error' } } });
    expect(JSON.stringify(trace)).not.toContain('Nothing found'); // nothing that a visitor has read or written
  });
});

describe('what leaves the house', () => {
  const QUESTION = 'Why do Grandma’s fingers go wrinkly?';
  async function filmOf(t: Backend, ours = false) {
    const { code } = (await t.mutation(api.shows.ask, { device: DEVICE, table: 'breakfast', question: QUESTION, kind: 'detective' })) as { code: string };
    if (ours) await t.mutation(internal.telemetry.ours, { code });
    await theEnd(t, code);
    const show = await t.run((ctx) => ctx.db.query('shows').withIndex('by_code', (q) => q.eq('code', code)).unique());
    return (await t.query(internal.telemetry.film, { show: show!._id }))!;
  }

  test('of a visitor’s film: who, when, how much, and why something was thrown away, but not a word', async () => {
    instead.script = (a: { user: unknown[] }) => (a.user.length === 3 ? bathScript.replace('TITLE: The Big Soak', 'TITLE: The Nerve') : bathScript);
    const trace = await filmOf(backend());
    const agents = new Set(trace.spans.filter((s) => s.op === 'gen_ai.invoke_agent').map((s) => s.data['gen_ai.agent.name']));
    expect(agents).toEqual(new Set(['Doorkeeper', 'Researcher', 'Comedian', 'Playwright', 'Checker']));
    expect(trace.spans.filter((s) => s.data['film.step'] === 'script-1' && s.data['film.thrown_away']).map((s) => [s.op, s.data['film.thrown_away']])).toEqual(['gen_ai.invoke_agent', 'gen_ai.chat'].map((op) => [op, 'secret: "…" in the header gives the answer away']));
    const sent = JSON.stringify(trace);
    for (const word of ['Grandma', 'wrinkly', 'nerve', 'Nerve', 'Soak', bathSheet.answer, bathSheet.facts[0]!.say, 'gen_ai.input.messages', 'gen_ai.tool.call', 'binghamton', DEVICE]) expect(sent, word).not.toContain(word);
  });

  test('of a film that we have asked for ourselves: also what was said', async () => {
    const trace = await filmOf(backend(), true), said = (agent: string) => trace.spans.filter((s) => s.op === 'gen_ai.chat' && s.data['gen_ai.agent.name'] === agent).map((s) => String(s.data['gen_ai.output.messages']));
    expect(trace.spans.find((s) => s.op === 'gen_ai.chat')!.data['gen_ai.input.messages']).toContain('Grandma');
    expect(said('Playwright')[0]).toContain('The Big Soak');
    expect(said('Checker').every((s) => s.includes('FINE'))).toBe(true);
    const search = trace.spans.find((s) => s.description === 'execute_tool search_web')!.data;
    expect([search['gen_ai.tool.call.arguments'], search['gen_ai.tool.call.result']]).toEqual([JSON.stringify({ about: QUESTION }), 'binghamton.edu, PubMed, The Scientist']);
  });

  test('of our own question that nobody could answer: what was missing', async () => {
    instead.sheet = () => ({ lacks: 'why do biscuits go soft', articles: ['Staling'] });
    const { spans, tags } = await filmOf(backend(), true);
    expect(tags.outcome).toBe('no-sources');
    expect(spans.filter((s) => s.description.startsWith('chat claude-sonnet')).map((s) => String(s.data['gen_ai.output.messages']))).toEqual(Array(3).fill(expect.stringContaining('missing: why do biscuits go soft')));
  });
});
