"""The soap opera. Every tune of "Object Lesson" is made of the same six notes, the wink and the sigh:

    A G# A | F  E D      the wink (a step down and back), a leap that is too big, and two steps home

Here it wears a red dress: tango for the title, a waltz for love, an organ for everything that can go wrong.
"""
from orchestra import Score


def soap_theme():
    """Tango. Hits with the first letter of the title; ends on the two stabs every tango ends on."""
    s = Score(bpm=126, bars=16, seed=4, room=.6)
    melody = """
        -:1 A4:.5 G#4 A4 F5:1.5!    | E5:.5 D5:1 -:1 A4:.5 G#4 A4   | G5:1.5! F5:.5 E5 D5:1.5    | C#5:1 E5:.5 G5 Bb5:1! A5:1 |
        -:1 A4:.5 G#4 A4 F5:1.5!    | E5:.5 D5:1 F#5:.5 A5 C6 Eb6:1!| D6:1.5 Bb5:.5 G5:1 F5      | E5:.5 C#5 A4 E5 D5:2 |
        A5:.75 G5:.25 F5:1 C5 F5    | G5:.75 F5:.25 E5:1 C5:2       | Bb5:.75 A5:.25 G5:1 D5 G5  | A5:.5! G#5 A5 C#6 E6:1! -:1 |"""
    high = "-:1 A5:.5 G#5 A5 F6:1.5! | E6:.5 D6:1 Bb5:.5 A5 G5:1.5 | F5:.5 E5 D5 C#5 E5:1 A4 | D5:1 -:3"
    s.play('violin', melody, 100)
    s.play('strings.tune', melody, 84, up=-1)
    s.play('strings.tune', high, 92, bar=13)
    s.play('violin', high, 104, bar=13)
    s.play('bandoneon', melody, 78, bar=1)
    s.play('bandoneon', high, 84, bar=13, up=-1)
    s.play('trumpet', "-:1 A4:.5 G#4 A4 F5:1.5! | E5:.5 D5:1 -:2.5 | -:4 | -:2 A4+C#5+E5:1' D4+A4+D5:1'!", 82, bar=13)

    chords = ['D3 F3 A3', 'D3 F3 A3', 'G3 Bb3 D4', 'A3 C#4 G4', 'D3 F3 A3', 'F#3 C4 D4', 'G3 Bb3 D4', 'A3 C#4 G4/D3 F3 A3',
              'F3 A3 C4', 'E3 G3 C4', 'G3 Bb3 D4', 'A3 C#4 G4', 'D3 F3 A3', 'G3 Bb3 E4', 'A3 C#4 G4']
    s.comp('piano', chords, [(0, .3, 'all', 14), (1.5, .3, 'all', -4), (2, .3, 'all', 4), (3, .3, 'all', 0)], 74)
    s.comp('strings', chords, [(1, .35, 'all', 0), (3, .35, 'all', 4), (3.5, .3, 'all', -8)], 62)
    s.play('bass', """D2:1.5 A2:.5 D3:1 A2 | D2:1.5 A2:.5 D3:1 C3 | Bb2:1.5 G2:.5 D3:1 G2 | A2:1.5 E2:.5 A2:1 C#3 |
        D2:1.5 A2:.5 D3:1 A2 | D2:1.5 A2:.5 F#2:1 A2 | G2:1.5 D3:.5 Bb2:1 G2 | A2:1.5 E2:.5 D2:1 D2 |
        F2:1.5 C3:.5 A2:1 F2 | C3:1.5 G2:.5 E2:1 C2 | G2:1.5 D3:.5 Bb2:1 G2 | A2:1 A2 A2:.5 G2 F2 E2 |
        D2:1.5 A2:.5 D3:1 A2 | G2:1.5 D3:.5 Bb2:1 G2 | A2:1.5 E2:.5 A2:1 A2 | D2:1 -:1 A2:1'! D2:1'!""", 96)
    s.play('piano', "D2+D3+A3+D4+F4:.6!", 100)
    s.play('piano', "-:2 A2+E3+A3+C#4+G4:1'! D2+A2+D3+F3+A3+D4:1'!", 100, bar=16)
    s.play('strings.tune', "-:2 A3+C#4+E4+G4:1'! D3+A3+D4+F4:1'!", 104, bar=16)
    s.play('timpani', "D2:1! -:3", 96)
    s.play('timpani', "-:2 A2:1! D2:1!", 100, bar=16)
    s.play('harp', "-:3 A3:.125 C#4 E4 G4 A4 C#5 E5 G5", 72, bar=12)
    s.kit = 'orchestra'
    s.drum('snare', 'x..x x.x.' .replace(' ', '') + '', 46, times=1)
    for bar in range(1, 16):
        s.drum('snare', 'X..xx.xo', 44, bar=bar)
        s.drum('tambourine', '..x...x.', 40, bar=bar)
    s.mix('violin', strings_tune=-4, bandoneon=-4, trumpet=-5, piano=-7, strings=-10, bass=-3, timpani=-4, harp=-6, drums=-14)
    return s


