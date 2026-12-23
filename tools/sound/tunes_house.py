"""What belongs to both films: the morning on the table, the paper model, the quiet play and the last bow."""
from orchestra import Score


def morning():
    """The things wake up. A bassoon would rather sleep on, a clarinet stretches, everybody else tiptoes."""
    s = Score(bpm=112, bars=8, seed=2, room=.45)
    s.play('clarinet', "A4:.5 G#4 A4:1 F#5:1.5~ E5:.5 | D5:1' -:3 | B4:.5 A#4 B4:1 G5:1.5~ F#5:.5 | E5:1' -:3 | A5:.5 G#5 A5:1 F#5:.5 E5 D5:1 | B4:.5 D5 G5:1 F#5 E5 | "
                       "A4:.5 G#4 A4:1 C#5:.5 E5 G5:1 | F#5:.5 E5 D5:1' -:2", 88)
    s.play('bassoon', "-:4 | -:1 D3:.5' C#3' D3:1' A2:1' | -:4 | -:1 E3:.5' D#3' E3:1' A2:1' | -:4 | -:4 | -:4 | -:2 A2:.5' -:.5 D2:1'!", 92)
    chords = ['D4 F#4 A4', 'D4 F#4 A4', 'D4 G4 B4', 'C#4 G4 A4', 'D4 F#4 A4', 'D4 G4 B4', 'C#4 G4 A4', 'D4 F#4 A4']
    s.play('pizz', "D3:1' -:1 A2' -:1 | D3' -:1 A2' -:1 | G2' -:1 B2' -:1 | A2' -:1 E3' -:1 | D3' -:1 F#3' -:1 | G2' -:1 B2' -:1 | A2' -:1 E3' -:1 | D3' -:1 A2' D3'", 88)
    s.comp('pizz', chords, [(1, .3, 'all', 0), (3, .3, 'all', -4)], 62)
    s.play('glock', "-:3 F#6:.5 A6 | -:4 | -:3 G6:.5 B6 | -:4 | -:4 | -:4 | -:3 E6:.5 G6 | -:1 D7:1 -:2", 56)
    s.play('flute', "-:4 | -:2 A5:.25 B5 C#6 D6 E6:.5 F#6 | -:4 | -:2 A5:.25 B5 C#6 D6 E6:.5 C#6 | D6:2 A5:2 | B5:2 D6:2 | E6:2 C#6:2 | D6:1' -:3", 62)
    s.comp('harp', chords, [(0, .8, 0, 0), (.5, .8, 1, -6), (1.5, .8, 2, -6), (2, .8, 0, -2), (2.5, .8, 1, -6), (3.5, .8, 2, -6)], 46)
    s.kit = 'orchestra'
    s.drum('triangle', 'x.......', 52, times=8)
    s.drum('block', '..x...x.', 42, times=8)
    s.mix('clarinet', bassoon=0, pizz=-5, glock=-12, flute=-7, harp=-13, drums=-16)
    return s


