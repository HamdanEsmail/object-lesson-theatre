import type { FilmKind } from '../../shared/types';
import type { Voice } from '../../shared/words';
import { sleep, within } from '../lib/time';
import { address } from './address';

/**
 * Who speaks which part. The voices come from AssemblyAI's own library (assemblyai.com/docs/tts/voices), none of them
 * belongs to a famous person. For now chosen by their descriptions; the final choice is made by ear.
 */
export const VOICE_IDS: Record<Voice, string> = {
  velvet: 'aai-gregorio', // deep, warm, smooth
  noir: 'aai-montgomery', // older, deep, raspy, steady
  brass: 'aai-hoyt', // British, rich, theatrical
  reed: 'aai-ernest', // high, fast
  honey: 'aai-peter', // even, clear
  romeo: 'aai-brayden', // Irish, young, energetic
  rust: 'aai-arvid', // older, nasal, raspy
  dove: 'aai-selena', // young, warm
  silk: 'aai-kendra', // young woman with a deep, slow voice
  matron: 'aai-darla', // middle-aged, warm, rich
  crisp: 'aai-nancy', // British, crisp
  granny: 'aai-charlotte', // older, storytelling
  chirp: 'aai-lawanda', // high, deliberate
  squeak: 'aai-wallace', // high, breathy
  hush: 'aai-hipolito', // deep, slow
};

/** The narrator must not sound like one of the cast. */
export function narratorOf(kind: FilmKind, taken: Voice[]): Voice {
  const wish: Voice[] = kind === 'soap' ? ['velvet', 'granny', 'rust', 'hush'] : ['velvet', 'rust', 'hush', 'granny'];
  return wish.find((voice) => !taken.includes(voice)) ?? 'velvet';
}

export interface Spoken {
  mp3: ArrayBuffer;
  seconds: number;
}
const PATIENCE = 12_000;
const BIT_RATE = 64_000;

/** One line as mp3. assemblyai.com/docs/tts/api-reference/http-api/create-speech */
export async function speak(text: string, voice: Voice): Promise<Spoken> {
  const ask = () =>
    within(PATIENCE, 'AssemblyAI', async (signal) => {
      const res = await fetch(address('https://tts.us.assemblyai.com/v1/speech'), {
        method: 'POST',
        signal,
        headers: { Authorization: process.env.ASSEMBLYAI_API_KEY ?? '', 'Content-Type': 'application/json' },
        // stream: false sends the length of the clip along, and the stage needs it before the clip is loaded.
        body: JSON.stringify({
          text, voice_id: VOICE_IDS[voice], model_id: 'assemblyai-tts-1-1', language: 'english', encoding: 'mp3', bit_rate: BIT_RATE, stream: false,
        }),
      });
      if (!res.ok) throw new Error(`AssemblyAI says ${res.status} to a line for ${voice}`);
      const mp3 = await res.arrayBuffer();
      const ms = Number(res.headers.get('X-TTS-Audio-Duration-Ms'));
      const seconds = ms > 0 ? ms / 1000 : (mp3.byteLength * 8) / BIT_RATE;
      if (mp3.byteLength < 400 || seconds < 0.1) throw new Error('AssemblyAI sent an empty clip');
      return { mp3, seconds: Math.round(seconds * 100) / 100 };
    });
  try {
    return await ask();
  } catch {
    await sleep(600);
    return ask();
  }
}

/** A spoken question as text. assemblyai.com/docs/sync-stt */
export async function hear(audio: ArrayBuffer, type: string): Promise<string> {
  return within(15_000, 'AssemblyAI', async (signal) => {
    const body = new FormData();
    body.append('audio', new Blob([audio], { type }), 'question');
    const res = await fetch(address('https://sync.assemblyai.com/v1/transcribe'), {
      method: 'POST',
      signal,
      headers: { Authorization: process.env.ASSEMBLYAI_API_KEY ?? '', 'X-AAI-Model': 'universal-3-6-pro' },
      body,
    });
    if (!res.ok) throw new Error(`AssemblyAI says ${res.status} to a recording`);
    const { text } = (await res.json()) as { text?: unknown };
    return typeof text === 'string' ? text.trim() : '';
  });
}
