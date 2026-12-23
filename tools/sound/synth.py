"""Building blocks for noises. Mono, 48,000 samples a second, seeded: the same call gives the same sound."""
import numpy as np
from scipy.signal import butter, sosfilt

RATE = 48000
dice = np.random.default_rng(5)


def clock(d):
    return np.arange(int(d * RATE)) / RATE


def band(x, lo, hi, order=2):
    return sosfilt(butter(order, [max(20, lo), min(hi, RATE / 2 - 200)], 'band', fs=RATE, output='sos'), x)


def hiss(d, lo, hi, order=2):
    """Noise between two pitches: air, paper, water."""
    x = band(dice.normal(0, 1, int(d * RATE)), lo, hi, order)
    return x / (np.abs(x).max() + 1e-9)


def fade(x, a, r):
    """Rises within `a` seconds, dies away with the time constant `r`."""
    t = np.arange(len(x)) / RATE
    return x * np.minimum(1, t / max(a, 1e-4)) * np.exp(-t / r)


def hump(x, p=1.0):
    return x * np.sin(np.linspace(0, np.pi, len(x))) ** p


def ends(x, a=.004, b=.03):
    """No clicks at the ends."""
    x, i, j = x.copy(), int(a * RATE), int(b * RATE)
    x[:i] *= np.linspace(0, 1, i)
    x[-j:] *= np.linspace(1, 0, j)
    return x


def glide(freqs, d, wobble=0.0, rate=6.0):
    """A sine that follows a line of pitches, evenly spread over the time."""
    t = clock(d)
    f = np.exp(np.interp(t, np.linspace(0, d, len(freqs)), np.log(freqs))) * (1 + wobble * np.sin(2 * np.pi * rate * t))
    return np.sin(2 * np.pi * np.cumsum(f) / RATE)


def buzz(freqs, d, partials=12, wobble=0.0, rate=6.0):
    """The same with overtones, like a string or a creaking hinge."""
    t = clock(d)
    f = np.exp(np.interp(t, np.linspace(0, d, len(freqs)), np.log(freqs))) * (1 + wobble * np.sin(2 * np.pi * rate * t))
    p = 2 * np.pi * np.cumsum(f) / RATE
    return sum(np.sin(n * p) / n for n in range(1, partials + 1))


def bell(f, d, k, parts=((1, .6), (1.51, .45), (2.02, .35), (2.76, .3), (3.43, .2), (4.1, .12))):
    """Metal: partials that do not fit together, the high ones die first."""
    t = clock(d)
    return sum(a * np.sin(2 * np.pi * f * m * t + i) * np.exp(-t / (k / (1 + .5 * i))) for i, (m, a) in enumerate(parts))


def thump(f, d, k, click=.35):
    t = clock(d)
    return np.sin(2 * np.pi * f * t * np.exp(-t * 2.5)) * np.exp(-t / k) + fade(hiss(d, 250, 1500), .001, .018) * click


def bubble(f, d=.16):
    t = clock(d)
    return np.sin(2 * np.pi * np.cumsum(f * (1 + 2.6 * np.minimum(1, t / .09) ** 2)) / RATE) * np.exp(-t / .05) * np.minimum(1, t / .004)


def crackle(d, count, spread, lo=700, hi=7000):
    """Many tiny breaks."""
    x = np.zeros(int(d * RATE))
    for _ in range(count):
        add(x, fade(hiss(.05, lo, hi), .0005, dice.uniform(.003, .014)) * dice.uniform(.3, 1), min(d - .06, dice.exponential(spread)))
    return x


def add(x, y, at=0.0, gain=1.0):
    """Lays y into x, which must be long enough to begin with."""
    i = int(at * RATE)
    j = min(len(x), i + len(y))
    if j > i:
        x[i:j] += y[:j - i] * gain
    return x


def mix(d, *parts):
    """(sound, second, gain) … on one track of d seconds."""
    x = np.zeros(int(d * RATE))
    for y, at, gain in parts:
        add(x, y, at, gain)
    return x


def room(x, size=.12, wet=.18, tail=.25):
    """A few early echoes from cardboard walls."""
    y = np.concatenate([x, np.zeros(int(tail * RATE))])
    n = int(tail * RATE)
    walls = dice.normal(0, 1, n) * np.exp(-np.arange(n) / RATE / size)
    walls = band(walls, 250, 5000)
    echo = np.fft.irfft(np.fft.rfft(y, 2 ** 18) * np.fft.rfft(walls, 2 ** 18))[:len(y)]
    return y + echo / (np.abs(echo).max() + 1e-9) * np.abs(x).max() * wet
