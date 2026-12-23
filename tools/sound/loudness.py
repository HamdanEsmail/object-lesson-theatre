"""How loud something is (LUFS after ITU-R BS.1770-4) and how high its peaks are."""
import numpy as np
from scipy.signal import resample_poly, sosfilt


def _weigh(x, rate):
    """The two filters of the K curve, for any sample rate."""
    def biquad(kind, f, q, gain):
        a, w = 10 ** (gain / 40), 2 * np.pi * f / rate
        al, c = np.sin(w) / (2 * q), np.cos(w)
        if kind == 'shelf':
            r = 2 * np.sqrt(a) * al
            b = [a * ((a + 1) + (a - 1) * c + r), -2 * a * ((a - 1) + (a + 1) * c), a * ((a + 1) + (a - 1) * c - r)]
            d = [(a + 1) - (a - 1) * c + r, 2 * ((a - 1) - (a + 1) * c), (a + 1) - (a - 1) * c - r]
        else:
            b, d = [(1 + c) / 2, -(1 + c), (1 + c) / 2], [1 + al, -2 * c, 1 - al]
        return [v / d[0] for v in b + d]
    return sosfilt([biquad('shelf', 1681.97, .7071752, 3.99984), biquad('high', 38.13547, .5003270, 0)], x)


def lufs(x, rate):
    """Loudness of a mono signal as it is heard from both speakers."""
    x = np.asarray(x, float)
    if len(x) < .4 * rate:
        x = np.pad(x, (0, int(.4 * rate) - len(x)))
    y, n = _weigh(x, rate) ** 2, int(.4 * rate)
    s = np.concatenate([[0], np.cumsum(y)])
    power = np.array([(s[i + n] - s[i]) / n for i in range(0, len(y) - n + 1, n // 4)]) * 2  # two speakers
    level = -.691 + 10 * np.log10(power + 1e-12)
    loud = power[level > -70]
    if not len(loud):
        return -70.0
    gate = -.691 + 10 * np.log10(loud.mean()) - 10
    return float(-.691 + 10 * np.log10(power[(level > -70) & (level > gate)].mean()))


def peak(x):
    """True peak in dB, between the samples too."""
    return float(20 * np.log10(np.abs(resample_poly(x, 4, 1)).max() + 1e-9))
