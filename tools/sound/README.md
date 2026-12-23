# How the sound is made

Nothing here was recorded or bought. The music is written as notes and played by a sampled orchestra, the noises are
calculated, the audience is a choir of synthetic voices.

**One melody.** Six notes belong to Object Lesson: `A G# A | F E D`, a wink, a leap that is too big, and two steps home.
They return in all ten tunes, each time in another costume: tango, waltz, blues, a celesta for the paper model, the full
band for the last bow.

| File | What it does |
|---|---|
| `orchestra.py` | a small notation for music; every bar is counted, every instrument is balanced by its measured loudness |
| `tunes_soap.py`, `tunes_noir.py`, `tunes_house.py` | the ten compositions |
| `synth.py`, `noises.py`, `crowd.py` | the fifty noises and the audience |
| `pack.py` | plays, balances and packs everything into `public/sound` (1.6 MB) and writes `src/sound/catalogue.ts` |
| `clashes.py`, `measure.py`, `loudness.py` | ears for somebody who has none: wrong notes, loudness, seams of the loops, the six notes by pitch tracking |
| `mixdown.mjs`, `mix/`, `testvoices.py`, `mixcheck.py` | a whole film through the real desk, recorded and measured |
| `casting.json`, `cast.mjs`, `dress.mjs`, `voicecheck.py` | the casting of the voices: spoken by AssemblyAI in GitHub, put in costume, measured |
| `pages.py` | two pages to listen to: the casting, and all tunes and noises |

`python3 pack.py` needs `fluidsynth` with the FluidR3 GM sound font, `ffmpeg`, and `numpy scipy mido`.

| Used | Licence |
|---|---|
| [FluidR3 GM](https://packages.debian.org/sid/fluid-soundfont-gm) by Frank Wen, for the orchestra | MIT |
| [Kokoro 82M](https://huggingface.co/hexgrad/Kokoro-82M), for the audience and for test voices | Apache 2.0 |