def soap_love():
    """A waltz with far too much feeling. The wink is the first bar, in slow motion."""
    s = Score(bpm=104, bars=16, beats=3, seed=5, room=.75, wet=.75)
    melody = """A4:1 G#4 A4 | F#5:3 | E5:1 D5 C#5 | D5:2 B4:1 | B4:1 A#4 B4 | G5:3 | F#5:1 E5 G5 | F#5:2 D5:1 |
        B5:2 A5:.5 G5 | Bb5:2 A5:.5 G5 | A5:2 F#5:1 | D#5:1 F#5 A5 | G5:1.5 F#5:.5 E5:1 | C#5:1 E5 G5 | F#5:.5 E5 D5:2 | -:3"""
    s.play('violin', melody, 98, hold=1.04)
    s.play('cello', "-:3 | -:1 A3 D4 | C#4:3 | B3:3 | -:3 | -:1 B3 E4 | A3:3 | D4:2 C4:1 | B3:3 | Bb3:3 | A3:3 | A3:3 | G3:3 | A3:3 | F#3:3 | A3:1 G3 E3", 80)
    chords = ['A2 E3 G3 C#4', 'D3 A3 D4 F#4', 'F#2 A#3 C#4 E4', 'B2 F#3 B3 D4', 'E3 G3 B3 D4', 'E2 B2 G3 B3', 'A2 E3 G3 C#4', 'D3 F#3 A3 C4',
              'G2 D3 G3 B3', 'G2 D3 G3 Bb3', 'D3 F#3 A3 D4', 'B2 F#3 A3 D#4', 'E2 B2 G3 B3', 'A2 E3 G3 C#4', 'D3 A3 D4 F#4', 'A2 E3 G3 C#4']
    s.comp('guitar', chords, [(0, 1, 0, 14), (1, .9, 1, -4), (1, .9, 2, -4), (1, .9, 3, 0), (2, .9, 1, -6), (2, .9, 2, -6), (2, .9, 3, -4)], 78)
    s.comp('harp', chords, [(i * .5, 1.2, n, -3 * (i % 2)) for i, n in enumerate((0, 1, 2, 3, 2, 1))], 50)
    s.comp('warm', chords, [(0, 3, 'all', 0)], 52)
    s.play('choir', "D5+B4+G4:3 | D5+Bb4+G4:3 | D5+A4+F#4:3 | D#5+A4+F#4:3", 58, bar=9)
    s.play('celesta', "-:1 F#6:.5 A6 D7:1", 46, bar=2)
    s.play('celesta', "-:1 G6:.5 B6 E7:1", 46, bar=6)
    s.play('harp', "A3:.25 B3 C#4 E4 G4 A4 C#5 E5 G5 A5 C#6 E6", 66, bar=16)
    s.mix('violin', cello=-6, guitar=-5, harp=-11, warm=-12, choir=-9, celesta=-12)
    return s


def soap_tension():
    """Somebody is at the door, and it is not the postman. An organ, creeping strings, the wink in the cellar."""
    s = Score(bpm=116, bars=8, seed=6, room=.8, wet=.7)
    s.play('pizz', """D3:.5 Eb3 D3 Db3 D3 Eb3 D3 Ab3 | D3 Eb3 D3 Db3 D3 F3 E3 Eb3 | D3 Eb3 D3 Db3 D3 Eb3 D3 Ab3 | D3 Eb3 D3 Db3 D3 F3 E3 Eb3 |
        E3 F3 E3 Eb3 E3 F3 E3 Bb3 | F3 F#3 F3 E3 F3 F#3 F3 B3 | A2 Bb2 A2 G#2 A2 Bb2 A2 E3 | A2:.5 -:3.5""", 84)
    s.play('cello', "D2:2 D2 | D2 D2 | D2 D2 | D2 D2 | E2 E2 | F2 F2 | A2 A2 | A2:1 -:3", 66)
    s.comp('tremolo', ['D3 F3 A3', 'D3 F3 G#3', 'D3 F3 A3', 'D3 F3 B3', 'E3 G3 Bb3 C#4', 'F3 Ab3 B3 D4', 'A3 C#4 E4 G4'], [(0, 4, 'all', 0)], 60)
    s.play('trombone', """-:1 A3:.5 G#3 A3 F4:1.5! | E4:.5 D4:1.5 -:2 | -:1 A3:.5 G#3 A3 G4:1.5! | F4:.5 D4:1.5 -:2 |
        -:1 Bb3:.5 A3 Bb3 G4:1.5! | -:1 B3:.5 A#3 B3 Ab4:1.5!""", 86)
    s.play('organ', "D3+A3+D4+F4:1! -:3 | -:4 | D3+A3+B3+F4:1! -:3 | -:4 | C#3+G3+Bb3+E4:1! -:3 | D3+Ab3+B3+F4:1! -:3", 84)
    # three stabs, silence, and one last pluck
    s.play('strings', "A3+C#4+G4+Bb4:1'! -:.5 A3+C#4+G4+Bb4:.5'! -:1 A4:.5' G#4' | A4+C#5+G5+Bb5:1'! -:3", 104, bar=7)
    s.play('brass', "A2+E3+G3+C#4:1'! -:.5 A2+E3+G3+C#4:.5'! -:2 | A2+E3+G3+C#4:1'! -:3", 92, bar=7)
    s.play('timpani', "D2:1! -:3 | -:4 | D2:1! -:3 | -:4 | E2:1! -:3 | F2:1! -:3 | A2:1! -:.5 A2:.5! -:2 | A2:1! -:3", 88)
    s.play('bassoon', "-:2 A2:.5' G#2' G2:1'", 88, bar=8)
    s.mix('trombone', pizz=-3, cello=-8, tremolo=-10, organ=-7, strings=-1, brass=-5, timpani=-4, bassoon=-2)
    return s
