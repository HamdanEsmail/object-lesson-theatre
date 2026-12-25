import { AudioBufferSource, BufferTarget, CanvasSource, Mp4OutputFormat, Output, canEncodeAudio, getFirstEncodableAudioCodec, getFirstEncodableVideoCodec } from 'mediabunny';
import type { Short } from '../../stage/api';
import type { Desk } from '../../sound';
import { type Words, letters, painter } from './paint';
import type { Shape } from './shape';

const VIDEO = 4_200_000, SOUND = 128_000;

/**
 * Makes the film on this device, picture by picture and not while it plays: a slow phone needs longer, but nothing ever
 * stutters. Nothing leaves the device. `on` hears how far it is, 0 to 1.
 */
export async function filmed(short: Short, stage: HTMLCanvasElement, canvas: HTMLCanvasElement, desk: Desk, words: Words, shape: Shape, fps: number, on: (done: number) => void, stop: AbortSignal): Promise<{ film: Blob; cover: string }> {
  const { width, height } = canvas;
  const [sound] = await Promise.all([desk.mix(short.score), letters()]);
  // Every phone and every chat plays H.264 with AAC. The others are for browsers that cannot write these.
  const picture = await getFirstEncodableVideoCodec(['avc', 'vp9', 'av1', 'vp8'], { width, height, bitrate: VIDEO });
  if (!picture) throw new Error('this browser cannot write films');
  const like = { numberOfChannels: 2, sampleRate: 48_000, bitrate: SOUND };
  // Older iPhones and Firefox write no AAC. Then a small encoder comes along, and only then.
  if (sound && !(await canEncodeAudio('aac', like))) await import('@mediabunny/aac-encoder').then((m) => m.registerAacEncoder(), () => {});
  const ear = sound && (await getFirstEncodableAudioCodec(['aac', 'opus'], like));
  if (sound && !ear) throw new Error('this browser cannot write sound');

  const target = new BufferTarget(), output = new Output({ format: new Mp4OutputFormat({ fastStart: 'in-memory' }), target });
  const pictures = new CanvasSource(canvas, { codec: picture, bitrate: VIDEO, keyFrameInterval: 2 });
  output.addVideoTrack(pictures, { frameRate: fps });
  const track = ear ? new AudioBufferSource({ codec: ear, bitrate: SOUND }) : null;
  if (track) output.addAudioTrack(track);
  output.setMetadataTags({ title: words.title, comment: words.question });
  await output.start();
  let cover = '';
  try {
    const paint = painter(canvas, shape, words), many = Math.round(short.score.seconds * fps);
    const heard = track && sound ? track.add(sound).then(() => track.close()) : Promise.resolve();
    let breath = performance.now(), last: HTMLCanvasElement | null = null;
    for (let i = 0; i < many; i++) {
      stop.throwIfAborted();
      const t = i / fps;
      if (t < short.seconds) paint.stage(stage, short.draw(t), t < short.asks);
      else paint.card((last ??= lastOf(short, stage)), t - short.seconds);
      if (!i) cover = canvas.toDataURL('image/jpeg', 0.8); // phones show nothing of a film before it plays
      await pictures.add(t, 1 / fps);
      if (performance.now() - breath < 40) continue;
      on(i / many); // the page is alive meanwhile
      await new Promise((go) => setTimeout(go));
      breath = performance.now();
    }
    pictures.close();
    await heard;
    await output.finalize();
  } catch (e) {
    await output.cancel().catch(() => {});
    throw e;
  }
  on(1);
  return { film: new Blob([target.buffer!], { type: 'video/mp4' }), cover };
}

/** The picture that the film ends with, kept: the canvas of the stage is empty again a moment later. */
function lastOf(short: Short, stage: HTMLCanvasElement): HTMLCanvasElement {
  const kept = document.createElement('canvas');
  Object.assign(kept, { width: stage.width, height: stage.height });
  short.draw(short.seconds);
  kept.getContext('2d')!.drawImage(stage, 0, 0);
  return kept;
}
