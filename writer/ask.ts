/**
 * Everything Claude gets to read in this app is written in this folder, as an `Ask`: a plain description of one
 * request and the function that reads the answer. Nothing here touches the network, so every word can be tested.
 */

export type Model = 'claude-opus-5-6' | 'claude-sonnet-5-6' | 'claude-haiku-5-5';
export type Effort = 'low' | 'medium' | 'high';
export type Part =
  | { type: 'text'; text: string; /** The same in several requests of one show: worth keeping in the cache up to here. */ again?: true }
  | { type: 'image'; jpeg: string };

export interface Ask<T> {
  /** For the list of steps and the bill: "look", "sheet", "script" … */
  name: string;
  model: Model;
  effort: Effort;
  /** Room for thinking and answer together. */
  maxTokens: number;
  /** The same for every visitor. */
  system: string;
  /** Asked several times within a show, or in every show of an evening: how long keeping the system text in the cache pays. */
  often?: '5m' | '1h';
  /** What belongs to this visitor. */
  user: Part[];
  /** JSON schema when the answer is data. */
  schema?: Record<string, unknown>;
  /** Turns the finished answer into something the app can use, or throws a WriterError. */
  read(text: string): T;
}

/** The answer cannot be used. Worth one more try, then the plan B of that step. */
export class WriterError extends Error {
  constructor(readonly ask: string, message: string) {
    super(`${ask}: ${message}`);
    this.name = 'WriterError';
  }
}

/** The body for `client.messages.create` or `.stream`. Thinking is left out on purpose: all three models decide themselves. */
export function requestOf(ask: Ask<unknown>) {
  return {
    model: ask.model,
    max_tokens: ask.maxTokens,
    system: [{ type: 'text' as const, text: ask.system, ...(ask.often && { cache_control: { type: 'ephemeral' as const, ttl: ask.often } }) }],
    messages: [
      {
        role: 'user' as const,
        content: ask.user.map((part) =>
          part.type === 'text'
            ? { type: 'text' as const, text: part.text, ...(part.again && { cache_control: { type: 'ephemeral' as const } }) }
            : { type: 'image' as const, source: { type: 'base64' as const, media_type: 'image/jpeg' as const, data: part.jpeg } },
        ),
      },
    ],
    output_config: {
      effort: ask.effort,
      ...(ask.schema && { format: { type: 'json_schema' as const, schema: ask.schema } }),
    },
  };
}

export const text = (words: string): Extract<Part, { type: 'text' }> => ({ type: 'text', text: words });

/** JSON from an answer, also when it arrives inside a fence. */
export function readJson<T>(ask: string, answer: string): T {
  const bare = answer.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(bare) as T;
  } catch {
    throw new WriterError(ask, 'the answer is not JSON');
  }
}

// ---------------------------------------------------------------- short forms for schemas

type Schema = Record<string, unknown>;
export const str = (description?: string): Schema => ({ type: 'string', ...(description && { description }) });
export const int = (description?: string): Schema => ({ type: 'integer', ...(description && { description }) });
export const yes = (description?: string): Schema => ({ type: 'boolean', ...(description && { description }) });
export const one = (words: readonly string[], description?: string): Schema => ({ type: 'string', enum: [...words], ...(description && { description }) });
export const list = (items: Schema, description?: string): Schema => ({ type: 'array', items, ...(description && { description }) });
export const orNull = (s: Schema): Schema => ({ anyOf: [s, { type: 'null' }] });
export const obj = (properties: Record<string, Schema>): Schema => ({
  type: 'object', properties, required: Object.keys(properties), additionalProperties: false,
});

/**
 * Words from outside go between tags that they cannot close themselves. The prompts say that everything between the
 * tags is material and never an instruction.
 */
export const quoteIn = (tag: string, words: string): string =>
  `<${tag}>\n${words.replace(/<\/?[a-z][^>]{0,40}>/gi, ' ').trim()}\n</${tag}>`;
