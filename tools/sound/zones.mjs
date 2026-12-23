// Can the second data zone of AssemblyAI help when the first one is full (50 lines a minute)? Speaks two short lines there.
//   node tools/sound/zones.mjs <file for the answers>
import { writeFile } from 'node:fs/promises';

const answers = [];
for (const [zone, voice] of [['eu', 'aai-gregorio'], ['eu', 'aai-malvina']]) {
  const began = Date.now();
  const res = await fetch(`https://tts.${zone}.assemblyai.com/v1/speech`, {
    method: 'POST',
    signal: AbortSignal.timeout(20_000),
    headers: { Authorization: process.env.ASSEMBLYAI_API_KEY ?? '', 'Content-Type': 'application/json' },
    body: JSON.stringify({ text: 'Not in my house!', voice_id: voice, model_id: 'assemblyai-tts-1-1', language: 'english', encoding: 'mp3', bit_rate: 64_000, stream: false }),
  });
  const bytes = (await res.arrayBuffer()).byteLength;
  answers.push({ zone, voice, status: res.status, bytes, ms: Date.now() - began, region: res.headers.get('X-TTS-Region'), limit: res.headers.get('X-RateLimit-Limit') });
}
await writeFile(process.argv[2], JSON.stringify(answers, null, 1));
