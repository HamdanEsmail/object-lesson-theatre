import { v } from 'convex/values';
import { lintOpening, lintScene, lintWhole, withoutSecrets } from '../../shared/lint';
import { pinsIn } from '../../shared/pins';
import { type Problem, ScriptReader } from '../../shared/script';
import type { FilmKind, Header, Paper, Scene, Sheet } from '../../shared/types';
import { AUTOMATIC, type Voice } from '../../shared/words';
import { type ScriptWish, checkAsk, drawAsk, isLight, scriptAsk, writeScene } from '../../writer';
import { internal } from '../_generated/api';
import type { Id } from '../_generated/dataModel';
import { type ActionCtx, internalAction } from '../_generated/server';
import { InOrder, limited } from '../lib/queue';
import { expected } from '../lib/money';
import { messageOf, posted, report } from '../lib/report';
import type { Call } from '../lib/calls';
import { Closed, type Ending, Log, inTheBooks, spentOn } from '../lib/steps';
import { SECOND } from '../lib/time';
import { type Crew, crewFor } from '../partners';
import { narratorOf } from '../partners/voices';
import { closingScenes } from '../shows';
import { BLANK, isVital, judge, linesOf, papersIn, secondsOf, stops, toDraw } from './scene';

const LOST = 'Something went wrong behind the curtain. Please ask again.';
const VOICES_AT_ONCE = 4;
/** That long the audience may look at the interval curtain before the plain answer closes the play. */
const INTERVAL = 20 * SECOND;
/** The curtain waits for these scenes. Their lines are spoken while they are still being checked. */
const OPENING = 3;
/** That long we wait for a voice when there was too much to say in one minute: at first, and once the film is running. A curtain that rises later is better than a silent first act. */
const VOICE_LATE = { opening: 40 * SECOND, story: 30 * SECOND, running: 6 * SECOND };

interface Made {
  scene: Scene;
  clips: { beat: number; file: Id<'_storage'>; seconds: number; voice?: Voice }[];
  bytes: number;
  skip: boolean;
  ended: Ending[];
}

export const run = internalAction({
  args: { show: v.id('shows') },
  handler: async (ctx, { show }): Promise<void> => {
    const job = await ctx.runQuery(internal.shows.job, { show });
    if (!job) return;
    const play = new Production(ctx, show, job);
    try {
      await play.run();
    } catch (error) {
      report(error, 'making a play');
      await ctx.runMutation(internal.shows.giveUp, {
        show, kind: error instanceof Closed ? 'closed' : 'error',
        say: error instanceof Closed ? 'The money for new shows is used up. The recorded shows still play.' : LOST, why: messageOf(error),
      });
    } finally {
      await posted();
    }
  },
});

/** One play: written, checked, drawn and spoken at the same time, and let out scene by scene. */
class Production {
  private readonly log: Log;
  private readonly crew: Crew;
  private readonly sheet: Sheet;
  private readonly made = new InOrder<Promise<Made>>();
  private readonly voices = limited(VOICES_AT_ONCE);
  private readonly pictures = new Map<string, Promise<string>>();
  private readonly stop = new AbortController();
  private header: Header | null = null;
  /** The writer's scenes as they were written. */
  private written: Scene[] = [];
  private notes: { what: string; text: string }[] = [];
  /** When the audience will have seen everything that is out. Nobody waits before the curtain is up. */
  private playedUntil = Infinity;

  constructor(private ctx: ActionCtx, private show: Id<'shows'>, private job: Omit<ScriptWish, 'again'> & { kind: FilmKind }) {
    this.log = new Log(ctx, { show });
    this.crew = crewFor(ctx, job.kind);
    this.sheet = job.sheet;
  }

  async run() {
    let failure: unknown = null;
    const writing = this.write()
      .catch((error) => (failure = error))
      .finally(() => this.made.close());
    await this.letOut(() => failure);
    this.stop.abort();
    await writing;
    if (this.header) this.note('problems of the whole play', lintWhole({ header: this.header, scenes: this.written }, this.sheet).map((p) => `${p.where}: ${p.say}`).join('\n'));
    await this.ctx.runMutation(internal.shows.saveDraft, { show: this.show, drafts: this.notes });
  }

  private note(what: string, text: string) {
    if (text) this.notes.push({ what, text });
  }

  // -------------------------------------------------------------- writing

