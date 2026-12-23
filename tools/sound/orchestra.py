"""A small notation for music, played by a sampled orchestra (FluidSynth with FluidR3 GM, MIT licence).

    s = Score(bpm=126, beats=4, bars=2)
    s.play('violin', "-:1 A4:.5 G#4 A4 F5:1.5 | E5:.5 D5:1 -:2.5")

A note is <pitch>:<beats>; the length stays until the next one is given. `-` rests, `+` joins a chord, `!` accents,
`'` plays short, `~` bends into the note from below. `|` separates bars and is checked, because nobody here can hear a
bar that is too long.
"""
import random
import re
import subprocess
import tempfile
from pathlib import Path

import mido
import numpy as np
from scipy.io import wavfile

from loudness import lufs

RATE = 48000
FONT = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
TICKS = 960
LEAD = -24  # LUFS of the leading voice before mastering

PROGRAMS = dict(
    piano=0, honky=3, rhodes=4, celesta=8, glock=9, box=10, vibes=11, marimba=12, xylo=13, bells=14, organ=19, accordion=21,
    bandoneon=23, guitar=24, jazzguitar=26, bass=32, violin=40, viola=41, cello=42, tremolo=44, pizz=45, harp=46, timpani=47,
    strings=48, warm=49, choir=52, hit=55, trumpet=56, trombone=57, tuba=58, mute=59, horn=60, brass=61, sax=66, alto=65,
    oboe=68, bassoon=70, clarinet=71, piccolo=72, flute=73, whistle=78,
)
# Where they sit, 0 left to 127 right. The files are mono, but the balance of the reverb follows from it.
SUSTAINED = {'violin', 'viola', 'cello', 'strings', 'warm', 'choir', 'trumpet', 'trombone', 'tuba', 'mute', 'horn', 'brass', 'sax', 'alto',
             'oboe', 'bassoon', 'clarinet', 'flute', 'piccolo', 'organ', 'bandoneon', 'accordion', 'tremolo', 'whistle'}
VIBRATO = {'violin': 50, 'cello': 40, 'mute': 26, 'sax': 34, 'alto': 34, 'oboe': 26, 'flute': 26, 'trumpet': 14}
KITS = dict(standard=0, jazz=32, brush=40, orchestra=48)
DRUMS = dict(kick=36, rim=37, snare=38, clap=39, brush=38, tap=40, swirl=39, hat=42, pedal=44, open=46, crash=49, ride=51, bell=53, tambourine=54,
             cowbell=56, vibraslap=58, bongo=60, bongolow=61, conga=63, shaker=70, maracas=70, guiro=73, claves=75, block=76, blocklow=77, triangle=81, tick=80)
NOTE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def pitch(name):
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', name)
    if not m:
        raise ValueError(f'no note: {name}')
    return NOTE[m[1]] + m[2].count('#') - m[2].count('b') + 12 * (int(m[3]) + 1)


