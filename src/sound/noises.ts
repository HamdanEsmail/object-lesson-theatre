import { MARK, PLACE } from './catalogue';
import type { DeskClock } from './clock';
import type { Graph } from './graph';
import type { Library } from './load';
import type { Noise } from './names';

/** All noises lie in one file. Later than this a noise would explain nothing any more. */
const TOO_LATE = 0.18;

interface Shot {
  name: Noise;
  at: number;
  gain: GainNode | null;
  source: AudioBufferSourceNode | null;
}

export class Noises {
  private readonly shots = new Set<Shot>();
  private shift: number | null = null;
  constructor(private readonly clock: DeskClock, private readonly graph: () => Graph | null, private readonly files: Library) {}

  play(name: Noise, at: number, level: number): void {
    // Two causes for the same noise at the same moment are one noise.
    for (const s of this.shots) if (s.name === name && Math.abs(s.at - at) < 0.04) return;
    const shot: Shot = { name, at, gain: null, source: null };
    this.shots.add(shot);
    const ready = this.files.now('noises');
    if (ready) return this.sound(shot, ready, level);
    void this.files.get('noises').then((file) => this.sound(shot, file, level)).catch(() => this.shots.delete(shot));
  }

  /** What was planned does not happen; what can be heard already dies away. */
  hush(): void {
    const now = this.clock.now();
    for (const s of this.shots) {
      if (s.at > now + 0.02) {
        s.source?.stop();
        this.shots.delete(s);
      } else s.gain?.gain.setTargetAtTime(0, this.clock.toAudio(now + 0.3), 0.3);
    }
  }

  private sound(shot: Shot, file: AudioBuffer, level: number): void {
    const g = this.graph();
    if (!g || !this.shots.has(shot) || this.clock.missed(shot.at) > TOO_LATE) return void this.shots.delete(shot);
    const [from, long] = PLACE[shot.name];
    const gain = g.ctx.createGain(), source = g.ctx.createBufferSource();
    gain.gain.value = Math.min(2, level);
    gain.connect(g.noises);
    source.buffer = file;
    source.connect(gain);
    source.start(this.clock.toAudio(shot.at), from + (this.shift ??= silenceInFront(file)), long);
    source.onended = () => {
      this.shots.delete(shot);
      source.disconnect();
      gain.disconnect();
    };
    shot.gain = gain;
    shot.source = source;
  }
}

/** Some browsers leave the silence in that an mp3 begins with, others cut it off. The click at the head tells. */
export function silenceInFront(file: Pick<AudioBuffer, 'getChannelData' | 'sampleRate'>): number {
  const x = file.getChannelData(0), end = Math.min(x.length, Math.round(file.sampleRate * (MARK + 0.15)));
  let top = 0;
  for (let i = 0; i < end; i++) top = Math.max(top, Math.abs(x[i]!));
  if (top < 0.1) return 0;
  const first = x.findIndex((v) => Math.abs(v) > top * 0.5);
  return Math.max(-0.05, Math.min(0.12, first / file.sampleRate - MARK));
}
