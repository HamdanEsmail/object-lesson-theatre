"""The sound of the demo film: python3 tools/demo/sound.py <folder> <public/sound>. Called by tools/demo.mjs, which writes <folder>/plan.json."""
import json, subprocess, sys, wave
from pathlib import Path
import numpy as np

folder, house = Path(sys.argv[1]), Path(sys.argv[2])
plan = json.loads((folder / 'plan.json').read_text())
SR, rate = 48_000, plan['rate']
begins = np.concatenate([[0], np.cumsum(plan['counts'])]) / rate
total = int((begins[-1] + 0.1) * SR)

def load(path, start=0.0, seconds=None):
    cut = ['-ss', f'{start:.3f}'] + (['-t', f'{seconds:.3f}'] if seconds else [])
    raw = subprocess.run(['ffmpeg', '-v', 'error', *cut, '-i', str(path), '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).copy()

def faded(x, into, out):
    a, b = min(len(x), int(into * SR)), min(len(x), int(out * SR))
    if a: x[:a] *= np.linspace(0, 1, a, dtype=np.float32)[:, None]
    if b: x[-b:] *= np.linspace(1, 0, b, dtype=np.float32)[:, None]
    return x

def add(track, x, at, gain=1.0):
    i = max(0, int(at * SR))
    x = x[:max(0, len(track) - i)]
    track[i:i + len(x)] += x * gain

def loud(x): return float(np.sqrt(np.mean(np.square(x)) + 1e-12))

# the films, with their own voices and noises: the second at which each scene begins stands beside the sound
films, noises, music = (np.zeros((total, 2), np.float32) for _ in range(3))
for n, shot in enumerate(plan['shots']):
    if 'show' in shot:
        log = (folder / f"{shot['show']}.wav.txt").read_text().splitlines()
        begin = next(float(l.split()[0]) for l in log if l.split()[2] == shot['scene'])
        add(films, faded(load(folder / f"{shot['show']}.wav", begin + 0.06 + shot['from'], shot['to'] - shot['from']), 0.03, 0.12), begins[n])
    for name, at in shot.get('noises', []):
        add(noises, load(house / 'noises.mp3', *plan['places'][name]), begins[n] + at, 0.55)

# the music goes on below everything, and makes room for whoever speaks
tunes = plan['tunes']
for i, t in enumerate(tunes):
    if not t['tune']: continue
    a, b = begins[t['shot']], begins[tunes[i + 1]['shot']] if i + 1 < len(tunes) else begins[-1]
    x = load(house / f"{t['tune']}.mp3")
    x = np.tile(x, (int(np.ceil((b - a + 0.5) * SR / len(x))), 1))[:int((b - a + 0.35) * SR)]
    add(music, faded(x * (0.09 / loud(x)) * t.get('gain', 1), 0.04, 1.2 if i + 1 == len(tunes) else 0.35), a)
step = SR // 50
heard = np.sqrt(np.mean(np.square(films[:total // step * step]).reshape(-1, step * 2), axis=1))
speaks = np.convolve((heard > 0.012).astype(np.float32), np.ones(25) / 25, 'same')
room = np.interp(np.arange(total), np.arange(len(speaks)) * step, 1 - 0.62 * np.clip(speaks * 1.6, 0, 1)).astype(np.float32)[:, None]
whole = films + noises + music * room
print(f'voices {loud(films[np.abs(films).max(1) > 0.01]):.3f}, music {loud(music):.3f}, highest {np.abs(whole).max():.2f}, {begins[-1]:.1f} s')
with wave.open(str(folder / 'raw.wav'), 'wb') as f:
    f.setnchannels(2), f.setsampwidth(2), f.setframerate(SR)
    f.writeframes((np.clip(whole / max(1, np.abs(whole).max()), -1, 1) * 32767).astype('<i2').tobytes())
# as loud as films on the web are
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(folder / 'raw.wav'), '-af', 'loudnorm=I=-15:TP=-1.5:LRA=11', '-ar', str(SR), str(folder / 'sound.wav')], check=True)
