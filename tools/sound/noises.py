"""Every noise of src/sound/names.ts: short, dry, a little silly, and recognisable with closed eyes.

`NOISES[name]` is (how loud in LUFS at its loudest moment, a function that makes it).
"""
from pathlib import Path

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly

from orchestra import Score
from synth import RATE, add, band, bell, bubble, buzz, clock, crackle, dice, ends, fade, glide, hiss, hump, mix, room, thump

LOUD, PLAIN, SOFT = -14, -18, -23


def crowd(name, d):
    x = resample_poly(wavfile.read(Path(__file__).parent / 'crowd' / f'{name}.wav')[1] / 32768, 2, 1)[:int(d * RATE)]
    return ends(room(x, .25, .35, .5), .005, .25)


def band_of(bpm, beats, lines, tail=1.2, kit='orchestra', drums=(), **balance):
    """A few bars for the orchestra: lines = {instrument: notes}."""
    s = Score(bpm=bpm, bars=1, beats=beats, room=.5, wet=.45, seed=12)
    for inst, (text, v) in lines.items():
        s.play(inst, text, v)
    s.kit = kit
    for name, text, v, step in drums:
        s.drum(name, text, v, step)
    lead = next(iter(lines), 'drums')
    s.mix(lead, **{**{i.replace('.', '_'): 0 for i in lines if i != lead}, **({'drums': 0} if drums and lead != 'drums' else {}), **balance})
    return ends(s.render(1, tail), .001, .35)


# ---------------------------------------------------------------- theatre

def drive(x, k=2.5):
    """Overtones for low noises: the speaker of a phone plays nothing below 250 Hz."""
    return np.tanh(k * x / (np.abs(x).max() + 1e-9)) / np.tanh(k)


def curtain():
    rings = mix(1.3, *((bell(f, .12, .03), .08 + i * .055 + dice.uniform(0, .02), .16) for i, f in enumerate(dice.uniform(2600, 4200, 14))))
    return ends(mix(1.3, (hump(hiss(1.2, 160, 1900), .8), 0, 1), (rings, 0, .8), (thump(60, .3, .08), .98, .9)))


def drumroll():
    roll = ''.join('X' if i > 32 and i % 4 == 0 else 'x' for i in range(44))
    s = Score(bpm=120, bars=1, beats=5, room=.35, wet=.3, seed=12)
    s.kit = 'orchestra'
    s.drum('snare', roll, 62, step=.1)
    for i in range(44):
        s.note('timpani', i * .1, .15, 45, 34 + i)
    s.drum('crash', '.' * 44 + 'X', 84, step=.1)
    s.drum('kick', '.' * 44 + 'X', 90, step=.1)
    s.mix('drums', timpani=-6)
    x = s.render(1, .6)
    swell = np.interp(np.arange(len(x)) / RATE, [0, .2, 2.15, 2.2, 3], [.15, .3, .85, 1, 1])
    return ends(x * swell, .01, .6)


def tada():
    return band_of(132, 3, {'trumpet': ("C#5+E5+A5:.3' D5+F#5+A5+D6:2!", 108), 'brass': ("A3+C#4+E4:.3' D3+A3+D4+F#4:2!", 104),
                            'timpani': ("A2:.3 D2:2!", 100)}, tail=.7, brass=-2, timpani=-5)


def applause():
    d, x = 3.4, np.zeros(int(3.4 * RATE))
    hands = [fade(hiss(.05, 700 + 260 * i, 2400 + 520 * i), .0006, .008 + .002 * i) for i in range(7)]
    for t in dice.uniform(0, d - .1, 330):
        add(x, hands[dice.integers(7)], t, dice.uniform(.2, 1) * min(1, t / .3 + .2) * min(1, (d - t) / 1.4))
    for t, f in ((.7, 1500), (1.5, 1800)):
        add(x, hump(glide([f, f * 1.5, f * 1.1], .34), .5), t, .14)
    return ends(room(x, .2, .3, .3), .01, .3)


