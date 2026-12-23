"""Plays, balances and packs everything: public/sound/*.mp3 and src/sound/catalogue.ts.

    python3 pack.py            all of it, about a minute (needs fluidsynth with FluidR3 GM, ffmpeg, numpy, scipy, mido)

Wave files of the same sounds are left in $OUT (default /tmp/object-lesson-sound) for measure.py and mixdown.py.
"""
import hashlib
import os
import subprocess
import warnings
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfilt

from loudness import lufs
from noises import NOISES
from synth import RATE, ends, fade, hiss
from tunes import TUNES

warnings.filterwarnings('ignore', category=wavfile.WavFileWarning)
ROOT = Path(__file__).resolve().parents[2]
PUBLIC, OUT = ROOT / 'public' / 'sound', Path(os.environ.get('OUT', '/tmp/object-lesson-sound'))
MUSIC = -20.0  # LUFS; the desk turns it down while somebody speaks
BEFORE = .25  # seconds of the round before, in front of every loop: an mp3 never begins exactly where it should
MARK = .1  # a click at the head of the noises tells the desk how much silence the decoder has put in front
FIRST, GAP = .4, .09
KBITS = '40k'


def limit(x, db):
    """Turns down what is above, softly and before it happens."""
    top = 10 ** (db / 20)
    n = int(.006 * RATE)
    gain = np.minimum(1, top / np.maximum(maximum_filter1d(np.abs(x), 2 * n + 1), 1e-9))
    return x * np.minimum(gain, uniform_filter1d(gain, n))


def room_for_voices(x):
    """No rumble, and a dip where speech is understood."""
    x = sosfilt(butter(2, 55, 'high', fs=RATE, output='sos'), x)
    return x - .26 * sosfilt(butter(1, [1300, 3600], 'band', fs=RATE, output='sos'), x)


def tune(name):
    score = TUNES[name]()
    once = score.loop()
    n = len(once)
    three = room_for_voices(np.tile(once, 3))
    three *= 10 ** ((MUSIC - lufs(three, RATE)) / 20)
    three = limit(three, -4)
    before = int(BEFORE * RATE)
    return name, three[n - before:2 * n + before], n / RATE


def noise(name):
    level, make = NOISES[name]
    x = make()
    audible = np.where(np.abs(x) > np.abs(x).max() * 10 ** (-46 / 20))[0]
    x = ends(x[:audible[-1] + 1], .0003, min(.03, len(x) / RATE / 4))
    x = x * 10 ** ((level - lufs(x, RATE)) / 20)
    # A short knock would need peaks far above the ceiling to measure as loud as a roll: six decibels are enough.
    x *= min(1, 10 ** (4.5 / 20) / np.abs(x).max())
    return limit(x, -1.5)


def encode(x, path, wav):
    wavfile.write(wav, RATE, x.astype(np.float32))
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(wav), '-ac', '1', '-ar', '32000', '-c:a', 'libmp3lame', '-b:a', KBITS,
                    '-write_xing', '1', '-map_metadata', '-1', str(path)], check=True)


def main():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    seconds, places, strip, at = {}, {}, [], FIRST
    with ProcessPoolExecutor() as pool:
        for name, x, long in pool.map(tune, TUNES):
            encode(x, PUBLIC / f'{name}.mp3', OUT / f'{name}.wav')
            seconds[name] = long
    head = np.zeros(int(FIRST * RATE))
    click = fade(hiss(.01, 800, 8000), .0002, .002)
    head[int(MARK * RATE):int(MARK * RATE) + len(click)] = click / np.abs(click).max() * .9
    strip.append(head)
    for name in NOISES:
        x = noise(name)
        wavfile.write(OUT / f'noise-{name}.wav', RATE, x.astype(np.float32))
        x = np.concatenate([x, np.zeros(int(GAP * RATE))])
        places[name] = (at, len(x) / RATE - GAP)
        at += len(x) / RATE
        strip.append(x)
    encode(np.concatenate(strip), PUBLIC / 'noises.mp3', OUT / 'noises.wav')

    files = sorted(PUBLIC.glob('*.mp3'))
    edition = hashlib.sha256(b''.join(f.read_bytes() for f in files)).hexdigest()[:8]
    lines = [
        '// Written by tools/sound/pack.py. Do not edit.',
        "import type { Noise, Tune } from './names';",
        '',
        '/** Changes with the sounds, so that no browser plays an old file. */',
        f"export const EDITION = '{edition}';",
        '/** Every tune file begins this many seconds before its first bar and ends as many after its last. */',
        f'export const BEFORE = {BEFORE};',
        '/** Second of the click at the head of noises.mp3. */',
        f'export const MARK = {MARK};',
        '/** One round, in seconds. */',
        'export const ROUND: Record<Tune, number> = {',
        *(f"  '{n}': {s:.5f}," for n, s in seconds.items()),
        '};',
        '/** Where in noises.mp3: second, length. */',
        'export const PLACE: Record<Noise, readonly [number, number]> = {',
        *(f"  '{n}': [{a:.4f}, {d:.4f}]," for n, (a, d) in places.items()),
        '};',
        '',
    ]
    (ROOT / 'src' / 'sound' / 'catalogue.ts').write_text('\n'.join(lines))
    print(f'{sum(f.stat().st_size for f in files):,} bytes in {len(files)} files, {sum(seconds.values()):.0f} s of music, {at:.0f} s of noises, edition {edition}')


if __name__ == '__main__':
    main()