class Score:
    def __init__(self, bpm, bars, beats=4, swing=.5, seed=1, room=.55, wet=.55):
        self.bpm, self.bars, self.beats, self.swing, self.room, self.wet = bpm, bars, beats, swing, room, wet
        self.dice = random.Random(seed)
        self.notes = {}  # instrument -> [(beat, beats, pitch, velocity, bend)]
        self.balance = {}
        self.kit = 'standard'

    @property
    def seconds(self):
        return self.bars * self.beats * 60 / self.bpm

    def mix(self, lead, **others):
        """The balance in dB against the lead. Every instrument is measured alone, so the numbers mean what they say."""
        self.lead, self.balance = lead, {lead: 0, **{name.replace('_', '.'): db for name, db in others.items()}}

    def note(self, inst, beat, beats, p, v, bend=False):
        self.notes.setdefault(inst, []).append((beat, beats, p, v, bend))

    def play(self, inst, text, v=80, bar=1, up=0, hold=1.0, roll=0.0):
        """Plays a line from bar `bar` on. `up` octaves higher, `hold` how much of its length a note sounds."""
        t = (bar - 1) * self.beats
        beats = 1.0
        for n, part in enumerate(text.strip().strip('|').split('|')):
            start = t
            for word in part.split():
                m = re.fullmatch(r"([^:!'~]+)(?::([\d.]+))?([!'~]*)", word)
                if not m:
                    raise ValueError(f'cannot read {word!r}')
                beats = float(m[2]) if m[2] else beats
                if m[1] != '-':
                    for i, name in enumerate(m[1].split('+')):
                        self.note(inst, t + i * roll, beats * (.42 if "'" in m[3] else hold) - i * roll, pitch(name) + 12 * up,
                                  v + (18 if '!' in m[3] else 0), '~' in m[3])
                t += beats
            if '|' in text and abs(t - start - self.beats) > 1e-6:
                raise ValueError(f'{inst}: bar {bar + n} has {t - start} beats: {part}')

    def comp(self, inst, chords, pattern, v=66, bar=1):
        """One chord a bar ('D3 F3 A3', or two with a slash between them), played in a pattern: (beat, beats, what, accent).
        what: 'all', or the number of a note in the chord counted from 0, negative ones from the top."""
        for b, both in enumerate(chords):
            halves = [h.split() for h in both.split('/')]
            change = self.beats / len(halves)
            for beat, beats, what, accent in pattern:
                while beats > 0:  # what is held over a change of the chord moves along
                    half = min(len(halves) - 1, int(beat / change))
                    now = min(beats, (half + 1) * change - beat) if half < len(halves) - 1 else beats
                    for name in halves[half] if what == 'all' else [halves[half][what % len(halves[half]) if what >= 0 else what]]:
                        self.note(inst, (bar - 1 + b) * self.beats + beat, now, pitch(name), v + accent)
                    beat, beats = beat + now, beats - now

    def drum(self, name, text, v=70, step=.5, bar=1, times=1):
        """'x' hits, 'X' harder, 'o' softly, '.' rests."""
        marks = re.sub(r'[\s|]', '', text) * times
        for i, mark in enumerate(marks):
            if mark != '.':
                self.note('drums', (bar - 1) * self.beats + i * step, .2, DRUMS[name], v + {'x': 0, 'X': 20, 'o': -24}[mark])

    # ---------------------------------------------------------------- sound

    def _swung(self, beat):
        """Moves the off-beats of the eighths, as jazz does."""
        whole, part = divmod(beat, 1)
        s = self.swing
        return whole + (part / .5 * s if part < .5 else s + (part - .5) / .5 * (1 - s))

    def _track(self, inst, rounds):
        length = self.bars * self.beats
        events = []
        put = lambda beat, order, kind, ch, **k: events.append((round(max(0, beat) * TICKS), order, mido.Message(kind, channel=ch, **k)))
        ch = 9 if inst == 'drums' else 0
        put(0, 0, 'program_change', ch, program=KITS[self.kit] if inst == 'drums' else PROGRAMS[inst.split('.')[0]])
        put(0, 1, 'control_change', ch, control=91, value=int(127 * self.wet * (.35 if inst in ('drums', 'bass', 'tuba') else 1)))
        for beat, beats, p, v, bend in self.notes[inst]:
            # Nobody plays like a machine. Every round is the same, or the seam of the loop would be heard.
            late = self.dice.gauss(0, .006) * self.bpm / 60
            late = abs(late) if beat < .1 else late
            vel = int(min(127, max(8, v + self.dice.gauss(0, 3))))
            for r in range(rounds):
                a = self._swung(beat) + r * length + late
                z = max(a + .06, self._swung(beat + beats) + r * length + late * .5 - .01)
                put(a, 3, 'note_on', ch, note=p, velocity=vel)
                put(z, 2, 'note_off', ch, note=p, velocity=0)
                if inst in SUSTAINED and beats >= 1:
                    self._breathe(put, inst, ch, a, z)
                if bend:
                    for i in range(9):
                        put(a + i * .025, 3, 'pitchwheel', ch, pitch=int(-5200 * (1 - i / 8)))
        events.sort(key=lambda e: (e[0], e[1]))
        track, last = mido.MidiTrack([mido.MetaMessage('set_tempo', tempo=round(6e7 / self.bpm))]), 0
        for t, _, message in events:
            track.append(message.copy(time=t - last))
            last = t
        return track

    def _breathe(self, put, inst, ch, a, z):
        """Long notes swell and then get their vibrato; a held sample alone sounds like an organ."""
        for i in range(9):
            k = i / 8
            put(a + (z - a) * k, 4, 'control_change', ch, control=11, value=int(92 + 35 * np.sin(np.pi * min(1, k * 1.25) ** .8)))
        if inst in VIBRATO:
            put(a, 4, 'control_change', ch, control=1, value=0)
            for i in range(5):
                put(a + (z - a) * (.3 + .1 * i), 4, 'control_change', ch, control=1, value=int(VIBRATO[inst] * (i + 1) / 5))
        put(z, 4, 'control_change', ch, control=11, value=112)

    def render(self, rounds=1, tail=2.5, only=None):
        """Mono samples. `only` plays some of the instruments, for looking at a melody alone."""
        out = np.zeros(int((self.seconds * rounds + tail) * RATE))
        for inst in [i for i in self.notes if not only or i in only]:
            midi = mido.MidiFile(ticks_per_beat=TICKS)
            midi.tracks.append(self._track(inst, rounds))
            with tempfile.TemporaryDirectory() as folder:
                mid, wav = Path(folder) / 'a.mid', Path(folder) / 'a.wav'
                midi.save(mid)
                subprocess.run(['fluidsynth', '-ni', '-q', '-g', '0.5', '-r', str(RATE), '-O', 'float', '-o', f'synth.reverb.room-size={self.room}',
                                '-o', 'synth.reverb.level=0.7', '-o', 'synth.reverb.damp=0.4', '-o', 'synth.chorus.active=0',
                                '-o', 'synth.polyphony=512', '-F', str(wav), FONT, str(mid)], check=True, capture_output=True)
                sound = wavfile.read(wav)[1]
            sound = sound.astype(float).mean(axis=1) / (1 if sound.dtype.kind == 'f' else 32768)
            n = min(len(out), len(sound))
            out[:n] += sound[:n] * 10 ** ((LEAD + self.balance[inst] - lufs(sound, RATE)) / 20)
        return out

    def loop(self, only=None):
        """The second of three rounds: the reverb of the end already lies over the beginning."""
        n = round(self.seconds * RATE)
        return self.render(3, 0, only)[n:2 * n]