  /** The writer starts again once: when the opening breaks the rules, or when nothing usable came. */
  private async write() {
    const first = await this.draft(1).catch((error) => {
      if (error instanceof Closed) throw error;
      return report(error, 'writing the play');
    });
    if (this.header || this.stop.signal.aborted) return;
    const second = await this.draft(2, first ?? undefined);
    if (!this.header) throw new Error(`no play came out: ${second.problems.map((p) => p.say).join('; ').slice(0, 200)}`);
  }

  private async draft(round: 1 | 2, again?: { text: string; problems: Problem[] }): Promise<{ text: string; problems: Problem[] }> {
    const reader = new ScriptReader();
    const enough = new AbortController();
    this.stop.signal.addEventListener('abort', () => enough.abort());
    let pending: Problem[] = [];
    let refused: Problem[] = [];
    /** Against the rules as well, but not worth another minute of waiting. */
    let small: Problem[] = [];
    const take = (events: ReturnType<ScriptReader['push']>) => {
      for (const e of events) {
        if (refused.length) return;
        if (e.type === 'problem' && e.problem.level !== 'dropped') pending.push(e.problem);
        if (e.type === 'header') {
          const opening = lintOpening(e.header, this.sheet), problems = stops([...pending, ...opening]);
          small = opening.filter((p) => p.level === 'clumsy');
          pending = [];
          // The second version is played as long as it can be: a long title is better than no show.
          if (problems.length && (round === 1 || !e.header.cast.length || !e.header.plan.includes('truth'))) {
            refused = problems;
            enough.abort();
          } else this.open(withoutSecrets(e.header, this.sheet, this.job.kind));
        }
        if (e.type === 'scene') {
          this.queue(e.scene, pending);
          pending = [];
        }
      }
    };
    const ask = scriptAsk({ ...this.job, ...effort(), ...(again?.text && { again }) });
    const label = round === 1 ? 'Writing the play' : 'Writing the play again, better';
    const { text, whole } = await this.log.run({ key: `script-${round}`, label, partner: 'Claude', reserve: expected('script') }, () =>
      this.crew.stream(ask, (more) => take(reader.push(more)), enough.signal), () => (refused.length ? { lost: rulesOf(refused) } : small.length ? { spared: rulesOf(small) } : {}),
    );
    // A scene that was cut off in the middle is not a scene.
    if (whole) take(reader.end());
    this.note(`script ${round}`, text);
    this.note(`problems of script ${round}`, [...refused, ...small, ...reader.problems].map((p) => `${p.level}, ${p.where}: ${p.say}`).join('\n'));
    return { text, problems: refused };
  }

  private open(header: Header) {
    this.header = header;
    for (const paper of toDraw(header)) this.pictures.set(paper.id, this.draw(paper));
    this.opened = this.ctx.runMutation(internal.shows.opened, { show: this.show, header });
    this.opened.catch(() => {}); // awaited before the first scene goes out
  }
  private opened: Promise<unknown> = Promise.resolve();

  private queue(scene: Scene, problems: Problem[]) {
    const before = [...this.written];
    if (!AUTOMATIC.includes(scene.piece)) this.written.push(scene);
    this.made.put(scene.n, this.make(scene, before, problems).catch((error) => {
      report(error, `scene ${scene.n}`);
      return { scene, clips: [], bytes: 0, skip: true, ended: [] };
    }));
  }

  // -------------------------------------------------------------- one scene

