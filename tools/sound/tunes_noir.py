"""The detective case. The same six notes with a hat pulled down: a walking bass, brushes, a trumpet with a mute."""
from orchestra import Score

BRUSHES = dict(ride='x.xxx.xx', tap='..x...x.')


def noir_theme():
    """A blues in minor for the neon sign. Swings."""
    s = Score(bpm=112, bars=12, swing=.64, seed=7, room=.6)
    s.play('mute', """-:1 A4:.5 G#4 A4 F5:1.5~! | E5:.5 D5:2 -:1.5 | -:1 A4:.5 G#4 A4 F5:1~ E5:.5 | D5:.5 C5 Ab4:1~ G4:.5 F4:1.5 |
        -:1 D5:.5 C#5 D5 Bb5:1.5~! | A5:.5 G5:1.5 F5:.5 E5 D5:1 | -:1 A4:.5 G#4 A4 F5:1.5~! | E5:.5 D5:2 -:1.5 |
        D5:1 F5:.5 Ab5:1.5~! G5:1 | F5:.5 E5 C#5 Bb4 A4:2 | D5:1.5 A4:.5 G#4 G4 F4:1 | E4:1 -:3""", 96)
    s.play('bass', """D2:1 F2 A2 B2 | C3 A2 F2 E2 | D2 E2 F2 A2 | D3 C3 A2 F#2 | G2 Bb2 D3 E3 | F3 D3 Bb2 G2 | D2 F2 A2 C3 | B2 A2 F2 D2 |
        Bb2 D3 F3 Ab3 | A2 G2 E2 C#2 | D2 F2 Bb2 Bb2 | E2 G2 A2 C#3""", 98)
    chords = ['F3 B3 D4', 'F3 A3 C4 E4', 'F3 B3 D4', 'F#3 C4 Eb4', 'Bb3 D4 F4', 'G3 Bb3 E4', 'F3 A3 C4 E4', 'F3 B3 D4', 'Ab3 D4 F4', 'G3 C#4 F4', 'F3 A3 D4/Ab3 D4 F4', 'G3 Bb3 D4/G3 C#4 F4']
    s.comp('piano', chords, [(.5, .4, 'all', 0), (2.5, .5, 'all', 6)], 60)
    s.comp('vibes', chords, [(0, 3.5, 'all', 0)], 48)
    s.play('sax', "-:2.5 A3:.5 C4 D4", 78, bar=2)
    s.play('sax', "-:2 A4:.5 G#4 G4 F4", 80, bar=8)
    s.play('piano', "-:1 A5:.5 G#5 A5:.5 C#6 E6 G6:.5", 74, bar=12)
    s.kit = 'brush'
    for name, line in BRUSHES.items():
        s.drum(name, line, 62 if name == 'ride' else 66, times=12)
    s.drum('kick', 'x.......', 58, times=12)
    s.drum('crash', 'x.......', 54)
    s.mix('mute', bass=-2, piano=-11, vibes=-13, sax=-4, drums=-10)
    return s


def noir_office():
    """Half past two at night, rain on the window, cold tea. A tired saxophone thinks about the wink."""
    s = Score(bpm=80, bars=8, swing=.62, seed=8, room=.8, wet=.8)
    s.play('sax', """-:1 A3:.5 G#3 A3 F4:1.5~ | E4:.5 D4:2.5 -:1 | -:1 A3:.5 G#3 A3 G4:1.5~ | F4:.5 D4 Bb3:2 -:1 |
        -:4 | -:1 C#4:.5 E4 G4 Bb4:1.5~ | A4:.5 F4 D4:1 -:1 A3:.5 G#3 | A3:3 -:1""", 84)
    s.play('vibes', "-:2 A5:.5 G#5 A5:1 | -:4 | -:4 | -:2 D5:.5 F5 G5:1 | D5+F5+A5:1 C6:.5 A5 F5:1 D5 | -:4 | -:4 | -:1 E5:.5 G5 C#6:2", 56)
    chords = ['D3 A3 C4 F4', 'D3 G#3 B3 F4', 'G3 Bb3 D4 F4', 'E3 Bb3 D4 G4', 'Bb2 F3 A3 D4', 'A2 G3 C#4 F4', 'D3 A3 C4 F4', 'A2 E3 G3 D4/A2 E3 G3 C#4']
    s.comp('rhodes', chords, [(0, 3.4, 'all', 0), (2.5, 1.2, -1, -6)], 58)
    s.comp('warm', chords, [(0, 4, 'all', 0)], 38)
    s.play('bass', "D2:2 A2:1.5 C3:.5 | B2:2 F2:1.5 G#2:.5 | G2:2 D3:1.5 F2:.5 | E2:2 Bb2:1.5 B2:.5 | Bb2:2 F2:1.5 G#2:.5 | A2:2 E2:1.5 C#2:.5 | D2:2 A2:1.5 F2:.5 | A2:2 E2:1 A2", 92)
    s.kit = 'brush'
    s.drum('swirl', 'x.o.x.o.', 44, times=8)
    s.drum('ride', '..o.x.oo', 50, times=8)
    s.drum('pedal', '..x...x.', 50, times=8)
    s.mix('sax', vibes=-9, rhodes=-8, warm=-14, bass=-4, drums=-15)
    return s


