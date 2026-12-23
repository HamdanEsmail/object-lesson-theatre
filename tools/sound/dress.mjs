// Puts the costume of its part on every clip of a casting: node tools/sound/dress.mjs <folder with clips.json> <folder for wave files>
import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { COSTUMES, dress } from '../../src/sound/costume.ts';

const [from, to] = process.argv.slice(2);
const RATE = 24_000;
const clips = JSON.parse(await readFile(`${from}/clips.json`, 'utf8')).filter((c) => c.ms);
await mkdir(to, { recursive: true });

function wave(x) {
  const b = Buffer.alloc(44 + x.length * 2);
  b.write('RIFF', 0), b.writeUInt32LE(36 + x.length * 2, 4), b.write('WAVEfmt ', 8), b.writeUInt32LE(16, 16), b.writeUInt16LE(1, 20), b.writeUInt16LE(1, 22);
  b.writeUInt32LE(RATE, 24), b.writeUInt32LE(RATE * 2, 28), b.writeUInt16LE(2, 32), b.writeUInt16LE(16, 34), b.write('data', 36), b.writeUInt32LE(x.length * 2, 40);
  x.forEach((v, i) => b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, v)) * 32767), 44 + i * 2));
  return b;
}

let took = 0, long = 0;
for (const c of clips) {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', `${from}/${c.file}`, '-f', 'f32le', '-ac', '1', '-ar', String(RATE), '-'], { maxBuffer: 1e9 });
  const x = new Float32Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length));
  const start = performance.now();
  const y = dress(x, RATE, COSTUMES[c.part], c.how === 'loud' ? 'shocked' : 'calm');
  took += performance.now() - start;
  long += x.length / RATE;
  const name = c.file.replace('.mp3', '');
  await writeFile(`${to}/${name}-plain.wav`, wave(x));
  await writeFile(`${to}/${name}-dressed.wav`, wave(y));
}
console.log(`${clips.length} clips, ${long.toFixed(0)} s of speech dressed in ${took.toFixed(0)} ms`);
