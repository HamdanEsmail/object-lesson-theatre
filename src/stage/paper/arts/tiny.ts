import { BLUE, DEEP, GREEN, LEAF, NAVY, ORANGE, PINK, RED, SLATE, STEEL, TEAL, WHITE, YELLOW, around, dot, egg, line, move, pale, path, shine, slab, teeth } from './pen';

/** A paper ball with a rim of its darker colour. */
const ball = (x: number, y: number, r: number, dark: string, light: string) => dot(x, y, r, dark) + dot(x - r * 0.06, y - r * 0.07, r * 0.86, light) + shine(x - r * 0.38, y - r * 0.42, r * 0.24, r * 0.14, -40);
const cube = (top: string, left: string, right: string) => path('M100 22L170 58V138L100 178L30 138V58Z', right) + path('M100 22L170 58L100 96L30 58Z', top) + path('M30 58L100 96V178L30 138Z', left);

export const tiny = {
  molecule: line('M100 98L48 52M100 98L154 62M100 98L104 158', SLATE, 17) + ball(48, 52, 29, '#b9c4cf', WHITE) + ball(154, 62, 29, '#b9c4cf', WHITE) + ball(104, 158, 30, '#b83232', '#ef6a58') + ball(100, 98, 41, '#d98a14', YELLOW),
  atom: [0, 60, 120].map((t) => `<ellipse cx="100" cy="100" rx="86" ry="32" fill="none" stroke="${TEAL}" stroke-width="13" transform="rotate(${t} 100 100)"/>`).join('') + ball(84, 88, 25, '#b83232', '#ef6a58') + ball(118, 92, 25, DEEP, '#5fb0ee') + ball(98, 118, 25, '#b83232', '#ef6a58')
    + dot(182, 100, 15, YELLOW) + dot(58, 30, 15, YELLOW) + dot(60, 172, 15, YELLOW),
  electron: teeth(12, 92, 72, '#ffb52e') + dot(100, 100, 66, DEEP) + dot(96, 95, 58, '#4aa3ee') + slab(66, 90, 68, 20, 6, WHITE) + shine(70, 62, 14, 8, -40),
  bubble: pale(0.9, dot(100, 100, 84, '#8ad0ee')) + dot(98, 97, 74, '#c9eefb') + dot(106, 108, 60, '#def6fd') + path('M42 92A60 60 0 0 1 84 42C70 58 58 70 54 94Z', WHITE) + dot(58, 116, 7, WHITE) + path('M148 128A58 58 0 0 1 112 158C128 146 138 138 148 128Z', PINK),
  oxygen: ball(66, 108, 50, '#a82a30', '#ee5b4f') + ball(134, 92, 50, '#a82a30', '#ee5b4f'),
  co2: ball(42, 100, 36, '#a82a30', '#ee5b4f') + ball(158, 100, 36, '#a82a30', '#ee5b4f') + ball(100, 100, 44, '#232838', '#565f78'),
  salt: cube(WHITE, '#dfe8f0', '#aebccb') + pale(0.8, path('M44 78L62 88V118L44 108Z', WHITE)),
  sugar: path('M66 24L142 34L172 92L148 166L70 178L28 112Z', '#e6b9c6') + path('M66 24L142 34L112 84L52 78Z', WHITE) + path('M52 78L112 84L122 172L70 178L28 112Z', '#fbe4ea') + path('M142 34L172 92L112 84Z', '#f6d0da') + pale(0.8, path('M48 98L74 102L78 146L58 134Z', WHITE)),
  starch: egg(100, 104, 84, 70, '#cf9d52', -18) + egg(97, 100, 74, 60, '#f0cd86', -18) + egg(90, 94, 52, 41, '#e3b666', -18) + egg(88, 92, 42, 32, '#f8dfa6', -18) + egg(78, 86, 20, 14, '#d9a857', -18),
  protein: line('M22 150C18 96 60 88 66 122C72 160 104 150 98 108C92 66 60 60 68 36C76 14 116 22 118 58C120 92 150 104 160 78C170 52 184 60 180 84', '#8a3f78', 25) + line('M22 150C18 96 60 88 66 122C72 160 104 150 98 108C92 66 60 60 68 36C76 14 116 22 118 58C120 92 150 104 160 78C170 52 184 60 180 84', '#d772b4', 16)
    + [[22, 146], [66, 126], [98, 104], [70, 38], [118, 62], [160, 78]].map(([x, y]) => dot(x!, y!, 10, YELLOW)).join(''),
  fat: path('M100 18C116 52 166 86 166 128A66 56 0 0 1 34 128C34 86 84 52 100 18Z', '#c98a1c') + path('M99 36C112 66 152 92 152 126A53 44 0 0 1 48 128C46 94 86 66 99 36Z', '#ffcf4a') + shine(74, 118, 11, 25, 18) + dot(118, 146, 7, '#ffe794'),
  soap: line('M104 92C74 104 86 126 62 134C42 140 44 162 20 172', '#b9862e', 19) + line('M112 98C92 116 104 138 78 148C62 156 62 172 44 182', '#b9862e', 19) + line('M104 92C74 104 86 126 62 134C42 140 44 162 20 172', '#ffd667', 11) + line('M112 98C92 116 104 138 78 148C62 156 62 172 44 182', '#ffd667', 11)
    + ball(130, 66, 52, DEEP, '#59b3ef'),
  acid: path('M76 20H124V70L170 160C176 176 168 186 154 186H46C32 186 24 176 30 160L76 70Z', '#d9ecee') + path('M62 104H138L160 158C164 170 158 176 150 176H50C42 176 36 170 40 158Z', '#9ed62f') + path('M62 104C78 96 88 112 104 104C120 96 130 110 138 104L142 114H58Z', '#d3f56f') + slab(68, 12, 64, 16, 7, STEEL)
    + dot(82, 146, 10, '#d3f56f') + dot(114, 134, 8, '#d3f56f') + dot(120, 158, 6, '#d3f56f') + pale(0.8, path('M82 34H92V76L70 116L62 112L82 72Z', WHITE)),
  scissors: move('rotate(24 100 96)', path('M88 104L98 6C110 14 114 40 112 104Z', STEEL), egg(84, 150, 22, 30, '#b83248', 14), egg(84, 150, 11, 18, '#fbe4ea', 14), path('M90 100H112L98 128H84Z', '#d9425c'))
    + move('rotate(-24 100 96)', path('M112 104L102 6C90 14 86 40 88 104Z', WHITE), egg(116, 150, 22, 30, '#d9425c', -14), egg(116, 150, 11, 18, '#fbe4ea', -14), path('M110 100H88L102 128H116Z', '#ee5f78')) + dot(100, 97, 9, SLATE) + dot(98, 95, 4, STEEL),
  germ: line('M166 74C186 62 176 46 194 38M170 92C188 92 186 78 198 80', LEAF, 7) + around(1, () => [40, 66, 92, 118, 144].map((x) => line(`M${x} 66L${x - 6} 44M${x} 142L${x - 6} 164`, LEAF, 6)).join(''))
    + move('rotate(-14 100 104)', slab(16, 62, 164, 82, 41, LEAF), slab(22, 66, 148, 70, 35, '#84cc55'), egg(82, 100, 34, 18, '#b7e87c', 8), dot(132, 88, 9, LEAF), dot(140, 114, 7, LEAF), dot(50, 90, 7, LEAF)),
  virus: around(10, () => line('M100 44V24', '#8c2f63', 9) + egg(100, 18, 13, 8, '#c2437f')) + dot(100, 100, 58, '#8c2f63') + dot(97, 97, 51, '#d8649a') + dot(80, 80, 12, '#f09abf') + dot(118, 92, 14, '#f09abf') + dot(92, 124, 13, '#f09abf') + dot(126, 126, 7, '#f09abf'),
  cell: path('M100 14C152 10 190 48 186 102C184 158 144 190 96 186C44 184 12 148 14 98C14 50 50 16 100 14Z', '#b85c86') + path('M100 26C144 22 176 54 174 102C172 148 140 176 98 174C54 174 24 144 26 98C28 56 58 28 100 26Z', '#fbd0d8')
    + dot(108, 96, 38, '#8a4a9e') + dot(105, 93, 32, '#b67bc8') + dot(98, 86, 12, '#6d347f') + egg(52, 92, 9, 19, ORANGE, 24) + egg(74, 146, 20, 9, ORANGE, 14) + egg(140, 146, 19, 9, ORANGE, -32) + dot(66, 56, 7, TEAL) + dot(152, 74, 6, TEAL) + dot(48, 122, 6, TEAL),
  yeast: egg(82, 112, 62, 68, '#c08a3a', -14) + egg(80, 108, 53, 58, '#f3d08a', -14) + egg(144, 56, 32, 34, '#c08a3a', 24) + egg(143, 54, 25, 27, '#f8dfa6', 24) + dot(92, 118, 22, '#d9a24a') + dot(66, 86, 9, WHITE) + dot(58, 130, 7, '#d9a24a'),
  dna: [30, 58, 86, 114, 142, 170].map((y, i) => line(`M${[64, 86, 70, 62, 84, 72][i]} ${y}H${[136, 114, 130, 138, 116, 128][i]}`, [RED, YELLOW, GREEN, BLUE, YELLOW, RED][i]!, 9)).join('')
    + line('M56 12C56 60 144 60 144 100C144 140 56 140 56 188', NAVY, 17) + line('M144 12C144 60 56 60 56 100C56 140 144 140 144 188', '#4c9be0', 17),
  pigment: path('M54 40L118 20L176 66L168 138L104 180L36 150L22 84Z', LEAF) + path('M54 40L118 20L108 82L22 84Z', '#8fdc5c') + path('M118 20L176 66L108 82Z', '#6cc048') + path('M22 84L108 82L104 180L36 150Z', '#57a83f') + pale(0.6, path('M56 50L98 36L92 70L44 72Z', WHITE)),
  gas: dot(54, 118, 34, '#9dbd2e') + dot(146, 120, 36, '#9dbd2e') + dot(100, 134, 42, '#9dbd2e') + dot(68, 78, 36, '#b9d63c') + dot(128, 72, 40, '#b9d63c') + dot(96, 106, 46, '#cfe95a') + dot(76, 74, 24, '#e6f78c') + dot(126, 66, 23, '#e6f78c') + line('M78 122C88 134 106 130 104 116C102 106 90 108 92 116', '#9dbd2e', 7) + dot(150, 114, 18, '#cfe95a'),
  dust: [[56, 66, 25, 3], [132, 48, 17, 20], [150, 116, 26, 40], [84, 136, 32, 10], [40, 132, 13, 0], [98, 88, 14, 30], [128, 166, 12, 12]].map(([x, y, r, t], i) => teeth(7, r!, r! * 0.72, i % 2 ? '#b9a48c' : '#8f7a66', x!, y!, t!)).join(''),
};