  private async make(scene: Scene, before: Scene[], problems: Problem[]): Promise<Made> {
    const name = `Scene ${scene.n + 1}`;
    if (AUTOMATIC.includes(scene.piece)) return this.speak(scene, `Recording the ${scene.piece === 'title' ? 'title' : 'star cards'}`);

    let now: Scene = scene;
    let found = [...problems, ...lintScene(scene, before, this.header!, this.sheet)];
    if (scene.n <= OPENING && !found.length) for (const line of this.linesIn(scene)) void this.say(scene.n, line);
    // A quarrel or a joke is read by the small model. When it has a doubt, the better one decides.
    const light = isLight(scene, found);
    // A scene gets one repair. Those without which there is no play, or no explanation, get two.
    const chances = light || scene.piece === 'inside' || isVital(scene, this.header!, this.sheet) ? 2 : 1;
    const step = await this.log.begin({ key: `check-${scene.n}`, label: `${name}: trying to prove it wrong`, partner: 'Claude', reserve: expected('check') * chances });
    let micros: number | null = 0;
    const calls: Call[] = [], end = (more: Omit<Ending, 'step' | 'micros' | 'calls'>): Ending => ({ step, ...inTheBooks({ micros, calls }), ...more });
    for (let i = 1; i <= chances && !this.stop.signal.aborted; i++) {
      try {
        const quick = light && i === 1;
        const verdict = await this.crew.ask(checkAsk(now, before, this.header!, this.sheet, quick ? [] : found, quick));
        micros = micros === null || verdict.micros === null ? null : micros + verdict.micros;
        calls.push(...(verdict.calls ?? []));
        if (quick && !verdict.value.fine) continue;
        const judged = judge(now, verdict.value, found, before, this.header!, this.sheet);
        if (!verdict.value.fine) this.note(`scene ${scene.n}, repair ${i}${judged.scene ? '' : ', not good enough'}`, `${reasons(found)}BEFORE\n${writeScene(now)}\n\nAFTER\n${verdict.value.text}\n${judged.scene ? '' : reasons(judged.problems)}`);
        if (judged.scene) {
          return this.speak(judged.scene, `${name}: recording the voices`, end({ note: verdict.value.fine ? 'nothing to object' : 'repaired' }));
        }
        found = judged.problems;
      } catch (error) {
        report(error, `checking scene ${scene.n}`);
        const spent = spentOn(error);
        micros = micros === null || !spent || spent.micros === null ? null : micros + spent.micros;
        calls.push(...(spent?.calls ?? []));
        found = [{ level: 'broken', where: name, say: messageOf(error) }];
      }
    }
    // Nothing in it is a claim, so it can do no harm, and the story needs it.
    if (light && !this.stop.signal.aborted) return this.speak(scene, `${name}: recording the voices`, end({ note: 'left as it was' }));
    // What nobody could check does not go on stage.
    this.note(`scene ${scene.n} left out`, `${reasons(found)}${writeScene(scene)}`);
    return { scene, clips: [], bytes: 0, skip: true, ended: [end({ failed: found.map((p) => p.say).join('; ').slice(0, 300) || 'not good enough' })] };
  }

  /** All lines of a scene. A line that nobody can speak stays a caption. */
  private async speak(scene: Scene, label: string, ended?: Ending): Promise<Made> {
    const plan = { key: `voice-${scene.n}`, label, partner: 'AssemblyAI' as const };
    const step = ended ? await this.log.turn(ended, plan) : await this.log.begin(plan);
    const lines = this.linesIn(scene);
    const spoken = await Promise.all(lines.map((line) => this.say(scene.n, line)));
    const lost = spoken.filter((c) => c === 'lost').length;
    const heard = spoken.flatMap((c) => (c && c !== 'lost' ? [c] : []));
    return {
      scene, clips: heard.map(({ bytes: _, ...clip }) => clip), skip: false, bytes: heard.reduce((sum, c) => sum + c.bytes, 0),
      ended: [{ step, micros: 0, ...(lost > 0 && { note: `${lost} of ${lines.length} lines without a voice` }) }],
    };
  }

  private linesIn = (scene: Scene) => linesOf(scene, this.header!, narratorOf(this.job.kind, this.header!.cast.map((r) => r.voice)));

  /** What the checker leaves as it is does not have to be said twice. */
  private readonly said = new Map<string, Promise<(Made['clips'][number] & { bytes: number }) | 'lost' | null>>();
  private say(n: number, { beat, text, voice }: ReturnType<typeof linesOf>[number]) {
    const line = `${n} ${beat} ${voice} ${text}`;
    const clip = this.said.get(line) ?? this.voices(async () => {
      try {
        const spoken = await this.crew.speak(text, voice, this.neededBy(n));
        if (!spoken) return null;
        const file = await this.ctx.storage.store(new Blob([spoken.mp3], { type: 'audio/mpeg' }));
        return { beat, file, seconds: spoken.seconds, voice, bytes: spoken.mp3.byteLength };
      } catch (error) {
        report(error, `speaking a line of scene ${n}`);
        return 'lost';
      }
    });
    this.said.set(line, clip);
    return clip;
  }

