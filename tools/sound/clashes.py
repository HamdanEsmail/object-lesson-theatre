"""Looks for wrong notes, because nobody here can hear them: long notes that rub against another one by a semitone.

    python3 clashes.py [tune ...]        a rub inside a chord with a name (a major seventh, a flat ninth) is meant
"""
import sys
from tunes import TUNES

NAMES = 'C C# D Eb E F F# G G# A Bb B'.split()


def clashes(score, least=.75):
    notes = [(a, a + d, p, i) for i, l in score.notes.items() if i != 'drums' for a, d, p, _, _ in l]
    found = {}
    for a, b, p, i in notes:
        for c, d, q, j in notes:
            both = min(b, d) - max(a, c)
            if both >= least and p > q and (p - q) % 12 in (1, 11):
                bar = int(max(a, c) // score.beats) + 1
                found.setdefault((bar, NAMES[p % 12], NAMES[q % 12]), set()).add(f'{i}/{j} {p - q} {both:.1f}')
    return found


if __name__ == '__main__':
    for name in sys.argv[1:] or TUNES:
        print(name)
        for (bar, p, q), who in sorted(clashes(TUNES[name]()).items()):
            print(f'  bar {bar}: {p} against {q}: {", ".join(sorted(who))}')
