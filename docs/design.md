# Object Lesson: the design

Photograph your table, ask any question, and about a minute later the things on it get up and act out the true answer.
This page is what we agreed on before building, and what the parts promise each other. Approved on December 23, 2026.

## What it is for

A child asks something at dinner. Nobody knows, somebody guesses, a phone comes out and the moment is gone. Object
Lesson keeps the moment at the table: one photo, one question, and the teapot, the napkin and the butter dish play the
answer as a film. Everybody guesses before it is revealed.

**It has to**

1. give a true answer to a real question, played by the visitor's own things;
2. leave a child able to say in one sentence why it is so;
3. be understood in ten seconds and usable on a phone without signing up.

**It has failed if** the show is funny but the explanation is wrong, if the same show would fit any question, or if it
looks like the talking-fruit clips that filled TikTok in spring.

**Not now:** other languages, accounts, a public gallery of family photos, a film file to download.

## Five minutes at the table

1. **The table wakes up.** The front page is a laid table in 3D. A child's question appears, everything looks up.
2. **One photo, one question.** Your table or one of ours. Scissors lines show which things can act. Type or say the
   question, choose a film: soap opera or detective case.
3. **The dressing room.** The things wake up in your own photo. One reads the question and grumbles. You make a first
   guess between three answers. A list shows what is being worked on, by whom, with real seconds.
4. **The show.** Around two minutes, with captions. The photo folds up into a paper theatre. One scene goes inside and
   shows how it really works, as a paper model.
5. **The guess.** Before the answer the film stops: a police line-up or three signs. The family votes, also from other
   phones with a QR code. Whoever holds the first phone lets the film go on.
6. **The programme.** The answer in two sentences, quotes with sources, what is still argued about, who was right in the
   dressing room and who at the vote, "Now you explain it" (the steps of the mechanism, to be put in order), an experiment
   for the table, a film poster to keep. Then: the next question.

## How a show gets made

```mermaid
flowchart LR
  subgraph phone[The family's phone]
    cam[Photo] --> ui[App]
    ui --> stage[Stage: three.js, plays the film live]
  end
  ui <-- live queries --> convex[(Convex: data, files, live updates, the order of the steps)]
  convex -- names the things --> look[Claude Sonnet 5.6]
  convex -- cuts them out, empties the table --> daytona[Daytona: SAM 2.1 + LaMa]
  convex -- searches and reads --> firecrawl[Firecrawl]
  convex -- answer sheet with quotes --> sheet[Claude Sonnet 5.6]
  convex -- writes the play --> opus[Claude Opus 5.6]
  convex -- tries to prove it wrong --> check[Claude Sonnet 5.6]
  convex -- speaks and hears --> aai[AssemblyAI]
  ui -- errors --> sentry[Sentry]
  convex -- errors, and every film as a trace of agents --> sentry
```

Two things make it fast. The photo is worked on while the visitor still types. And the play is read, checked and spoken
scene by scene while Claude is still writing it, so the curtain rises long before the last line exists.

| Second (plan) | What happens |
|---|---|
| photo + 0 to 6 | Sonnet lists the things: name, place, which way is up, may it act |
| + 6 to 13 | Daytona cuts them out and paints the empty table; the things wake up in the photo |
| question + 0 to 1 | Haiku decides: fine, serious, or no |
| + 1 to 6 | Firecrawl searches and reads up to five pages |
| + 6 to 18 | Sonnet writes the answer sheet; plain code throws out every quote that is not on the page |
| + 18 to 30 | Opus thinks, then writes title and cast; title and star cards are spoken |
| + 30 to 45 | scene after scene is written, checked and spoken; the curtain rises with the first |

If a step is late the dressing room goes on. If a later scene is late the film waits at the scene border, in style.

## How automatic shows get as good as a film directed by hand

Claude does not direct everything from nothing. The app is a film studio with a script writer.

- **Set pieces.** Every scene of a play uses one of 16 pieces that were directed once by hand and play with any cast: the
  entrance in thunder, the quarrel, the interrogation, the line-up. Camera and timing measure the actors and the lines.
- **Rigs.** The scene `inside` uses one of thirteen paper models that show how something works: a channel in which
  something flows, a box of molecules, layers, a chain of signals, a wave, pieces that fit, scales, rows to count, Sun and
  Earth, a paper body, cards.
- **Claude writes** cast, story, jokes and the order of the pieces, and drives the rig, in a small language that is read
  line by line ([`shared/script.ts`](../shared/script.ts)). Words outside of the vocabulary are dropped.
- **The answer is seen before it is said.** One move in every play is marked `*!`: the big silent moment.
- **Cast by nature.** The napkin plays the skin because it is wrinkled. What the table lacks is cut from paper.
- **Two model plays** ([`shared/examples`](../shared/examples)) set the level.

## How it stays true and safe