  private neededBy(n: number): number {
    if (this.playedUntil === Infinity) return Date.now() + (n <= 2 ? VOICE_LATE.opening : VOICE_LATE.story);
    return Math.max(Date.now(), this.playedUntil) + VOICE_LATE.running;
  }

  private async draw(paper: Paper): Promise<string> {
    try {
      return await this.log.run({ key: `draw-${paper.id}`, label: `Drawing: ${this.isSafe(paper.label) ? paper.label : 'a piece of scenery'}`, partner: 'Claude', reserve: expected('draw') }, () => this.crew.ask(drawAsk(paper)));
    } catch (error) {
      report(error, 'drawing');
      return BLANK;
    }
  }
  /** The list of steps is read before the vote. */
  private isSafe = (words: string) => !this.sheet.secret.some((s) => words.toLowerCase().includes(s));

  // -------------------------------------------------------------- letting out

  /** In the order of the play, so that nothing is out yet when the plain ending has to take over. */
  private async letOut(failure: () => unknown) {
    const out: Scene[] = [];
    const drawn = new Set<string>();
    for (let n = 0; ; n++) {
      const work = await this.orInterval(this.made.take(n).then((made) => made));
      if (!work) {
        if (!out.length) throw failure() ?? new Error('the writer sent no scene');
        return this.close(out, n);
      }
      if (work.skip && (isVital(work.scene, this.header!, this.sheet) || work.scene.piece === 'end')) return this.close(out, n, work.ended);
      await this.opened;
      const papers = papersIn(work.scene, this.header!).filter((id) => this.pictures.has(id) && !drawn.has(id));
      const pictures = await Promise.all(papers.map(async (id) => ({ ...this.header!.papers.find((p) => p.id === id)!, svg: await this.pictures.get(id)! })));
      const done = work.scene.piece === 'end';
      const isOn = await this.ctx.runMutation(internal.shows.release, {
        show: this.show, done, bytes: work.bytes, ended: work.ended,
        scenes: [{ scene: work.scene, clips: work.clips, drawn: pictures, pins: pinsIn(work.scene, this.sheet), skip: work.skip }],
      });
      if (!isOn || done) return;
      papers.forEach((id) => drawn.add(id));
      out.push(work.scene);
      const length = work.skip ? 0 : secondsOf(work.scene, work.clips) * SECOND;
      this.playedUntil = Math.max(this.playedUntil === Infinity ? 0 : this.playedUntil, Date.now()) + length;
    }
  }

  /** null as well when the audience has been waiting too long. */
  private async orInterval(work: Promise<Made | null>): Promise<Made | null> {
    if (this.playedUntil === Infinity) return work;
    let clock: ReturnType<typeof setTimeout> | undefined;
    const late = new Promise<null>((done) => (clock = setTimeout(() => done(null), this.playedUntil - Date.now() + INTERVAL)));
    try {
      return await Promise.race([work, late]);
    } finally {
      clearTimeout(clock);
    }
  }

  /** The plain answer and a bow. */
  private async close(out: Scene[], from: number, ended: Ending[] = []) {
    this.stop.abort();
    this.note('plain ending', `from scene ${from} on`);
    const scenes = await Promise.all(closingScenes(this.sheet, out, from).map((s) => this.speak(s, 'Recording the plain answer')));
    await this.ctx.runMutation(internal.shows.release, {
      show: this.show, done: true, bytes: scenes.reduce((sum, s) => sum + s.bytes, 0), ended: [...ended, ...scenes.flatMap((s) => s.ended)],
      scenes: scenes.map(({ scene, clips }) => ({ scene, clips, drawn: [], pins: [], skip: false })),
    });
  }
}

/** Thinking is most of the wait before the curtain. SCRIPT_EFFORT lets us try how much of it a good play needs. */
const effort = (): Pick<ScriptWish, 'effort'> => {
  const wanted = (['low', 'medium', 'high'] as const).find((e) => e === process.env.SCRIPT_EFFORT);
  return wanted ? { effort: wanted } : {};
};

const reasons = (problems: Problem[]) => (problems.length ? `The program found:\n${problems.map((p) => `- ${p.say}`).join('\n')}\n\n` : '');
/** Which rules it were, without the words of the play that broke them. */
const rulesOf = (problems: Problem[]) => problems.map((p) => `${p.where}: ${p.say.replace(/"[^"]*"/g, '"…"')}`).join('; ').slice(0, 300);
