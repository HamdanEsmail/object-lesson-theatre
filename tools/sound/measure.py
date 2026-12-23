"""Ears for somebody who has none: measures the finished files.

    python3 measure.py

For every loop: loudness and peak of the mp3 as a browser decodes it, the seam (how far the jump from the last sample to the
first stands out from the jumps inside), and whether the six notes of "Object Lesson" are really there: the leading
instrument is played alone and its pitch is measured, note by note.
"""
import subprocess

import numpy as np

from loudness import lufs, peak
from pack import BEFORE, PUBLIC
from synth import RATE
from tunes import TUNES

WINK = {'major': (0, -1, 0, 9, 7, 5), 'minor': (0, -1, 0, 8, 7, 5)}


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-'], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.float32).astype(float)


def seam(x, seconds, bars):
    """How much the sound changes over the seam, against the other bar lines of the loop: about 1 is a bar line like any other."""
    a, n, w = round(BEFORE * RATE), round(seconds * RATE), 2048
    loop = x[a:a + n]
    twice = np.concatenate([loop, loop])
    shape = lambda i: np.log(np.abs(np.fft.rfft(twice[i:i + w] * np.hanning(w))) + 1e-3)
    change = lambda i: float(np.abs(shape(i) - shape(i - w)).mean())
    lines = [change(round(n * b / bars)) for b in range(1, bars)]
    click = np.abs(np.diff(twice[n - 64:n + 64])).max() / (np.abs(np.diff(loop)).max() + 1e-9)
    return change(n) / np.quantile(lines, .75), click


def pitch_at(x, t, d):
    """The pitch of a single voice as a MIDI number, by autocorrelation."""
    w = x[int((t + d * .5) * RATE):][:int(max(.09, min(.25, d * .4)) * RATE)]
    w = w * np.hanning(len(w))
    size = 2 ** int(np.ceil(np.log2(len(w) * 2)))
    auto = lambda y: np.fft.irfft(np.abs(np.fft.rfft(y, size)) ** 2)
    lags = np.arange(RATE // 1900, min(len(w) // 2, RATE // 90))
    q = auto(w)[lags] / np.maximum(auto(np.hanning(len(w)))[lags], 1e-9)
    best = next(i for i in range(1, len(q) - 1) if q[i] > .86 * q.max() and q[i - 1] <= q[i] >= q[i + 1])
    return 69 + 12 * np.log2(RATE / lags[best] / 440)


def wink(score):
    """The intervals of the first six notes of the leading voice, measured."""
    alone = score.loop([score.lead])
    first = {}
    for beat, beats, *_ in sorted(score.notes[score.lead])[:6]:
        first[beat] = beats
    heard = [pitch_at(alone, score._swung(b) * 60 / score.bpm, d * 60 / score.bpm) for b, d in first.items()]
    return [p - heard[0] for p in heard]


def main():
    print(f'{"":14}{"seconds":>8}{"LUFS":>8}{"peak":>7}{"seam":>7}{"click":>7}  the six notes, in semitones from the first')
    for name, make in TUNES.items():
        score, x = make(), decode(PUBLIC / f'{name}.mp3')
        loop = x[round(BEFORE * RATE):][:round(score.seconds * RATE)]
        smooth, click = seam(x, score.seconds, score.bars)
        steps = wink(score)
        # An octave too low is a slip of the listener: the strings of a piano ring together.
        right = any(all(abs((a - b + 6) % 12 - 6) < .6 for a, b in zip(steps, w)) for w in WINK.values())
        print(f'{name:14}{score.seconds:8.1f}{lufs(loop, RATE):8.1f}{peak(loop):7.1f}{smooth:7.2f}{click:7.2f}  {" ".join(f"{s:+.1f}" for s in steps)}  {"yes" if right else "NO"}')
    x = decode(PUBLIC / 'noises.mp3')
    print(f'noises: peak {peak(x):.1f} dB')


if __name__ == '__main__':
    main()
