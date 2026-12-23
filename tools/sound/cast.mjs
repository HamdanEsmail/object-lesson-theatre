// Speaks the lines of casting.json with every candidate: node tools/sound/cast.mjs <folder>. What lies there already is kept.
// Costs nothing but characters of AssemblyAI (about 5,000, at most 50 calls a minute). Needs ASSEMBLYAI_API_KEY, so it runs in GitHub (casting.yml).
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const out = process.argv[2] ?? 'casting';
const MOST = 100;
const { parts } = JSON.parse(await readFile(new URL('./casting.json', import.meta.url), 'utf8'));

/** The same call as in convex/partners/voices.ts, so that we hear what the app will play. */
async function speak(text, voice) {
  for (let turn = 1; ; turn++) {
    const res = await fetch('https://tts.us.assemblyai.com/v1/speech', {
      method: 'POST',
      signal: AbortSignal.timeout(20_000),
      headers: { Authorization: process.env.ASSEMBLYAI_API_KEY ?? '', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text, voice_id: voice, model_id: 'assemblyai-tts-1-1', language: 'english', encoding: 'mp3', bit_rate: 64_000, stream: false,
      }),
    });
    if (res.ok) return { mp3: Buffer.from(await res.arrayBuffer()), ms: Number(res.headers.get('X-TTS-Audio-Duration-Ms')) };
    const why = await res.text();
    if (turn === 5 || (res.status < 500 && res.status !== 429)) throw new Error(`${res.status} ${why.slice(0, 160)}`);
    const wait = Number(/retry in (\d+) s/.exec(why)?.[1] ?? turn);
    await new Promise((go) => setTimeout(go, (wait + 1) * 1000));
  }
}

const jobs = Object.entries(parts).flatMap(([part, p]) =>
  p.try.flatMap((voice) => ['calm', 'loud'].map((how) => ({ part, voice, how, text: p[how], file: `${part}-${voice.slice(4)}-${how}.mp3` }))));
if (jobs.length > MOST) throw new Error(`${jobs.length} clips, at most ${MOST}`);

await mkdir(out, { recursive: true });
const before = existsSync(`${out}/clips.json`) ? JSON.parse(await readFile(`${out}/clips.json`, 'utf8')) : [];
for (const job of jobs) job.ms = before.find((b) => b.file === job.file && b.text === job.text && existsSync(`${out}/${b.file}`))?.ms;
const waiting = jobs.filter((job) => !job.ms);
await Promise.all([1, 2, 3].map(async () => {
  for (let job = waiting.shift(); job; job = waiting.shift()) {
    try {
      const { mp3, ms } = await speak(job.text, job.voice);
      await writeFile(`${out}/${job.file}`, mp3);
      job.ms = ms;
    } catch (e) {
      job.failed = String(e.message ?? e);
    }
  }
}));
await writeFile(`${out}/clips.json`, JSON.stringify(jobs, null, 1));
console.log(`${jobs.filter((j) => j.ms).length} of ${jobs.length} clips`);
