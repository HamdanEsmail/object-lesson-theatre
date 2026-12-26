/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as chain_photo from "../chain/photo.js";
import type * as chain_play from "../chain/play.js";
import type * as chain_scene from "../chain/scene.js";
import type * as chain_show from "../chain/show.js";
import type * as cleaning from "../cleaning.js";
import type * as crons from "../crons.js";
import type * as hearing from "../hearing.js";
import type * as house from "../house.js";
import type * as lib_advance from "../lib/advance.js";
import type * as lib_calls from "../lib/calls.js";
import type * as lib_codes from "../lib/codes.js";
import type * as lib_jpeg from "../lib/jpeg.js";
import type * as lib_limits from "../lib/limits.js";
import type * as lib_money from "../lib/money.js";
import type * as lib_queue from "../lib/queue.js";
import type * as lib_report from "../lib/report.js";
import type * as lib_steps from "../lib/steps.js";
import type * as lib_tables from "../lib/tables.js";
import type * as lib_time from "../lib/time.js";
import type * as lib_trace from "../lib/trace.js";
import type * as partners_address from "../partners/address.js";
import type * as partners_claude from "../partners/claude.js";
import type * as partners_daytona from "../partners/daytona.js";
import type * as partners_fake from "../partners/fake.js";
import type * as partners_firecrawl from "../partners/firecrawl.js";
import type * as partners_index from "../partners/index.js";
import type * as partners_search from "../partners/search.js";
import type * as partners_tinyfish from "../partners/tinyfish.js";
import type * as partners_voices from "../partners/voices.js";
import type * as partners_wikipedia from "../partners/wikipedia.js";
import type * as photos from "../photos.js";
import type * as rooms from "../rooms.js";
import type * as shows from "../shows.js";
import type * as telemetry from "../telemetry.js";
import type * as votes from "../votes.js";
import type * as workshops from "../workshops.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  "chain/photo": typeof chain_photo;
  "chain/play": typeof chain_play;
  "chain/scene": typeof chain_scene;
  "chain/show": typeof chain_show;
  cleaning: typeof cleaning;
  crons: typeof crons;
  hearing: typeof hearing;
  house: typeof house;
  "lib/advance": typeof lib_advance;
  "lib/calls": typeof lib_calls;
  "lib/codes": typeof lib_codes;
  "lib/jpeg": typeof lib_jpeg;
  "lib/limits": typeof lib_limits;
  "lib/money": typeof lib_money;
  "lib/queue": typeof lib_queue;
  "lib/report": typeof lib_report;
  "lib/steps": typeof lib_steps;
  "lib/tables": typeof lib_tables;
  "lib/time": typeof lib_time;
  "lib/trace": typeof lib_trace;
  "partners/address": typeof partners_address;
  "partners/claude": typeof partners_claude;
  "partners/daytona": typeof partners_daytona;
  "partners/fake": typeof partners_fake;
  "partners/firecrawl": typeof partners_firecrawl;
  "partners/index": typeof partners_index;
  "partners/search": typeof partners_search;
  "partners/tinyfish": typeof partners_tinyfish;
  "partners/voices": typeof partners_voices;
  "partners/wikipedia": typeof partners_wikipedia;
  photos: typeof photos;
  rooms: typeof rooms;
  shows: typeof shows;
  telemetry: typeof telemetry;
  votes: typeof votes;
  workshops: typeof workshops;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