def inside():
    """How does it work? Celesta, marimba, a little machine that is proud of itself."""
    s = Score(bpm=108, bars=12, seed=3, room=.7, wet=.7)
    s.play('celesta', """A5:.5 G#5 A5:1 F#6:1.5 E6:.5 | D6:1 -:3 | A5:.5 G#5 A5:1 G#6:1.5 F#6:.5 | E6:1 -:3 | B5:.5 A#5 B5:1 G6:1.5 F#6:.5 | E6:.5 D6 B5:1 -:2 |
        A5:.5 G#5 A5:1 F#6 A6 | G6:.5 F#6 E6:1 -:2 | D6:.5 C#6 D6:1 B6:1.5 A6:.5 | G6:1 D6 -:2 | A5:.5 G#5 A5:1 C#6:.5 E6 G6:1 | F#6:.5 E6 D6:1 -:2""", 92)
    chords = ['D3 A3 D4 F#4', 'B2 A3 D4 F#4', 'E3 B3 D4 E4', 'E3 B3 D4 G#4', 'G3 B3 D4 G4', 'G3 D4 E4 B4', 'D3 A3 D4 F#4', 'A2 E3 C#4 G4', 'B2 F#3 B3 D4', 'E3 B3 D4 G4', 'A2 E3 C#4 G4', 'D3 A3 D4 F#4']
    s.comp('marimba', chords, [(i * .5, .4, n, 8 if i in (0, 3, 6) else -4) for i, n in enumerate((0, 2, 3, 1, 2, 3, 1, 2))], 66)
    s.comp('pizz', chords, [(0, .4, 0, 14), (2, .4, 1, 4), (3.5, .3, 1, -4)], 74)
    s.comp('warm', chords, [(0, 4, 'all', 0)], 50)
    s.comp('harp', chords, [(2 + i * .25, 2 - i * .25, i % 4, 0) for i in range(8)], 34)
    s.play('flute', "-:4 | -:1 F#5:.5 E5 D5:1 A5 | -:4 | -:1 G#5:.5 F#5 E5:1 B5 | -:4 | -:2 G5:.5 A5 B5:1 | -:4 | -:2 C#5:.5 D5 E5:1 | -:4 | -:2 B4:.5 D5 G5:1 | -:4 | -:2 A5:.5' -:.5 D6:1'", 66)
    s.play('glock', "-:3 D7:1 | -:4 | -:3 E7:1 | -:4 | -:4 | -:4 | -:3 E7:1", 34, bar=2)
    s.kit = 'standard'
    s.drum('shaker', 'xoxoxoxoxoxoxoxo', 34, step=.25, times=12)
    s.drum('block', '...x..x.', 34, times=12)
    s.mix('celesta', marimba=-7, pizz=-6, warm=-12, harp=-13, flute=-8, glock=-14, drums=-18)
    return s


def gentle():
    """For questions that hurt. The same notes without the joke: a piano, a cello, room to breathe."""
    s = Score(bpm=72, bars=8, seed=10, room=.85, wet=.85)
    s.play('piano.tune', """A4:.5 G#4 A4:1 F#5:2 | E5:.5 D5 A4:3 | B4:.5 A#4 B4:1 G5:2 | F#5:.5 E5 C#5:3 | A4:.5 G#4 A4:1 A5:2 | G5:.5 F#5 D5:2 B4:1 | A4:1 B4:.5 C#5 E5:1 C#5 | D5:3 -:1""", 72, hold=1.1)
    chords = ['D2 A2 D3 F#3 A3', 'B1 F#2 B2 D3 F#3', 'G1 D2 G2 B2 D3', 'A1 E2 A2 C#3 E3', 'F#1 C#2 A2 C#3 F#3', 'G1 D2 G2 B2 D3', 'A1 E2 G2 B2 E3', 'D2 A2 D3 F#3 A3']
    s.comp('piano', chords, [(i * .5, 2.2 - i * .1, n, -4 * (i > 0)) for i, n in enumerate((0, 1, 2, 3, 4, 3, 2, 3))], 48)
    s.play('cello', "D3:4 | F#3:3 E3:1 | D3:4 | C#3:3 E3:1 | A3:4 | B3:3 D3:1 | E3:4 | F#3:3 -:1", 62, hold=1.02)
    s.play('warm', "F#4+A4:4 | F#4+B4:4 | G4+B4:4 | E4+A4:4 | F#4+C#5:4 | G4+B4:4 | E4+G4:4 | F#4+A4:4", 44, hold=1.02)
    s.play('harp', "-:2 A5:.5 D6:1.5", 34, bar=8)
    s.mix('piano.tune', piano=-5, cello=-6, warm=-11, harp=-12)
    return s