def stamp():
    return ends(room(mix(.4, (drive(thump(84, .4, .06, .6), 4), .012, 1.1), (fade(hiss(.1, 900, 6500), .0006, .012), .01, .8), (bell(900, .2, .03), .012, .12), (fade(hiss(.1, 200, 900), .001, .03), .05, .3))), .001, .1)


def whoosh():
    d = .42
    low, high = hump(hiss(d, 250, 1100), 1.6), hump(hiss(d, 1200, 5200), 2.6)
    return ends(low + high * .9 * np.linspace(.2, 1.2, len(high)))


def pop():
    t = clock(.13)
    return np.sin(2 * np.pi * (430 * t + 1500 * t * t)) * np.exp(-t / .03) * np.minimum(1, t / .0015)


def boing():
    d = .75
    t = clock(d)
    spring = np.sin(2 * np.pi * (210 * t + 70 * t * t) + 3.4 * np.sin(2 * np.pi * (17 - 5 * t) * t) * np.exp(-t * 3.2)) * np.exp(-t / .22)
    return ends(spring + .4 * fade(glide([420, 590], d, .22, 15), .002, .16), .002, .1)


def paper(d, grains=95, lo=1300, hi=9000):
    n = int(d * RATE)
    grain = np.repeat(dice.uniform(.05, 1, int(d * grains) + 2) ** 1.6, RATE // grains + 1)[:n]
    return hiss(d, lo, hi) * grain


def fold():
    return ends(mix(.62, (hump(paper(.3), .6), 0, .8), (hump(paper(.22, 130), .5), .3, 1), (fade(hiss(.08, 500, 4000), .001, .015), .5, .9)))


def flap():
    return ends(mix(.24, (fade(hiss(.2, 250, 2200), .006, .03), 0, 1), (fade(paper(.2, 160), .004, .04), .015, .6)))


# ---------------------------------------------------------------- people

def slap():
    return ends(room(mix(.3, (fade(hiss(.12, 900, 9000), .0004, .010), .004, 1.4), (fade(hiss(.12, 400, 1500), .0008, .026), .004, 1), (thump(190, .12, .02, 0), .004, .7)), .09, .5, .22), .001, .12)


def thud():
    return ends(drive(mix(.34, (thump(96, .34, .065, .5), 0, 1.2), (thump(170, .1, .02), .11, .25)), 4))


def step():
    return ends(room(mix(.16, (thump(150, .1, .018, .7), 0, 1), (fade(hiss(.05, 1800, 5200), .0006, .008), .055, .5)), .1, .3, .12), .001, .08)


def knock():
    one = mix(.16, (thump(230, .14, .022, .5), 0, 1), (fade(band(hiss(.1, 300, 2500), 500, 1300), .0008, .02), 0, 1))
    return ends(room(mix(.75, (one, 0, 1), (one, .17, .85), (one, .43, 1.1)), .1, .35, .15), .001, .08)


def sniff():
    def one(d, f):
        return hump(band(hiss(d, 700, 7500), f, f * 2.4, 1) + .3 * hiss(d, 3000, 8500), .5) * np.linspace(.35, 1, int(d * RATE))
    return ends(mix(.72, (one(.15, 1300), 0, .7), (one(.36, 1700), .24, 1), (bubble(420, .1), .3, .05)), .01, .02)


def heartbeat():
    return ends(mix(.5, (drive(thump(82, .3, .05, .08), 5), 0, 1), (drive(thump(70, .26, .045, .05), 5), .21, .7)))


# ---------------------------------------------------------------- house

def door():
    d = .62
    n = int(d * RATE)
    stick = np.repeat(dice.uniform(.2, 1, 60), n // 60 + 1)[:n]
    creak = band(buzz([95, 140, 120, 210, 260], d, 26, .09, 13), 350, 3400) * stick * np.linspace(.4, 1, n)
    slam = room(mix(.4, (drive(thump(76, .4, .08, .8), 3), 0, 1.2), (fade(hiss(.2, 200, 2600), .001, .03), 0, .9), (thump(120, .2, .04), .09, .4)), .16, .5, .3)
    return ends(mix(1.25, (creak / np.abs(creak).max(), 0, .34), (slam, .56, 1)), .01, .1)


def phone():
    x = np.zeros(int(1.75 * RATE))
    a, b = bell(1960, .3, .13), bell(2330, .3, .13)
    for ring in (0, .85):
        for i in range(12):
            add(x, a if i % 2 else b, ring + i * .042, dice.uniform(.8, 1))
    return ends(x, .001, .3)


def lamp():
    t = clock(.4)
    hum = (np.sin(2 * np.pi * 100 * t) + .7 * np.sin(2 * np.pi * 200 * t) + .4 * np.sin(2 * np.pi * 300 * t)) * np.exp(-t / .16)
    return ends(mix(.5, (fade(hiss(.04, 1800, 7000), .0004, .004), 0, 1), (thump(420, .05, .008, 0), 0, .5), (fade(hiss(.04, 1200, 4200), .0004, .006), .065, 1.1), (thump(280, .06, .012, 0), .065, .7), (hum, .07, .11)), .001, .08)


def tick():
    return ends(mix(.2, (bell(2500, .06, .010), 0, .7), (thump(900, .04, .006, .4), 0, .6), (bell(1900, .06, .008), .1, .35)), .0005, .02)


def glass():
    x = np.zeros(int(1.0 * RATE))
    add(x, fade(hiss(.12, 2500, 14000), .0004, .018), 0, 1)
    for i in range(26):
        add(x, bell(dice.uniform(2300, 7800), .3, dice.uniform(.02, .08)), abs(dice.normal(0, .16)) if i > 5 else 0, dice.uniform(.08, .3))
    for t in (.42, .56, .66, .73):
        add(x, bell(dice.uniform(3000, 5200), .22, .05), t, .16)
    return ends(x, .0005, .15)


def typewriter():
    def key():
        return mix(.09, (fade(hiss(.05, 1500, 7000), .0004, .005), 0, 1), (thump(320, .06, .010, 0), .002, .7), (fade(hiss(.04, 2500, 9000), .0004, .004), .045, .4))
    hits = [(key(), t, dice.uniform(.7, 1)) for t in (0, .11, .19, .33, .41, .52, .66)]
    return ends(mix(1.5, *hits, (bell(2640, .8, .24, ((1, 1), (2.7, .2), (5.2, .08))), .82, .42)), .001, .25)


def flashbulb():
    whine = glide([5200, 7400, 9000], 1.0) * np.interp(clock(1.0), [0, .1, .7, 1], [0, 1, .5, 0])
    return ends(mix(1.15, (fade(hiss(.25, 700, 9000), .0005, .035), 0, 1), (thump(190, .1, .02), 0, .6), (whine, .14, .05)), .0005, .05)


def clang():
    bars = bell(330, 1.1, .34, ((1, .7), (1.47, .6), (2.09, .5), (2.56, .5), (3.9, .35), (5.3, .3), (7.1, .18)))
    return ends(mix(1.15, (bars, 0, 1), (drive(thump(95, .3, .05, .6), 3), 0, .8), (fade(hiss(.1, 1500, 9000), .0004, .012), 0, .8), (bell(520, .5, .1), .13, .3), (bell(500, .4, .08), .22, .16)), .0005, .3)


def pin():
    return ends(mix(.16, (thump(520, .08, .012, .8), 0, 1), (fade(hiss(.05, 2500, 8000), .0004, .004), 0, .7), (thump(210, .1, .02, 0), .004, .5)), .0005, .03)


def thunder():
    d = 2.7
    t = clock(d)
    roll = hiss(d, 32, 230) * np.exp(-t / .85) * (1 + .7 * np.sin(2 * np.pi * 3.1 * t + 1) * np.sin(2 * np.pi * 1.7 * t))
    # what a phone can play of it: the crack and the middle of the rumble
    middle = hiss(d, 160, 900) * np.exp(-t / .5) * (.6 + .4 * np.sin(2 * np.pi * 5.3 * t))
    return ends(mix(d, (crackle(.5, 60, .07, 400, 8000), 0, 1), (fade(hiss(1.2, 300, 5000), .002, .10), .02, 1), (drive(roll, 3), .02, .9), (middle, .05, .7)), .001, .5)


def rain():
    d = 3.2
    x = hiss(d, 1800, 9000) * .10 + hiss(d, 500, 1800) * .05
    for t in dice.uniform(0, d - .1, 340):
        add(x, fade(glide([dice.uniform(1400, 5200), 1100], .03), .0008, .005), t, dice.uniform(.03, .3))
    return ends(x, .5, .9)


def wind():
    d = 2.6
    howl = sum(band(hiss(d, 150, 2400), f, f * 1.12, 1) * (.5 + .5 * np.sin(2 * np.pi * r * clock(d) + p)) for f, r, p in ((420, .55, 0), (640, .8, 2), (980, .4, 4)))
    return ends(hump(howl / np.abs(howl).max(), .7) + hump(hiss(d, 200, 900), 1) * .2, .2, .4)


# ---------------------------------------------------------------- inside

def drip():
    t = clock(.2)
    return ends(mix(.24, (np.sin(2 * np.pi * (900 * t + 5200 * t * t)) * np.exp(-t / .028) * np.minimum(1, t / .002), 0, 1), (bubble(1500, .1), .07, .22)), .001, .05)


def splash():
    d = .9
    t = clock(d)
    x = mix(d, (hiss(d, 500, 7500) * np.minimum(1, t / .02) * np.exp(-t / .16), 0, .9), (thump(130, .2, .05), 0, .8))
    for i in range(14):
        add(x, bubble(dice.uniform(300, 1300), .12), .1 + dice.exponential(.18), dice.uniform(.1, .4))
    return ends(x, .002, .15)


def bubbles():
    return ends(mix(.72, *((bubble(f), at, g) for f, at, g in ((260, 0, .9), (340, .11, .8), (300, .2, .9), (430, .29, .7), (380, .41, 1), (560, .5, .6)))))


def zap():
    d = .38
    x = buzz([120, 95, 150, 88], d, 40, .2, 47) * np.repeat(dice.uniform(0, 1, 34) > .3, int(d * RATE) // 34 + 1)[:int(d * RATE)]
    x = band(x, 500, 9000)
    return ends(mix(.42, (x / np.abs(x).max() * np.linspace(1, .3, len(x)), 0, 1), (fade(hiss(.1, 2000, 12000), .0004, .012), 0, 1), (glide([2600, 300], .16), 0, .25)), .0005, .04)


def ding():
    return ends(bell(1568, 1.0, .30, ((1, 1), (2.01, .28), (3.0, .2), (4.2, .10))) + .25 * fade(hiss(1.0, 3000, 9000), .0004, .004), .0005, .3)


def sparkle():
    notes = [86, 90, 93, 97, 98, 102, 105, 109]  # D major, upwards
    return ends(mix(1.15, *((bell(440 * 2 ** ((p - 69) / 12), .7, .16, ((1, 1), (2.76, .25), (5.4, .1))), i * .055, .5 + .03 * i) for i, p in enumerate(notes))), .001, .3)


def squeeze():
    """A rubber duck under a boot."""
    d = .46
    x = buzz([520, 900, 760, 1150], d, 9, .07, 31)
    return ends(mix(.55, (band(x, 500, 6000) * np.interp(clock(d), [0, .04, .3, d], [0, 1, .8, 0]), 0, 1), (hump(hiss(.4, 900, 4000), .6), .05, .25)), .004, .04)


def stretch():
    d = .8
    n = int(d * RATE)
    x = band(buzz([110, 150, 240, 420], d, 22, .05, 19), 260, 4200)
    grip = np.repeat(dice.uniform(.25, 1, 70), n // 70 + 1)[:n]
    return ends(x / np.abs(x).max() * grip * np.linspace(.5, 1, n), .02, .03)


def crack():
    return ends(room(mix(.45, (crackle(.45, 34, .06), 0, 1), (fade(hiss(.1, 500, 8000), .0004, .012), 0, 1), (thump(170, .1, .02), 0, .5)), .08, .25, .1), .0005, .06)


def burst():
    """A balloon, and what was in it."""
    bits = [(bubble(dice.uniform(500, 1700), .1), .1 + dice.exponential(.12), dice.uniform(.1, .3)) for _ in range(9)]
    return ends(room(mix(.7, (fade(hiss(.2, 300, 9000), .0003, .022), 0, 1.4), (drive(thump(130, .25, .045, .4), 3), 0, .9), *bits), .1, .4, .15), .0005, .1)


def sizzle():
    d = 1.1
    n = int(d * RATE)
    spit = np.repeat(dice.uniform(.15, 1, 260) ** 2, n // 260 + 1)[:n]
    return ends(mix(d, (hiss(d, 3200, 12000) * spit * np.interp(clock(d), [0, .03, .5, d], [0, 1, .6, 0]), 0, 1), (crackle(.9, 26, .3, 1500, 8000), .02, .5)), .004, .2)


def freeze():
    ice = crackle(1.0, 46, .3, 2600, 12000)
    shine = mix(1.1, *((bell(f, .6, .18, ((1, 1), (2.4, .4))), i * .09, .2) for i, f in enumerate((4186, 3520, 3136, 2637, 2349))))
    return ends(mix(1.15, (ice, 0, .9), (shine, .05, .9), (hump(hiss(.9, 5000, 13000), .7), 0, .10)), .002, .25)


def hum():
    d = 1.5
    t = clock(d)
    x = sum(np.sin(2 * np.pi * f * t + i) * a for i, (f, a) in enumerate(((110, .7), (220, .8), (330, .5), (441, .35), (552, .22), (880, .1))))
    return ends(x * (1 + .18 * np.sin(2 * np.pi * 7 * t)) * np.interp(t, [0, .25, 1.1, d], [0, 1, 1, 0]), .01, .05)


def slide(freqs, d):
    """A slide whistle."""
    x = glide(freqs, d, .018, 7)
    air = band(hiss(d, 700, 5000), 900, 3200) * .10
    return ends((x + .16 * glide([f * 3 for f in freqs], d, .018, 7) + air) * np.interp(clock(d), [0, .04, d - .08, d], [0, .9, 1, 0]), .004, .02)


def slide_up():
    return slide([520, 760, 1500], .52)


def slide_down():
    return slide([1500, 1050, 420], .62)


def click():
    return ends(mix(.07, (fade(hiss(.05, 1600, 7500), .0004, .004), 0, 1), (thump(700, .04, .007, 0), 0, .6)), .0004, .01)


def coin():
    ping = bell(3050, .35, .10, ((1, 1), (1.58, .5), (2.24, .3), (2.9, .2)))
    spin = [(bell(2700 + 25 * i, .08, .015), .36 + .42 * (1 - .8 ** i), .34 * .9 ** i) for i in range(11)]
    return ends(mix(.95, (ping, 0, 1), (ping, .17, .5), *spin), .0005, .06)


# ---------------------------------------------------------------- music that comments

def sting_shock():
    """Dun, dun, DUNNN."""
    return band_of(150, 4, {'strings': ("D3+F3+G#3+B3+D4:.5'! D3+F3+G#3+B3+D4:.5'! C3+Eb3+F#3+A3+C4+Eb4:1.8!", 112), 'brass': ("D3+G#3+D4:.5'! D3+G#3+D4:.5'! C3+F#3+C4+Eb4:1.8!", 104),
                            'organ': ("-:1 C3+Eb3+F#3+A3+C4+Eb4+A4:1.7", 96), 'timpani': ("D2:.5! D2:.5! C2:1.8!", 112)}, tail=.5, brass=-3, organ=-5, timpani=-3)


def sting_love():
    """The wink melts away."""
    return band_of(108, 4, {'violin': ("A5:.33 G#5 A5 F#6:2~", 100), 'harp': ("D4:.11 F#4 A4 B4 D5 F#5 A5 B5 D6 -:2", 84), 'warm': ("G3+B3+D4+F#4:1 D3+A3+D4+F#4:2.2", 74), 'celesta': ("-:1.2 D7:.2 F#7 A7:1", 70)},
                   tail=.5, harp=-4, warm=-9, celesta=-12)


def sting_sad():
    """Wah, wah, wah, waaah."""
    return band_of(120, 6, {'mute': ("A4:.75~ G#4~ G4~ F#4:2.4~!", 100), 'trombone': ("F4:.75 E4 Eb4 D4:2.4", 88), 'tuba': ("D2:.75' D2' D2' D2:1.2", 90)}, tail=.3, trombone=-5, tuba=-6)


def sting_clue():
    """Aha! The wink with a raised brow."""
    return band_of(132, 4, {'vibes': ("A4:.33 G#4 A4 F5+B5+D6:2!", 98), 'pizz': ("D3:.33' C#3' D3' B3+F4+G#4:1'!", 100), 'mute': ("-:1 F5:.33' -:.17 B5:1.2~", 84), 'glock': ("-:1 D7:1", 70)}, tail=.5,
                   kit='brush', pizz=-5, mute=-5, glock=-14)


NOISES = {
    'curtain': (PLAIN, curtain), 'drumroll': (PLAIN, drumroll), 'tada': (LOUD - 1, tada), 'applause': (PLAIN, applause),
    'gasp': (PLAIN, lambda: crowd('gasp', 1.1)), 'laugh': (PLAIN, lambda: crowd('laugh', 2.3)), 'aww': (PLAIN - 1, lambda: crowd('aww', 1.7)),
    'stamp': (LOUD, stamp), 'whoosh': (PLAIN - 2, whoosh), 'pop': (PLAIN, pop), 'boing': (PLAIN, boing), 'fold': (PLAIN - 1, fold), 'flap': (SOFT, flap),
    'slap': (LOUD, slap), 'thud': (LOUD - 1, thud), 'step': (PLAIN - 1, step), 'knock': (PLAIN, knock), 'sniff': (PLAIN - 1, sniff), 'heartbeat': (LOUD - 1, heartbeat),
    'door': (LOUD - 2, door), 'phone': (PLAIN, phone), 'lamp': (PLAIN - 2, lamp), 'tick': (SOFT, tick), 'glass': (PLAIN, glass), 'typewriter': (PLAIN - 1, typewriter),
    'flashbulb': (PLAIN, flashbulb), 'clang': (LOUD - 1, clang), 'pin': (PLAIN, pin), 'thunder': (LOUD, thunder), 'rain': (SOFT - 2, rain), 'wind': (SOFT, wind),
    'drip': (PLAIN - 1, drip), 'splash': (PLAIN, splash), 'bubble': (PLAIN, bubbles), 'zap': (PLAIN - 1, zap), 'ding': (PLAIN, ding), 'sparkle': (PLAIN - 1, sparkle),
    'squeeze': (PLAIN - 1, squeeze), 'stretch': (PLAIN - 1, stretch), 'crack': (PLAIN, crack), 'burst': (LOUD - 1, burst), 'sizzle': (PLAIN - 2, sizzle), 'freeze': (PLAIN - 1, freeze),
    'hum': (SOFT + 1, hum), 'slide-up': (PLAIN - 1, slide_up), 'slide-down': (PLAIN - 1, slide_down), 'click': (SOFT + 1, click), 'coin': (PLAIN - 1, coin),
    'sting-shock': (LOUD - 1, sting_shock), 'sting-love': (PLAIN, sting_love), 'sting-sad': (PLAIN + 1, sting_sad), 'sting-clue': (PLAIN, sting_clue),
}