def noir_tension():
    """The chase, and the lamp in the suspect's face: bongos, a bass that cannot sit still, brass that points at you."""
    s = Score(bpm=144, bars=12, swing=.5, seed=9, room=.5, wet=.45)
    walk = "D2:.5 D2 F2 D2 G#2 D2 G2 F2 | "
    up = "E2:.5 E2 G2 E2 Bb2 E2 A2 G2 | "
    s.play('bass', walk * 4 + "G2:.5 G2 Bb2 G2 C#3 G2 C3 Bb2 | " * 2 + walk * 2 + up + up + "A2:.5 A2 C#3 A2 Eb3 C#3 A2 G2 | A2:1! -:1 A2:.5 G2 F2 E2", 100)
    s.play('piano', walk * 4, 62)
    s.play('xylo', "-:1 A5:.5 G#5 A5 F6:1.5! | E6:.5 D6:1 -:2.5 | -:1 A5:.5 G#5 A5 F6:1.5! | E6:.5 D6 Ab5 G5 F5 -:1.5", 76)
    s.play('mute', "-:1 D5:.5 C#5 D5 Bb5:1.5! | A5:.5 G5:1 -:2.5 | -:1 A4:.5 G#4 A4 F5:1.5! | E5:.5 D5:1 -:2.5", 90, bar=5)
    s.play('brass', "D4+F4+B4:.5'! -:3.5 | -:2.5 D4+F4+B4:.5'! -:1 | -:4 | -:4 | G3+Bb3+E4:.5'! -:3.5 | -:4 | D4+F4+B4:.5'! -:3.5 | -:4 |"
                    " E4+G4+C#5:.5'! -:1 E4+G4+C#5:.5'! -:2 | F4+Ab4+D5:.5'! -:1 F4+Ab4+D5:.5'! -:2 | G4+C#5+Eb5:.5'! -:.5 G4+C#5+Eb5:.5'! -:.5 G4+C#5+Eb5:.5'! -:1.5 | A3+G4+C#5+F5:1'! -:3", 92)
    s.play('tremolo', "D4+F4+G#4:4 | D4+F4+G#4:4 | E4+G4+Bb4:4 | E4+G4+Bb4:4 | A4+C#5+Eb5:4", 50, bar=7)
    s.play('vibes', "-:1 A5:.5 G#5 A5:1 -:1", 74, bar=12)
    s.kit = 'jazz'
    for bar in range(1, 12):
        s.drum('ride', 'x.xxx.xx' if bar % 2 else 'x.xxxxx.', 50, bar=bar)
        s.drum('bongo', 'X.xx.xX.' if bar % 2 else 'X.x.XxXx', 70, bar=bar)
        s.drum('bongolow', '.x..x..x' if bar % 2 else '.x.x....', 72, bar=bar)
        s.drum('rim', '..x...x.', 60, bar=bar)
    s.drum('crash', 'x.......', 50)
    s.mix('mute', bass=0, piano=-9, xylo=-6, brass=-4, tremolo=-12, vibes=-6, drums=-6)
    return s