def finale():
    """Everybody on stage. The wink goes through the whole band, and the tuba is happiest."""
    s = Score(bpm=138, bars=16, seed=11, room=.6)
    tune = """-:1 A4:.5 G#4 A4 F#5:1.5! | E5:.5 D5:1 -:1 A4:.5 G#4 A4 | G5:1.5! F#5:.5 E5 D5:1.5 | C#5:1 E5:.5 G5 F#5:1 E5 |
        -:1 A4:.5 G#4 A4 F#5:1.5! | E5:.5 D5:1 -:1 B4:.5 A#4 B4 | G5:1! F#5:.5 E5 G5:1 B5 | A5:.5! G#5 A5 E5 G5:1 C#5 |"""
    s.play('trumpet', tune, 96)
    s.play('trombone', tune, 80, up=-1)
    middle = """B5:1.5 A5:.5 G5:1 D5 | F#5:1.5 E5:.5 D5:2 | G5:1 F#5:.5 E5 D5:1 B4 | A4:.5! G#4 A4 C#5 E5:1 A5 |"""
    s.play('strings', middle, 100, bar=9)
    s.play('clarinet', middle, 84, bar=9)
    last = "-:1 A5:.5 G#5 A5 F#6:1.5! | E6:.5 D6:1 B5:.5 A5 G5:1.5 | F#5:.5 A5 D6:1 E6:.5 D6 C#6:1 | D6:1! -:1 A5:1'! D6:1'!"
    s.play('trumpet', last, 100, bar=13, up=-1)
    s.play('strings', last, 100, bar=13)
    s.play('violin', last, 96, bar=13)
    s.play('trombone', last, 82, bar=13, up=-2)
    chords = ['D4 F#4 A4', 'D4 F#4 A4', 'D4 G4 B4', 'C#4 E4 G4', 'D4 F#4 A4', 'D4 F#4 B4', 'D4 G4 B4', 'C#4 E4 G4',
              'D4 G4 B4', 'D4 F#4 A4', 'D4 E4 G4', 'C#4 E4 G4', 'D4 F#4 A4', 'D4 G4 B4', 'D4 F#4 A4/C#4 E4 G4']
    s.comp('horn', chords, [(1, .35, 'all', 0), (3, .35, 'all', 0)], 74)
    s.comp('accordion', chords, [(1, .35, 'all', 0), (1.5, .3, 'all', -8), (3, .35, 'all', 0), (3.5, .3, 'all', -8)], 62)
    s.play('tuba', """D2:1' -:1 A1' -:1 | D2' -:1 F#2' A2' | G2' -:1 D2' -:1 | A1' -:1 E2' A1' | D2' -:1 A1' -:1 | B1' -:1 F#2' B1' | E2' -:1 G2' -:1 | A1' -:1 A1:.5' B1' C#2:1' |
        G1' -:1 D2' -:1 | D2' -:1 A1' -:1 | E2' -:1 G2' -:1 | A1' -:1 A1:.5' G2' F#2' E2' | D2:1' -:1 A1' -:1 | G1' -:1 D2' -:1 | A1' -:1 A1' -:1 | D2'! -:1 A1'! D2'!""", 104)
    s.play('piccolo', "-:2 F#6:.25 G6 A6 B6 A6:.5 F#6 | D6:1' -:3 | -:4 | -:2 E6:.25 F#6 G6 A6 G6:.5 E6 | -:2 F#6:.25 G6 A6 B6 A6:.5 F#6 | D6:1' -:3 | -:4 | -:2 A5:.25 B5 C#6 D6 E6 F#6 G6 A6", 66)
    s.play('glock', "-:1 A5:.5 G#5 A5 F#6:1.5 | E6:.5 D6:1 -:2.5 | -:4 | -:2 A6:1' D7:1'", 60, bar=13)
    s.play('timpani', "D2:1! -:3", 92)
    s.play('timpani', "D2:1! -:3 | -:4 | A2:.25 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 A2 | D2:1! -:1 A2:1! D2:1!", 84, bar=13)
    s.play('brass', "-:2 A3+C#4+G4:1'! D4+F#4+A4:1'!", 96, bar=16)
    s.kit = 'orchestra'
    for bar in range(1, 16):
        s.drum('snare', 'x.X.x.Xx' if bar % 4 else 'x.X.xxXxxx'[:8], 56, bar=bar)
        s.drum('kick', 'x...x...', 70, bar=bar)
        s.drum('tambourine', '..x...x.', 50, bar=bar)
    for bar in (1, 5, 9, 13):
        s.drum('crash', 'x.......', 62, bar=bar)
    s.drum('snare', 'X...X.X.', 70, bar=16)
    s.drum('crash', '......x.', 66, bar=16)
    s.mix('trumpet', trombone=-5, strings=-3, clarinet=-5, violin=-5, horn=-9, accordion=-11, tuba=-3, piccolo=-10, glock=-10, timpani=-6, brass=-4, drums=-9)
    return s