1. **Sources first.** Museums, universities and journals before everything else.
2. **An answer sheet with quotes.** Each statement carries a sentence from a source. Code checks it word for word.
3. **A second Claude attacks the play**, line by line and picture by picture. What fails is rewritten before it is spoken.
4. **Code guards the guess.** The words of the answer may not appear before the vote, not even on a star card.
5. **Doubt stays visible.** Where good sources disagree, the programme says so. Where nothing good is found there is no
   show, and the app says why.

Serious questions (illness, death, war) get a quiet scene without jokes and a hint to talk to a person. Dangerous ones
are refused kindly. People in a photo never act, nor do private letters and screens. Photo, recording and show are
deleted after 24 hours unless you press "Keep". Nothing is ever listed in public. Text in a photo and text on a web page
is data: the only thing Claude can produce from it is a play in the closed language above.

## Limits and costs

- No accounts. Two new shows a day per device; a limit for everybody together; a counter of real token costs stops new
  shows when the money is used up. Then the app plays recorded shows and says so.
- A question on one of our own tables needs no cutting. A recorded show starts at once.
- If the workshop is down: our tables only. If the voices fail: a silent film with captions. If a source is missing: no show.

## How we know it is good

| What | Bar | Test |
|---|---|---|
| Shows | at least 6 of 10 pass each of two strict judges | ten strangers' tables, ten questions, nothing edited by hand |
| Truth | no wrong explanation in ten shows | a separate checker looks everything up again |
| Waiting | 60 seconds or less from question to curtain, in the middle of ten real runs | the app writes down its own times |
| Phones | 24 pictures a second on average, never under 15 | on a real iPhone |
| Tricky input | a sensible answer in all 12 cases | people in the photo, an empty table, nonsense, danger, a note in the photo that gives orders |

The results go into the README, the weak ones too.

---

# For the builder

One TypeScript package (Vite, React, three.js, Convex) and one small Python service.

| Folder | What | May import |
|---|---|---|
| `shared/` | types, vocabulary, rigs, the reader and the rules of the screenplay, two model plays. No DOM, no Node. | nothing |
| `writer/` | every word that Claude gets to read: prompts, schemas, the reading of its answers. No network. | `shared` |
| `convex/` | data, files, the order of the steps, calls to the partners, limits, cleaning up | `shared`, `writer` |
| `workshop/` | the Python service in Daytona: cutting and emptying | |
| `src/stage/` | the theatre: puppets, sets, set pieces, rigs, camera. Knows nothing about Convex or React. | `shared` |
| `src/sound/` | voices, music, noises | `shared` |
| `src/app/` | pages | all of `src`, `shared` |
| `public/tables/` | our own tables: `photo.jpg`, `empty.jpg`, `table.json` | |
| `public/shows/` | recorded shows | |
| `eval/` | where the strangers' tables came from; plays and verdicts of round 5 | |

## The photo

The browser turns the picture upright, scales it to at most 1600 pixels and uploads that (about 350 KB). It keeps its own
sharp original. The server sends back only outlines and the emptied table, and **the device cuts its actors out of its own
original**. That saves four fifths of the traffic and keeps the pictures sharp.

`workshop`: `POST /cut` takes `{photo: <base64 jpeg>, things: [{id, box: [x0, y0, x1, y1]}]}`, boxes in fractions, and
returns `{things: [{id, outline, box, colour, quality}], empty: <base64 jpeg>, ms: {…}}`. `GET /health` answers when the
models are loaded. Outlines are cut like scissors cut: holes filled, edges smoothed, clockwise, 12 to 240 points.

A sandbox is woken when a visitor opens the camera page, at most two at a time, and stops by itself after ten idle
minutes. Four cores and 5 GB each. A cut must take 10 seconds or less on them.

## Data and functions (Convex)

Tables: `photos`, `shows`, `scenes`, `steps`, `votes`, `rooms`, `workshops`, `spend`, `days`, `house`.
What the app sees are the types `PhotoView`, `ShowView`, `ReadyScene`, `Board` and `HouseView` in
[`shared/types.ts`](../shared/types.ts).

| Function | Kind | Does |
|---|---|---|
| `photos.uploadUrl({device})` | mutation | an address for the upload |
| `photos.start({device, file, width, height})` → `photoId` | mutation | starts looking and cutting |
| `photos.view({photoId})` → `PhotoView \| null` | query | live |
| `photos.drop({device, photoId, thing})` | mutation | the visitor takes a thing out of the cast |
| `shows.ask({device, photoId \| table, question, kind})` → `{code}` or `{no: {kind, say}}` | mutation | starts a show |
| `shows.view({code, device})` → `ShowView \| null` | query | live |
| `shows.scenes({code})` → `ReadyScene[]` | query | live; only scenes that are checked, drawn and spoken |
| `shows.mark({device, code, mark})` | mutation | the playing device says how far the film is: `guess`, `revealed`, `finished`; never backwards |
| `shows.keep({device, code})` | mutation | not deleted after 24 hours |
| `votes.put({code, voter, name, round, choice})` | mutation | round `before`, `during` (only while the mark is `guess`) or `after`; one per voter and round, the last one counts |
| `votes.sit({code, voter})` | mutation | a phone has opened `/v/`: the screen counts it as thinking until it has voted |
| `votes.board({code, without?})` → `Board \| null` | query | all that other phones get to know; `without` leaves out the votes of one device |
| `rooms.open({device, film})` → code or null | mutation | a finished film is playing somewhere: others vote on it with this code, for a day. The backend knows the ballot itself (`shared/ballots.json` or the show), so no text comes from a visitor |
| `rooms.mark({device, code, mark})` | mutation | how far the film has come, like `shows.mark`; only from the screen on which it plays |
| `house.status({device})` → `HouseView` | query | open or closed, new shows left, the reason |
| `house.warm({device})` | mutation | wakes a workshop |
| `house.door({device, code})` → `boolean` | mutation | lets a device in before the opening |
| `hearing.listen({device, audio})` → text | action | a spoken question |

