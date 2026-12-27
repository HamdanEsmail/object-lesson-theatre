# Object Lesson

**Photograph your table, ask any question, and your own things get up and play the answer.**

![Left: a photo of a desk with a glass of water and a phone. Right: the same glass, furious, beside the phone as a detective](docs/pictures/from-table-to-film.webp)

*"Why does a glass break but a plastic cup doesn't?" Left the photo, right a scene of the film that the app made from it. What we changed by hand in our recorded films afterwards is listed [on their page](https://aromatic-llama-220.convex.site/shows).*

A child asks something at dinner. Nobody knows, somebody guesses, a phone comes out and the moment is gone. Object Lesson keeps the moment at the table. You take one photo and ask one question. Usually 60 to 90 seconds later the teapot, the napkin and the butter dish, cut out of that very photo, get up as paper actors and play the answer as a soap opera or a detective case, with voices, music and a vote before the answer is revealed.

- **Watch one at once, no waiting:** https://aromatic-llama-220.convex.site/shows
- **See how one was made**, with its real photo, sources, script, repaired mistake and seconds: https://aromatic-llama-220.convex.site/how
- **Make your own:** https://aromatic-llama-220.convex.site/new
- **Build log:** [hackathon.md](hackathon.md)

Made for [Build Break](https://buildbreak.sh/), week 2. Convex runs all of it.

![A photo of a cheese board, then five scenes: the title card "The Way You Look Tonight", the cheese ball in tears, Sun, Earth and Moon as a paper model with a round window that shows the Moon as seen from Earth, a green bottle with the sign "Our view", and the cheese ball in the arms of the knife](docs/pictures/one-film.webp)

*"Why does the moon change its shape?" The photo and five scenes of the film. [Watch it](https://aromatic-llama-220.convex.site/s/the-way-you-look-tonight): under three minutes, with sound.*

## What happens at the table

1. **One photo, one question.** Scissors lines show which things can act. Type the question or say it.
2. **The dressing room.** The things wake up in your own photo and grumble about the question. You guess for the first time. A list shows who is working on what, with real seconds.
3. **The film.** Two and a half to three minutes, plus the time you need to vote. It is not a video: your browser plays a paper theatre live, in 3D. One scene goes inside and shows how it really works, as a paper model.
4. **The vote.** Before the answer the film stops. Everybody votes, also from other phones with a QR code, and the film waits a little for those who are still thinking.
5. **The programme.** The answer in two sentences, the facts behind it with their quotes and sources, what experts still argue about, who guessed right, the steps to put in order yourself, and an experiment for the table.

**For a class or a full living room:** every finished film, ours or yours, also plays at `/t/` and its code. Then the QR code hangs beside the stage from the start, the screen counts the phones that are here, everybody guesses before the film and votes in the middle of it, and nothing goes on until you press the button. "Print it" puts the programme on paper: question, answer, all quotes with their addresses, steps and experiment. It costs nothing, so there is no limit a day. [Try it with toast](https://aromatic-llama-220.convex.site/t/the-fall-guy).

**Without 3D graphics** (some locked-down computers and robots) the play still opens: the actors stand beside their lines in costume, and "Hear the play" speaks them with the voices of the film. Vote and programme are the same.

**For somebody who was not at the table:** "Send the answer as a short film" turns any finished film into a video of under half a minute: the table wakes up with the question, the big moment, the answer. The browser draws it picture by picture on the same paper stage and writes an ordinary MP4 with sound, upright on a phone, wide on a laptop. Nothing is uploaded, it costs nothing, and a slow phone needs longer instead of making a film that stutters ([`src/app/short/`](src/app/short), [`src/stage/short.ts`](src/stage/short.ts)).

![Four phone screens: the photo with dashed lines round eight things, the question and two kinds of film; the things waking up while one guesses; the line-up with three numbered suspects and two votes; the programme with the answer](docs/pictures/on-the-phone.webp)

*From our browser test, which plays a finished model film: photo and question, dressing room, vote, programme.*

## How a show is made

```mermaid
flowchart LR
  subgraph phone[The family's phone]
    cam[Photo and question] --> ui[App]
    ui --> stage[Paper theatre in three.js]
  end
  ui <-- live queries --> convex[(Convex)]
  convex -- names the things --> look[Claude Sonnet 5.6]
  convex -- cuts them out, empties the table --> daytona[Daytona: SAM 2.1 and LaMa]
  convex -- searches and reads --> firecrawl[Firecrawl]
  convex -- answer sheet with quotes --> sheet[Claude Sonnet 5.6]
  convex -- writes the play --> opus[Claude Opus 5.6]
  convex -- tries to prove it wrong --> check[Claude Sonnet 5.6]
  convex -- speaks and hears --> aai[AssemblyAI]
  convex -- errors, and every film as a trace of agents --> sentry[Sentry]
```

Two things make it fast. The photo is worked on while you still type. And the play is read, checked and spoken scene by scene, so the curtain rises as soon as the first scenes are ready, while the last ones are still being written, checked and spoken.

Claude does not direct everything from nothing. Every scene uses a set piece that was directed once by hand and plays with any cast: the entrance in thunder, the interrogation, the line-up. Every explanation uses one of fourteen paper models, such as a swarm, a stream, a wave or a chain that tangles. They show the mechanism, not every detail. Claude picks the pieces, casts your things, writes the lines and drives the model, all in a small language that plain code reads line by line. Whatever is not in the vocabulary is dropped, so text in a photo or on a web page can never do anything else than end up in a play.

## Who does what

| Partner | What it does here | Where | If it fails |
|---|---|---|---|
| **Convex** | Everything between the phone and the others: data, photos and voices, live updates, the order of the steps, limits, the count of the money, cleaning up, and the website itself. Components: rate limiter and static hosting | [`convex/`](convex) | nothing works |
| **Daytona** | A sandbox with our own image cuts the things out of the photo and paints the table behind them empty. Woken when somebody opens the camera page, asleep again after ten idle minutes | [`workshop/`](workshop), [`convex/workshops.ts`](convex/workshops.ts), [`convex/partners/daytona.ts`](convex/partners/daytona.ts) | our own table still plays |
| **Firecrawl** | Searches a short list of places we trust (NASA, the NHS, the Library of Congress, Britannica, Wikipedia and others) and the whole web side by side, and reads the pages from which the answer sheet quotes | [`convex/partners/firecrawl.ts`](convex/partners/firecrawl.ts), [`writer/research.ts`](writer/research.ts) | TinyFish steps in after four seconds, then Wikipedia. Nothing good found: no show |
| **AssemblyAI** | Gives every actor a voice of their own and understands spoken questions. The mood of a line, a sob or a whisper, is added in the browser ([`src/sound/`](src/sound)) | [`convex/partners/voices.ts`](convex/partners/voices.ts), [`convex/hearing.ts`](convex/hearing.ts) | captions |
| **Sentry** | Gets the errors of the backend and of the page, and every film as a trace of agents: which model answered, with how many tokens, for how much, which tool was used, how long each took, and what was thrown away although nothing had failed. Never a photo, a question or an address of a visitor; only films that we ask for ourselves carry their words | [`convex/lib/trace.ts`](convex/lib/trace.ts), [`convex/telemetry.ts`](convex/telemetry.ts), [`convex/lib/report.ts`](convex/lib/report.ts), [`src/app/errors.ts`](src/app/errors.ts) | nobody at the table notices |

One film as Sentry recorded it, a soap opera on December 24. The photo is cut out long before the play arrives, and the curtain rises while the last scenes are still being checked and spoken:

```mermaid
gantt
  dateFormat x
  axisFormat %M:%S
  section Claude
  names the things in the photo :30, 4726
  is this a question for us? :164, 1145
  answer sheet with quotes :7353, 32263
  the things grumble :20070, 26510
  writes the play :32365, 84957
  draws a paper moon :76959, 80852
  tries to prove twelve scenes wrong :77529, 88508
  section Firecrawl
  searches and reads :1179, 7304
  section Daytona
  cuts out, empties the table :4742, 19691
  section AssemblyAI
  speaks twelve scenes :76959, 89745
```

Claude (Opus 5.6, Sonnet 5.6 and Haiku 5.5) writes and checks. Every word it gets to read is in [`writer/`](writer).

## How it stays true

1. The answer comes first, as a sheet. Each statement carries a sentence from a source, and **plain code looks whether that sentence really stands on the page**. If not, the statement goes.
2. Too few facts with proof: the search goes wider and the sheet is written again. When Claude can say what is missing, Wikipedia is asked for exactly that, and only if it does not have it the web is searched again. A question with two halves ("Why does bread go hard, but biscuits go soft?") is looked up twice from the start, and if only one half can be proven, that half is played and the programme says which one stays open. Still not enough: no show, and it says why.
3. A second Claude tries to prove each scene wrong before it goes on stage. What fails is written again; what fails again is left out, unless it is only a joke or a quarrel without a claim. The title and the introductions of the actors are only checked by plain code.
4. The words of the answer may not appear before the vote. Code checks that too.
5. Where good sources disagree or we made something simpler, the programme says so.

Questions about illness or grief get a quiet film without jokes and without a vote. Dangerous ones are declined kindly. People in a photo never act.

## What we measured

**Is it good, and is it true?** Five times we took ten new photos of strangers' tables and ten new questions, let the chain make ten plays as it was that day, and edited no play by hand. Two strict judges (fresh Claude agents, not people) saw stills and all texts, heard nothing, and said for each one whether they would show it exactly as it is. From the third round on another one looked only for mistakes. The bar was six of ten from each judge and nothing wrong. All plays, verdicts and facts of the last round: [`eval/round-5`](eval/round-5/README.md).

| Round | A teacher | A film critic | Found wrong |
|---|---|---|---|
| 1, before the app existed | 6 of 10 | 4 of 10 | not counted |
| 2, before the app existed | 6 | 5 | not counted |
| 3 | 4 | 3 | 8 statements |
| 4 | 4 | 4 | 6 statements |
| 5 | 7 | 4 | no spoken line, 4 pictures |

So the bar is missed: the critic is not convinced yet. The commonest complaint is an ending that goes on explaining. The four wrong pictures of round 5 have been repaired since, among them grey hair that was brown again in the last scene. Another strict critic saw nine of these films once more on the repaired stage, with the same scripts, together with the film above, and would show seven of the ten. That is no sixth round, because nothing in those scripts was new. It found no wrong explanation, but later we found two ourselves with fresh eyes, both in the films of our gallery: one said that air starts the tear gas of an onion, the other made a certainty out of an idea that hardly anybody has tested. The first is corrected, the second is gone, and code now turns down a sentence that the page itself marks with "citation needed". It still disliked films in which somebody talks about an event that nobody sees; four new moves and a rule for the writer came out of that, and no test has judged them yet. In round 5 the app also turned one question down because it found no source it trusted: why a glass breaks and a plastic cup does not. It looks up missing pieces better now, and the film above is the result.

**How long does it take?** From the question to the curtain, round 5: 62, 65, 66, 68, **72**, 73, 83, 98 and 112 seconds. The goal was 60. Three films made after that for our gallery took 80, 84 and 85. So we say "usually 60 to 90 seconds".

**What did the traces show?** Two kinds of waste that no error report knew. Two of about thirty films had written a finished play twice, because its plan had twelve scenes and the rule said eleven: 55 seconds and a third of the money for nothing. Such a small thing is now played as it is. And good questions with two halves were turned down although every search had worked. On 22 of them, 12 used while repairing and 10 fresh:

| 22 questions with two halves | Before | After |
|---|---|---|
| Answered | 17 | 22, two of them only for one half |
| Answered at the first try | 9 | 16 |
| Answer sheets thrown away | 23 | 8 |

All questions, sources and limits of this test: [`eval/two-halves`](eval/two-halves/README.md).

![Two pieces of a timeline in Sentry. Before: the researcher needs three rounds and 52 seconds. After: one round, 30 seconds](docs/pictures/traces/before-and-after.png)

*"Why does bread go hard when it gets old, but biscuits go soft?", asked at the same table before and after. [Watch the second one](https://aromatic-llama-220.convex.site/s/easy-come-easy-go).*

**What does it cost?** 19 to 43 cents of Claude per film. Everything else fits into free plans.

**Does a phone manage it?** An iPhone 16 Pro Max draws 59 pictures a second, 32 in its slowest second. A device that cannot keep up gets fewer pixels, step by step, until it can; how old phones manage we have not measured yet. `/speed` on the live site shows the numbers of yours.

**Strange input.** People in the photo, an empty table, a dark photo, nonsense, a dangerous question, an illness, a false assumption, a question about a private person, a note in the photo that gives orders, a very long question, another language, the same photo twice: all twelve got a sensible answer.

## Try it on your own computer

No keys and no accounts needed: the partners are invented, the rest is real.

```sh
npm install
npm run local   # a local Convex backend, Linux x64
npm run dev     # in a second terminal
```

A photo, any question and about twelve seconds later one of two model plays runs through the same steps, the same theatre and the same vote.

```sh
npx vitest run  # 776 unit tests
npm run e2e     # whole evenings in a browser, with other phones voting
```

To run it with real partners, copy the names of the keys from [`tools/env.mjs`](tools/env.mjs) and see [`docs/design.md`](docs/design.md), which explains every part and what the parts promise each other.

## Privacy and limits

No accounts. Photos, recordings and films are deleted after a day unless you press "Keep the film", or at once if you press "Delete photo and film", and only people with the link can open one. Two new films a day per device, about twenty a day for everybody: they cost 19 to 43 cents each and come out of one person's pocket. A part of the money is kept for the week of January 16, so that a busy start does not leave nothing for the end. When the money is used up the recorded films go on playing, votes included, and the site says so.

## Made with

Designed by Hamdan Esmail and written with an AI coding assistant. The scripts of the films are written by Claude while you wait. All voices are synthetic; none imitates a real person. Free photos, fonts and models: [docs/credits.md](docs/credits.md).
