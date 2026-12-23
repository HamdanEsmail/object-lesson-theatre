import { BLUE, DEEP, GREEN, GREY, LEAF, NAVY, ORANGE, RED, SKY, SLATE, STEEL, WHITE, YELLOW, dot, line, move, pale, path, shine, slab, teeth } from './pen';

const PANEL = slab(8, 76, 56, 48, 4, NAVY) + slab(13, 81, 21, 17, 2, BLUE) + slab(38, 81, 21, 17, 2, BLUE) + slab(13, 102, 21, 17, 2, BLUE) + slab(38, 102, 21, 17, 2, BLUE);

export const sky = {
  sun: teeth(14, 94, 64, ORANGE) + teeth(14, 82, 62, YELLOW, 100, 100, -77) + dot(100, 100, 58, '#ffb52e') + dot(98, 98, 51, '#ffd95a') + shine(78, 76, 18, 9, -40),
  moon: dot(100, 100, 84, '#b9bfcc') + dot(97, 97, 77, '#e9e6dc') + dot(70, 74, 19, '#cbc9c4') + dot(126, 62, 11, '#cbc9c4') + dot(118, 126, 25, '#cbc9c4') + dot(64, 134, 12, '#cbc9c4') + dot(152, 98, 8, '#cbc9c4')
    + dot(73, 77, 14, '#dad7cf') + dot(121, 130, 19, '#dad7cf'),
  earth: dot(100, 100, 85, DEEP) + dot(97, 97, 78, BLUE) + path('M40 62C60 30 96 28 104 46C112 60 92 66 90 80C88 94 66 88 62 104C54 98 36 84 40 62Z', GREEN)
    + path('M112 84C134 72 166 82 168 100C166 128 146 156 130 152C116 146 124 124 112 116C102 108 98 92 112 84Z', GREEN) + path('M62 124C80 120 88 138 80 152C74 160 62 150 60 142C58 134 56 128 62 124Z', LEAF)
    + pale(0.85, path('M34 116C54 106 62 116 82 112C70 124 48 126 34 116Z', WHITE), path('M118 58C132 48 150 54 158 64C144 68 128 68 118 58Z', WHITE)) + shine(62, 56, 14, 7, -42),
  planet: line('M20 126C-6 158 60 160 122 116C176 78 210 34 164 50', '#e6b35c', 14) + dot(100, 100, 58, '#c25d48') + path('M46 84C80 98 130 90 154 78A58 58 0 0 1 158 96C128 110 80 114 43 104Z', '#eb8d5f')
    + path('M52 132C84 138 124 132 148 122A58 58 0 0 1 128 151C104 156 76 152 62 144Z', '#eb8d5f') + line('M20 126C6 150 60 152 122 116C150 96 172 74 178 60', '#ffd98a', 13) + shine(76, 70, 13, 7, -40),
  star: teeth(5, 92, 42, ORANGE, 100, 106) + teeth(5, 78, 36, YELLOW, 100, 106) + pale(0.6, path('M100 34L88 88L50 90Z', WHITE)),
  rocket: path('M72 146C70 176 90 176 100 194C110 176 130 176 128 146Z', ORANGE) + path('M84 146C84 164 94 166 100 178C106 166 116 164 116 146Z', YELLOW) + path('M66 96L32 142V160L72 142ZM134 96L168 142V160L128 142Z', '#b52f3a')
    + path('M100 8C140 40 144 100 128 150H72C56 100 60 40 100 8Z', WHITE) + path('M100 8C120 24 130 46 134 66H66C70 46 80 24 100 8Z', RED) + dot(100, 92, 21, SLATE) + dot(100, 92, 14, SKY) + path('M94 122H106V160H94Z', RED),
  satellite: move('rotate(-24 100 100)', line('M56 100H144', GREY, 9), PANEL, move('translate(128 0)', PANEL), slab(74, 66, 52, 68, 8, STEEL), slab(82, 76, 36, 22, 4, '#e8b84a'), line('M100 134V150', GREY, 7), path('M74 150A26 20 0 0 0 126 150Z', WHITE), dot(100, 172, 6, RED)),
};
