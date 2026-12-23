"""Measures a film from the mixing room: loudness, peaks, and whether a speech recogniser understands the lines over the music.

    python3 mixcheck.py film.wav [lines.json] [picture.png]
"""
import json
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from faster_whisper import WhisperModel
from scipy.io import wavfile
from scipy.signal import resample_poly

from loudness import lufs
from voicecheck import errors

path = Path(sys.argv[1])
rate, x = wavfile.read(path)
x = x / 32768
told = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr
summary = told[told.rindex('Summary'):]
whole, top = re.search(r'I:\s+(-?[\d.]+)', summary)[1], re.search(r'Peak:\s+(-?[\d.]+)', summary)[1]
mono = x.mean(axis=1)
level = np.array([lufs(mono[i:i + int(.4 * rate)], rate) for i in range(0, len(mono) - rate, rate // 5)])
said, _ = WhisperModel('small.en', device='cpu', compute_type='int8', cpu_threads=4).transcribe(resample_poly(mono, 1, 3).astype(np.float32), language='en', vad_filter=True, beam_size=5)
said = list(said)
talk = np.zeros(len(level), bool)
for s in said:
    talk[int(s.start * 5):int(s.end * 5)] = True
print(f'{path.name}: {len(x) / rate:.0f} s, {whole} LUFS, peak {top} dB, while somebody speaks {np.median(level[talk]):.1f}, between the lines {np.median(level[~talk & (level > -50)]):.1f}')
if len(sys.argv) > 2 and sys.argv[2].endswith('.json'):
    wrong, of = errors(' '.join(l['text'] for l in json.loads(Path(sys.argv[2]).read_text())), ' '.join(s.text for s in said))
    print(f'  {wrong} of {of} words not understood')
if sys.argv[-1].endswith('.png'):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt
    fig, (a, b) = plt.subplots(2, 1, figsize=(20, 7), sharex=True)
    a.plot(np.arange(len(level)) / 5, level, lw=1)
    a.fill_between(np.arange(len(level)) / 5, -45, -5, where=talk, alpha=.15)
    a.set_ylim(-45, -5)
    a.grid(alpha=.3)
    for line in Path(f'{path}.txt').read_text().splitlines():
        t, n, piece = line.split()[:3]
        a.axvline(float(t), color='r', lw=.6)
        a.text(float(t), -7, f' {piece}', fontsize=9)
    b.specgram(mono, NFFT=2048, Fs=rate, noverlap=1024, vmin=-150, vmax=-50, cmap='magma')
    b.set_ylim(0, 8000)
    plt.tight_layout()
    plt.savefig(sys.argv[-1], dpi=60)