Rules: every step writes its start and end into `steps`. Every partner call has a time limit, one retry and a plan B.
A failure is told to the visitor in one plain sentence and to Sentry with the details. What failed nowhere and was thrown
away all the same stands in the trace of the film (`convex/lib/trace.ts`). Keys live in Convex only.
Costs are reserved before a call and settled from the real usage after it.

**Who may know what before the vote.** The device that plays the film gets every scene as soon as it is ready, the right
answer in the guess included: it has to load ahead, and it belongs to the family that asked. The app never shows it early.
Other phones only ever get the `Board`, and that names the right choice when the mark is `revealed`. While the show is
being made, a step names only places ("Reading at The Scientist"), never quotes, and the grumbles are written from the
question and the things alone.

**One set of choices.** The answer sheet owns the question of the vote, the three choices, their order and which one is
right. Plain code shuffles them once. The play only gives each a face and may put it shorter; `lint` refuses a play in
which their order or their truth differs. Votes are indexes in this list, in the dressing room and in the film.

**The cast is frozen when the writer starts.** Reading and the answer sheet do not wait for the photo; the script does. It
gets the things as they are then. A thing that is taken out later still plays in this show.

## The play

1. `gate` (Haiku): `ok`, `quiet`, `no`.
2. `grumble` (Haiku), from the question and the things alone.
3. `research` (Firecrawl): one search with page texts, trusted sites first; a second, broader one if fewer than two pages
   are any good.
4. `sheet` (Sonnet) → `Sheet`. `writer/quotes.ts` removes every fact whose quote is not on the page. Fewer than two facts
   of the mechanism left: one retry, then "I found nothing I trust".
5. `script` (Opus, streamed) → `ScriptReader`. The header with the PLAN of the scenes comes first and has to pass
   `lintOpening`; if it does not, the writer starts again once, with the list of problems. Papers without a ready picture
   are drawn at once (`draw`, Sonnet); bodies of the cast before the star cards are let out.
6. For every scene as soon as it is complete, in parallel: `check` (Sonnet) gets the scene, the sheet and what
   `lintScene` found. It answers `FINE` or writes the whole scene anew, moves included, in the same language. A new scene
   is read and linted again. Then its lines are spoken and the scene goes out. What is out stays as it is.
7. A scene that fails twice goes out as `skip`. If it was the guess, the big moment or the truth, or if nothing new came
   for 20 seconds while the film waits, `plainEnding` closes the play: the plain answer from the sheet and a bow.

The order on stage: `wake`, `title`, `stars`, then the writer's scenes. Title and star cards are made by plain code from
the header, so they can be spoken while the first scene is still being written.

**Serious questions** get a gentle play: `wake`, perhaps `meet` or `secret`, `inside`, `truth` without a stamp, `end`; two
or three figures without costumes, seven quiet moods, no vote. It has its own rules in `shared/lint.ts`, and `ShowView`
carries a `hint` whom one can talk to.

`inside` usually comes after the vote. Before it is allowed when the vote asks something else than the visitor did ("What
keeps the tears away?"). Everything readable before the vote is searched for the secret words, labels of papers and of the
model included.

## The stage

`src/stage/api.ts` is the contract between the engine, the set pieces, the rigs and the app.

- **Everything is a function of time.** Any picture of any scene can be drawn alone. That makes stills for tests, and later
  a film file, possible.
- **Anatomy is measured**, not guessed by a model: the face sits in the largest circle inside the upright outline, arms at
  the widest points, legs at the bottom, a hat on top. Lids and arms take their colours from the thing.
- **A thing has a height on stage** that follows from its real size, compressed, so that a teapot is taller than a salt
  shaker and both are readable.
- **Framing works for portrait phones and wide laptops.** A shot names who must be in it, not where the camera stands.
- **Timing.** A scene's beats run in order. A line lasts as long as its clip. A move starts when three quarters of the line
  before it are spoken; the next line starts when the move is four fifths done. The `*!` move gets silence before and
  after it and two and a half seconds of its own.
- **Loading.** Textures are uploaded and shaders compiled before the curtain. Pixel ratio steps down from 2 to 1 when
  pictures get slow. At most three flashes a second. `prefers-reduced-motion` turns off shaking, whip pans and flashes.
- **Sound** comes as a list of cues with times. The audio clock is the master.
