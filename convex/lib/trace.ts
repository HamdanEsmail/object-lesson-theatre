import type { Doc } from '../_generated/dataModel';
import type { Call } from './calls';
import { MICROS_A_CENT } from './money';
import { hex } from './report';
import { SECOND } from './time';

/**
 * A film as Sentry draws it: a company of agents, each with its calls to a model and its tools. The names of the attributes are
 * those of docs.sentry.io/platforms/javascript/guides/node/agent-tracing/manual-instrumentation. No SDK does this for us, because a
 * film runs through many short functions of the backend. The steps are written down in the database anyway, for the dressing
 * room, and when the film is over they are one finished trace.
 */

export type Film = Pick<Doc<'shows'>, 'kind' | 'tone' | 'status' | 'problem' | 'table' | 'createdAt' | 'curtainAt' | 'doneAt'>;
export type Work = Pick<Doc<'steps'>, 'key' | 'partner' | 'startedAt' | 'endedAt' | 'failed' | 'micros' | 'calls' | 'lost' | 'spared' | 'note'>;
/** What was said in a step. Only for films that we have asked for ourselves, never for those of a visitor. */
export type Words = (step: Work) => { asked: string; said: string } | null;

type Data = Record<string, string | number | boolean>;

const PIPELINE = 'Object Lesson';
/** It is no model: a plain program that gives everybody their cue. */
const DIRECTOR = 'Director';
/** By the first word of a step's key. Whoever is not in here is a tool of the director. */
const AGENTS: Record<string, string> = {
  look: 'Scout', glance: 'Scout', gate: 'Doorkeeper', search: 'Researcher', sheet: 'Researcher', grumble: 'Comedian', script: 'Playwright', check: 'Checker', draw: 'Illustrator',
};
const TOOLS: Record<string, { name: string; about: string }> = {
  search: { name: 'search_web', about: 'Finds pages about the question and reads the best of them' },
  articles: { name: 'look_up_articles', about: 'Reads articles of the encyclopedia whose titles are known' },
  cut: { name: 'cut_out_things', about: 'Cuts the things out of the photo in a sandbox and empties the table' },
  voice: { name: 'speak_lines', about: 'Speaks all lines of one scene' },
};
/** They go on until it is done, so all their steps are one run. Everybody else is called for one thing and leaves again. */
const LOOPS = ['Researcher'];

const wordOf = (s: Work) => s.key.split('-')[0]!;
const toolOf = (s: Work) => TOOLS[s.partner === 'Wikipedia' ? 'articles' : wordOf(s)];
const centsOf = (all: Work[]) => Math.round((all.reduce((sum, s) => sum + s.micros, 0) / MICROS_A_CENT) * 100) / 100;
const statusOf = (s: { failed?: unknown; lost?: unknown }) => (s.failed ? 'internal_error' : s.lost ? 'failed_precondition' : 'ok');

