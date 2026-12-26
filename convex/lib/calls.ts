import { type Infer, v } from 'convex/values';

/** One request to a model, as somebody who was not there wants to know it: who was asked, how long it took, what went in and out. Never a word of it. */
export const call = v.object({
  model: v.string(),
  /** The model that answered, and the number of its answer: with that one can ask at the provider. */
  by: v.optional(v.string()),
  id: v.optional(v.string()),
  effort: v.string(),
  /** Room for thinking and answer together. */
  most: v.number(),
  from: v.number(),
  /** The first word of the answer. Until then the model has been reading and thinking. */
  first: v.optional(v.number()),
  to: v.number(),
  /** `in` is what was neither read from the cache nor written to it. No `out`: the answer was cut short, and nobody has counted. */
  tokens: v.optional(v.object({ in: v.number(), read: v.number(), written: v.number(), out: v.optional(v.number()), thought: v.optional(v.number()) })),
  /** Millionths of a dollar, as on the bill. */
  micros: v.optional(v.number()),
  stop: v.optional(v.string()),
  failed: v.optional(v.string()),
});
export type Call = Infer<typeof call>;
