"""Measures the voices of a casting, plain and in costume.

    python3 voicecheck.py <folder with clips.json> <folder with the wave files of dress.mjs> [result.json]

Pitch, how far the melody swings, tempo, loudness, whether a speech recogniser (Whisper small.en) still understands every
word, and how far the parts are apart from each other.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel
from scipy.io import wavfile
from scipy.signal import resample_poly

from loudness import lufs


def melody(x, rate):
    """Pitch every 10 ms, 0 where there is none."""
    y = resample_poly(x, 1, 4)
    r, w, out = rate / 4, int(rate / 4 * .032), []
    lags = np.arange(int(r / 700), int(r / 60))
    loud = max(np.sum(y[i:i + w] ** 2) for i in range(0, len(y) - w, w))
    for i in range(0, len(y) - w - lags[-1] - 1, int(r / 100)):
        a = y[i:i + w]
        e = np.sum(a ** 2)
        if e < loud * .002:
            out.append(0)
            continue
        q = np.array([np.dot(a, y[i + k:i + k + w]) / np.sqrt(e * np.sum(y[i + k:i + k + w] ** 2) + 1e-12) for k in lags])
        m = q.max()
        hit = next((j for j in range(1, len(q) - 1) if q[j] > .88 * m and q[j - 1] <= q[j] >= q[j + 1]), None)
        out.append(r / lags[hit] if m > .55 and hit is not None else 0)
    return np.array(out)


def words(text):
    text = re.sub(r"[^a-z' ]", ' ', text.lower().replace('’', "'").replace('neighbour', 'neighbor'))
    return text.split()


def errors(said, heard):
    """Wrong words out of all words."""
    a, b = words(said), words(heard)
    d = np.arange(len(b) + 1)
    for i, p in enumerate(a, 1):
        last, d[0] = d[0], i
        for j, q in enumerate(b, 1):
            last, d[j] = d[j], min(d[j] + 1, d[j - 1] + 1, last + (p != q))
    return int(d[-1]), len(a)


def main():
    clips = [c for c in json.loads((Path(sys.argv[1]) / 'clips.json').read_text()) if c.get('ms')]
    ears = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=4)
    out = []
    for c in clips:
        for look in ('plain', 'dressed'):
            rate, x = wavfile.read(Path(sys.argv[2]) / f"{c['file'][:-4]}-{look}.wav")
            x = x / 32768
            f = melody(x, rate)
            f = f[f > 0]
            semis = 12 * np.log2(f / np.median(f)) if len(f) else np.zeros(1)
            heard = ' '.join(s.text for s in ears.transcribe(resample_poly(np.pad(x, 4000), 2, 3).astype(np.float32), language='en', beam_size=5)[0])
            wrong, of = errors(c['text'], heard)
            spec = np.abs(np.fft.rfft(x)) ** 2
            out.append({**{k: c[k] for k in ('part', 'voice', 'how', 'text', 'file')}, 'look': look, 'seconds': round(len(x) / rate, 2),
                        'pitch': round(float(np.median(f)), 1) if len(f) else 0, 'swing': round(float(np.percentile(semis, 90) - np.percentile(semis, 10)), 1),
                        'words_per_s': round(of / (len(x) / rate), 2), 'lufs': round(lufs(x, rate), 1),
                        'bright': round(float(np.sum(spec * np.fft.rfftfreq(len(x), 1 / rate)) / np.sum(spec))), 'wrong': wrong, 'of': of, 'heard': heard.strip()})
    if len(sys.argv) > 3:
        Path(sys.argv[3]).write_text(json.dumps(out, indent=1))
    for look in ('plain', 'dressed'):
        some = [o for o in out if o['look'] == look]
        print(look, 'words wrong:', sum(o['wrong'] for o in some), 'of', sum(o['of'] for o in some), ' mean swing', round(np.mean([o['swing'] for o in some]), 1), 'semitones')


if __name__ == '__main__':
    main()