/** develop.sentry.dev/sdk/foundations/transport/event-payloads/transaction */
export function traceOf(show: Film, steps: Work[], words: Words = () => null) {
  const trace_id = hex(32), film = hex(16), talk = trace_id.slice(0, 12), end = show.doneAt ?? show.createdAt;
  // The photo may be older than the question: a second film from the same table does not wait for the scissors again.
  const done = steps.filter((s) => s.endedAt !== null && s.startedAt >= show.createdAt - 120 * SECOND);
  const all = { 'gen_ai.pipeline.name': PIPELINE, 'gen_ai.conversation.id': talk };
  type Span = { from: number; to: number; op: string; description: string; status?: string; data: Data };
  const spanOf = (parent_span_id: string, { from, to, status = 'ok', data, ...rest }: Span) => ({
    trace_id, span_id: hex(16), parent_span_id, ...rest, status, start_timestamp: from / SECOND, timestamp: to / SECOND, data: { ...all, ...data } as Data,
  });
  const verdictOn = (s: Work) => ({ ...(s.lost && { 'film.thrown_away': s.lost }), ...(s.spared && { 'film.spared': s.spared }) });
  const whatBecameOf = (s: Work) => ({ 'film.step': s.key, ...(s.micros > 0 && { 'film.cents': centsOf([s]) }), ...(s.failed && { 'film.failed': true }), ...verdictOn(s) });

  const tool = (parent: string, agent: string, s: Work) => {
    const { name, about } = toolOf(s) ?? { name: s.key, about: s.partner }, said = words(s);
    return spanOf(parent, {
      from: s.startedAt, to: s.endedAt!, op: 'gen_ai.execute_tool', description: `execute_tool ${name}`, status: statusOf(s),
      data: { 'gen_ai.operation.name': 'execute_tool', 'gen_ai.agent.name': agent, 'gen_ai.tool.name': name, 'gen_ai.tool.description': about, 'film.partner': s.partner, ...whatBecameOf(s), ...(said && { 'gen_ai.tool.call.arguments': JSON.stringify({ about: said.asked }), 'gen_ai.tool.call.result': said.said }) },
    });
  };
  /** The status is that of the call. That nobody could use its answer stands beside it, so that tokens for nothing can be added up. */
  const chats = (parent: string, agent: string, s: Work) =>
    (s.calls ?? []).map((c, i, tries) => {
      const last = i === tries.length - 1, said = last ? words(s) : null;
      return spanOf(parent, {
        from: c.from, to: c.to, op: 'gen_ai.chat', description: `chat ${c.model}`, status: statusOf(c),
        data: { 'gen_ai.agent.name': agent, ...chatOf(c), 'film.step': s.key, ...(tries.length > 1 && { 'film.try': i + 1 }), ...(last && verdictOn(s)), ...(said && { 'gen_ai.input.messages': message('user', said.asked), 'gen_ai.output.messages': message('assistant', said.said) }) },
      });
    });
  const run = (agent: string, own: Work[]) => {
    const last = own.at(-1)!, only = own.length === 1 ? last : null, id = hex(16), models = own.flatMap((s) => s.calls ?? []).map((c) => c.model);
    const span = spanOf(film, {
      from: Math.min(...own.map((s) => s.startedAt)), to: Math.max(...own.map((s) => s.endedAt!)), op: 'gen_ai.invoke_agent', description: `invoke_agent ${agent}`, status: statusOf(last),
      data: { 'gen_ai.operation.name': 'invoke_agent', 'gen_ai.agent.name': agent, ...(models.length && { 'gen_ai.request.model': models.at(-1)! }), ...(only ? whatBecameOf(only) : { 'film.cents': centsOf(own), 'film.rounds': own.filter((s) => s.calls || s.partner === 'Claude').length }) },
    });
    return [{ ...span, span_id: id }, ...own.flatMap((s) => (toolOf(s) ? [tool(id, agent, s)] : chats(id, agent, s)))];
  };

  const runs = new Map<string, Work[]>(), direct: Work[] = [];
  for (const s of done) {
    const agent = AGENTS[wordOf(s)], run = agent && LOOPS.includes(agent) ? agent : s.key;
    if (agent) runs.set(run, [...(runs.get(run) ?? []), s]);
    else direct.push(s);
  }
  return {
    transaction: `film: ${show.kind}`,
    start_timestamp: Math.min(show.createdAt, ...done.map((s) => s.startedAt)) / SECOND, timestamp: Math.max(end, ...done.map((s) => s.endedAt!)) / SECOND,
    tags: { side: 'convex', kind: show.kind, tone: show.tone, outcome: show.problem?.kind ?? show.status, table: show.table ? 'ours' : 'photo' },
    contexts: {
      trace: {
        trace_id, span_id: film, op: 'gen_ai.invoke_agent', status: show.status === 'failed' ? 'internal_error' : 'ok',
        data: { ...all, 'gen_ai.operation.name': 'invoke_agent', 'gen_ai.agent.name': DIRECTOR, 'film.cents': centsOf(done) },
      },
    },
    ...(show.curtainAt && { measurements: { curtain: { value: (show.curtainAt - show.createdAt) / SECOND, unit: 'second' } } }),
    spans: [...[...runs.values()].flatMap((own) => run(AGENTS[wordOf(own[0]!)]!, own)), ...direct.map((s) => tool(film, DIRECTOR, s))],
  };
}

/** One request to a model. Sentry counts what came from the cache among the input; Anthropic's bill counts it apart. */
function chatOf(c: Call): Data {
  const { tokens: t } = c, input = t && t.in + t.read + t.written;
  return {
    'gen_ai.operation.name': 'chat', 'gen_ai.provider.name': 'anthropic', 'gen_ai.request.model': c.model, 'gen_ai.request.max_tokens': c.most, 'gen_ai.request.reasoning.level': c.effort,
    ...(c.by && { 'gen_ai.response.model': c.by }), ...(c.id && { 'gen_ai.response.id': c.id }), ...(c.stop && { 'gen_ai.response.finish_reasons': JSON.stringify([c.stop]) }),
    ...(c.first && { 'gen_ai.response.streaming': true, 'gen_ai.response.time_to_first_chunk': (c.first - c.from) / SECOND }),
    ...(t && { 'gen_ai.usage.input_tokens': input!, 'gen_ai.usage.cache_read.input_tokens': t.read, 'gen_ai.usage.cache_creation.input_tokens': t.written }),
    ...(t?.out !== undefined && { 'gen_ai.usage.output_tokens': t.out, 'gen_ai.usage.total_tokens': input! + t.out }),
    ...(t?.thought !== undefined && { 'gen_ai.usage.reasoning.output_tokens': t.thought }),
    ...(c.micros !== undefined && { 'gen_ai.cost.total_tokens': c.micros / 1_000_000 }),
    ...(c.failed ? { 'error.type': c.failed } : !c.stop && { 'film.cut_short': true }),
  };
}

const LONGEST = 6000;
const message = (role: 'user' | 'assistant', content: string) => JSON.stringify([{ role, parts: [{ type: 'text', content: content.length > LONGEST ? `${content.slice(0, LONGEST)} …` : content }] }]);
