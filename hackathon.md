# Hackathon log

- **Project:** Object Lesson
- **Event:** Build Break
- **What it does:** Photograph your table, ask any question, and your own things get up as paper actors and play the sourced answer as a film, with a vote before the reveal.
- **Live app:** https://aromatic-llama-220.convex.site
- **Repo:** https://github.com/HamdanEsmail/object-lesson-theatre
- **Frontend:** Convex static hosting
- **Convex deployment:** https://aromatic-llama-220.convex.cloud
- **Components:** @convex-dev/rate-limiter, @convex-dev/static-hosting
- **Partner stack:** convex, firecrawl, daytona, assemblyai, sentry
- **Convex features:** schema, tables, indexes, queries, mutations, actions, crons, scheduled functions, file storage, realtime queries
- **Auth:** none
- **AI models:** claude-opus-5-6, claude-sonnet-5-6, claude-haiku-5-5; SAM 2.1 and LaMa in the sandbox; AssemblyAI speech to text and text to speech
- **Started:** 2026-12-23T12:38:40Z
- **Last updated:** 2026-12-25T03:24:00Z

## Partner evidence

- **Convex:** data, photos and voices, live updates, the chain of steps, limits, cleaning up, the website (`convex/schema.ts`, `convex/shows.ts`, `convex/chain/play.ts`, `convex/crons.ts`, `convex/convex.config.ts`)
- **Firecrawl:** finds and reads the pages that the answer sheet quotes from (`convex/partners/firecrawl.ts`, `writer/research.ts`)
- **Daytona:** a sandbox with our own snapshot cuts the things out of the photo and empties the table (`convex/partners/daytona.ts`, `convex/workshops.ts`, `workshop/app.py`)
- **AssemblyAI:** speaks every line of the actors and understands spoken questions (`convex/partners/voices.ts`, `convex/hearing.ts`)
- **Sentry:** errors of the page and of the backend, and every film as a trace of agents with models, tokens, tools, cost and what was thrown away (`src/app/errors.ts`, `convex/lib/report.ts`, `convex/lib/trace.ts`, `convex/telemetry.ts`)

## Log

### 2026-12-23 - 5392241
From photo to play. A small language for screenplays with its reader and its rules (`shared/script.ts`, `shared/lint.ts`),
quotes that plain code compares with the page (`writer/quotes.ts`), paper actors in three.js (`src/stage/`), and a Daytona
snapshot that cuts things out of a photo (`workshop/`). The Convex backend runs the whole chain while the play is still
being written (`convex/chain/`), with invented partners too, so no keys are needed (`convex/partners/fake.ts`). Convex
features: schema, indexes, queries, mutations, actions, scheduled functions, crons, file storage.

### 2026-12-23 - 9b42eee
The app: photo and question, dressing room with real seconds, the film, the vote with other phones by QR code, the programme
with sources (`src/app/`). Eleven moving paper models that explain how something works (`src/stage/rigs/`). Music from one
little melody, fifty noises, a mood for every spoken line (`src/sound/`, AssemblyAI). First two tests with ten strangers'
tables each: 6 and 4, then 6 and 5 of ten films good enough for two strict judges.

### 2026-12-23 - 5968a07
Repairs after the third test (4 and 3 of ten). Two more paper models, three more places, gestures that need no words, fair
light for dark things, a second opinion on the cut-outs, a search that looks for the missing half of an answer and two
reserves behind Firecrawl. All twelve tricky inputs, from an empty table to a note that gives orders, get a sensible answer.

### 2026-12-24 - c4dc79b
After the fourth test (4 and 4, six wrong statements): models that show what their sentence says, threads that stay
tangled, foam, cheese strings, a cat that turns over. Whoever reads the pages now says which of them help, and a third
look follows when a piece is missing. Fifth test: 7 and 4 of ten, no wrong spoken line, four wrong pictures.

### 2026-12-24 - 603fdbd
The four pictures are repaired, and what happens to somebody stays until the curtain: who broke stays broken. Most actors are
introduced beside a photo of the thing on the table. Errors of the page and the backend go to Sentry. A missing piece of an
answer is looked up in Wikipedia by title. Five films that the app made play at `/shows` without waiting (`public/shows/`).

### 2026-12-24 - 93e1e5b
The front page plays twenty seconds of a real film, and one tap starts one. What a line says is seen: actors sit, stick, bite
and splash, and caffeine takes a seat (`src/stage/rigs/lock.ts`). Two new films by the live app make it seven at `/shows`, with
a list of what we changed by hand. Limits per day and per device (`.github/house.json`), "Delete photo and film", and a
timeline of every film in Sentry (`convex/telemetry.ts`). `/how` follows one film from the photo to the curtain.

### 2026-12-25 - d939e86
Finished films play for a class at `/t/`: the phones sit down by QR code, guess before the film and vote in the middle of it
(`convex/rooms.ts`). The programme prints on one sheet. All plays and verdicts of the fifth test lie in `eval/round-5/`, a film
whose answer was too sure of itself is out, and part of the money is kept for January. New: the answer as a short film to send.
The browser draws the best half minute picture by picture and writes an MP4 with sound, nothing is uploaded (`src/app/short/`).
The first visitor without 3D graphics came the same afternoon and found only words. Now the actors stand beside their lines in
costume and speak them (`src/app/show/ReadThePlay.tsx`), and the wait before it is the dressing room, not an empty page.

### 2026-12-27 - b303571
Every film is now a trace of agents in Sentry, without a word of the visitors (`convex/lib/trace.ts`). It showed two kinds of
waste. A finished play was written again because it had twelve scenes and not eleven; now it is played. And questions with two
halves were turned down although every search had worked; now each half is looked up by itself, and if only one can be proven,
that one is played. 22 such questions before and after: 17 answered, then 22 (`eval/two-halves/`).

### 2026-12-27 - 07405e9
Convex sent the trailer, the music and the photos again to every visitor, because the network in front of it only keeps files
whose names say that they never change. Now a build gives each of them such a second name (`tools/media.ts`).
