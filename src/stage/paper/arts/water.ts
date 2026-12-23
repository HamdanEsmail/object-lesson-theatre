import { BLUE, DEEP, GREEN, NAVY, ORANGE, RED, SKY, VIOLET, WHITE, YELLOW, around, dot, egg, line, move, pale, path, shine } from './pen';

const DROP = 'M100 14C112 44 160 88 160 126A60 58 0 0 1 40 126C40 88 88 44 100 14Z';
const FLAKE = line('M100 100V22M100 48L80 32M100 48L120 32M100 72L84 60M100 72L116 60', '#d9f1ff', 11);
const puff = (x: number, y: number, r: number, fill: string) => dot(x, y, r, fill);

export const water = {
  drop: path(DROP, DEEP) + path('M100 30C110 56 148 92 148 124A48 46 0 0 1 60 142C96 150 128 122 118 84C114 66 104 48 100 30Z', BLUE)
    + shine(66, 122, 9, 26, 14) + shine(80, 158, 8, 5, 30),
  wave: path('M12 176V120C40 44 116 14 158 58C182 86 168 116 146 114C152 92 128 78 110 98C88 124 124 158 188 146V176Z', NAVY)
    + path('M12 176V140C44 74 106 44 146 70C120 60 86 88 90 122C94 150 134 164 188 158V176Z', BLUE)
    + path('M12 176V160C50 108 60 150 104 160C140 168 160 166 188 168V176Z', SKY)
    + path('M158 58C182 86 168 116 146 114C156 96 144 72 118 62C132 52 148 50 158 58Z', WHITE) + dot(176, 44, 7, WHITE) + dot(188, 64, 5, WHITE) + dot(150, 34, 5, WHITE),
  steam: [[56, 0], [100, -14], [144, 4]].map(([x, y], i) => move(`translate(${x} ${y})`,
    path('M-6 184C-40 150 26 128 -4 92C-24 66 -6 44 8 26C2 52 34 66 26 98C20 124 -10 146 12 184Z', i === 1 ? WHITE : '#dbe9f2'))).join(''),
  ice: path('M100 20L176 58V142L100 182L24 142V58Z', '#5fb4e6') + path('M100 20L176 58L100 98L24 58Z', '#e3f7ff') + path('M24 58L100 98V182L24 142Z', '#a6def8')
    + pale(0.7, path('M38 78L58 88V122L38 112Z', WHITE), path('M100 32L140 52L122 61L84 40Z', WHITE)) + pale(0.55, line('M126 150L156 100M146 154L162 126', WHITE, 6)),
  snowflake: around(6, () => line('M100 100V22M100 48L80 32M100 48L120 32M100 72L84 60M100 72L116 60', '#7cc4ee', 19)) + around(6, () => FLAKE) + dot(100, 100, 15, WHITE),
  cloud: puff(58, 124, 38, '#c3d5e6') + puff(146, 122, 40, '#c3d5e6') + puff(100, 92, 52, '#dce9f3') + path('M58 162A38 38 0 0 1 40 92H160A40 40 0 0 1 146 162Z', '#dce9f3')
    + puff(64, 116, 32, WHITE) + puff(104, 88, 44, WHITE) + puff(138, 118, 30, WHITE) + path('M50 142C70 156 130 156 156 140L140 100H64Z', WHITE),
  lightning: path('M118 10L42 112H90L70 190L160 78H108L138 10Z', ORANGE) + path('M116 20L58 102H102L84 162L144 88H94L126 20Z', YELLOW) + pale(0.7, path('M112 28L74 92H88L118 28Z', WHITE)),
  wind: line('M18 74H122C152 74 154 36 126 36C110 36 104 50 110 58', '#9fc9dd', 17) + line('M36 104H160C192 104 192 146 162 146C146 146 140 132 148 124', SKY, 17)
    + line('M22 134H104C128 134 128 168 106 168C94 168 90 158 94 152', '#c9e6f0', 15),
  rainbow: [[84, RED], [72, ORANGE], [60, YELLOW], [48, GREEN], [36, BLUE], [24, VIOLET]].map(([r, c]) => line(`M${100 - Number(r)} 136A${r} ${r} 0 0 1 ${100 + Number(r)} 136`, String(c), 13)).join('')
    + [[22, 140], [44, 134], [34, 150], [58, 148], [142, 148], [156, 134], [178, 140], [166, 150]].map(([x, y]) => dot(x!, y!, 17, WHITE)).join(''),
  puddle: egg(100, 128, 88, 40, DEEP) + egg(96, 123, 76, 31, BLUE) + egg(88, 118, 48, 17, SKY) + shine(66, 112, 20, 6, -8) + path('M136 36C142 52 156 66 156 80A20 20 0 0 1 116 80C116 66 130 52 136 36Z', BLUE) + shine(126, 78, 4, 10, 12),
};
