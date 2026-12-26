import { defineSchema, defineTable } from 'convex/server';
import { type VAny, v } from 'convex/values';
import type { Grumble, Header, Paper, PinnedFact, Scene, ShowProblem, Sheet, Step, Thing } from '../shared/types';
import { call } from './lib/calls';

/** Data whose shape shared/types.ts defines. It is made and checked by our own code, never taken from a visitor. */
const ours = <T>() => v.any() as unknown as VAny<T, 'required'>;

export const kind = v.union(v.literal('soap'), v.literal('detective'));
export const mark = v.union(v.literal('before'), v.literal('guess'), v.literal('voted'), v.literal('revealed'), v.literal('finished'));
export const round = v.union(v.literal('before'), v.literal('during'), v.literal('after'));
export const photoProblem = v.union(
  v.literal('too-few-things'), v.literal('only-people'), v.literal('not-a-photo'), v.literal('closed'), v.literal('error'),
);
export const partner = ours<Step['partner']>();
export const thing = ours<Thing>();
export const sheet = ours<Sheet>();
export const header = ours<Header>();
export const scene = ours<Scene>();
export const paper = ours<Paper>();
export const pin = ours<PinnedFact>();
export const grumble = ours<Grumble>();
export const problemKind = ours<ShowProblem>();
export const clip = v.object({ beat: v.number(), file: v.id('_storage'), seconds: v.number(), voice: v.optional(v.string()) });

export default defineSchema({
  photos: defineTable({
    device: v.string(),
    file: v.id('_storage'),
    empty: v.optional(v.id('_storage')),
    /** Only with invented partners: the emptied table as a file of the website. */
    emptyPath: v.optional(v.string()),
    width: v.number(),
    height: v.number(),
    status: v.union(v.literal('cutting'), v.literal('ready'), v.literal('failed')),
    problem: v.optional(photoProblem),
    place: v.string(),
    things: v.array(thing),
    /** Ids of the things that the visitor took out of the cast. */
    dropped: v.array(v.string()),
    createdAt: v.number(),
    expiresAt: v.number(),
  })
    .index('by_expiry', ['expiresAt'])
    .index('by_file', ['file'])
    .index('by_empty', ['empty']),

  shows: defineTable({
    code: v.string(),
    device: v.string(),
    photo: v.optional(v.id('photos')),
    /** One of our own tables instead of a photo. */
    table: v.optional(v.string()),
    kind,
    /** As the visitor typed it. */
    asked: v.string(),
    question: v.string(),
    tone: v.union(v.literal('playful'), v.literal('gentle')),
    status: v.union(v.literal('reading'), v.literal('writing'), v.literal('done'), v.literal('refused'), v.literal('failed')),
    problem: v.optional(v.object({ kind: problemKind, say: v.string() })),
    mark,
    hint: v.optional(v.string()),
    /** The gate let it in: from now on the things may grumble. */
    open: v.boolean(),
    grumbling: v.boolean(),
    grumbles: v.array(grumble),
    sheet: v.optional(sheet),
    /** Ids of the things as they were when the writer started. */
    cast: v.optional(v.array(v.string())),
    header: v.optional(header),
    last: v.optional(v.number()),
    seed: v.number(),
    createdAt: v.number(),
    curtainAt: v.optional(v.number()),
    doneAt: v.optional(v.number()),
    keep: v.boolean(),
    /** We have asked for it ourselves, to look at our own work. Only then its words may be read outside of this house. */
    ours: v.optional(v.boolean()),
    expiresAt: v.number(),
  })
    .index('by_code', ['code'])
    .index('by_photo', ['photo'])
    .index('by_device', ['device'])
    .index('by_expiry', ['expiresAt']),

  /** Only scenes that are checked, drawn and spoken get in here. */
  scenes: defineTable({
    show: v.id('shows'),
    n: v.number(),
    scene,
    clips: v.array(clip),
    drawn: v.array(paper),
    pins: v.array(pin),
    skip: v.boolean(),
    at: v.number(),
  }).index('by_show', ['show', 'n']),

  /** What the builder reads afterwards: the play as it was written and what became of it. */
  drafts: defineTable({ show: v.id('shows'), what: v.string(), text: v.string() }).index('by_show', ['show']),

  steps: defineTable({
    show: v.optional(v.id('shows')),
    photo: v.optional(v.id('photos')),
    key: v.string(),
    label: v.string(),
    partner,
    startedAt: v.number(),
    endedAt: v.union(v.number(), v.null()),
    note: v.optional(v.string()),
    failed: v.optional(v.string()),
    /** Millionths of a dollar: reserved while the step runs, the real ones when it is over. */
    micros: v.number(),
    /** Every request to a model that was made for it, also the ones that came to nothing. */
    calls: v.optional(v.array(call)),
    /** Nothing failed, and still it was of no use: why it was thrown away. By our own rules, without a word of the visitor. */
    lost: v.optional(v.string()),
    /** Against a rule, and used all the same: which one. */
    spared: v.optional(v.string()),
  })
    .index('by_show', ['show'])
    .index('by_photo', ['photo']),

  /** A finished film is playing somewhere: at a table, in a class. Others vote along from their own phones. For a day. */
  rooms: defineTable({ code: v.string(), device: v.string(), film: v.string(), mark, expiresAt: v.number() })
    .index('by_code', ['code'])
    .index('by_expiry', ['expiresAt']),

  votes: defineTable({ show: v.union(v.id('shows'), v.id('rooms')), voter: v.string(), name: v.string(), round, choice: v.number() })
    .index('by_show', ['show', 'voter', 'round']),

  /** A sandbox at Daytona. While it is taken nobody else may use it. */
  workshops: defineTable({
    sandbox: v.optional(v.string()),
    snapshot: v.string(),
    takenUntil: v.number(),
    /** True while somebody warms it up for whoever comes next: then it is worth waiting for. */
    warming: v.boolean(),
    usedAt: v.number(),
  }),

  /** Claude's bill for all shows together, in millionths of a dollar. One row. */
  spend: defineTable({ spent: v.number(), reserved: v.number() }),

  /** New shows a day, for a device or for "all". */
  days: defineTable({ day: v.string(), who: v.string(), shows: v.number() }).index('by_day', ['day', 'who']),

  /** Small facts about the house: `guest:<device>` came in by the door, `traffic:<month>` bytes handed out. */
  house: defineTable({ key: v.string(), n: v.number() }).index('by_key', ['key']),
});
