import { BLUE, BROWN, GREEN, GREY, INK, ORANGE, RED, SLATE, STEEL, VIOLET, WHITE, YELLOW, around, dot, egg, line, pale, path, shine, slab, teeth } from './pen';

export const energy = {
  flame: path('M104 8C112 50 164 74 160 126C158 166 130 190 100 190C68 190 40 166 40 126C40 98 58 84 64 58C76 68 82 78 82 90C98 70 104 40 104 8Z', '#d8371f')
    + path('M106 54C112 84 142 98 140 134C138 164 122 182 100 182C76 182 58 164 58 136C58 118 68 108 74 96C82 102 86 110 86 118C100 102 106 80 106 54Z', ORANGE)
    + path('M102 106C108 126 124 132 122 152C120 170 112 178 100 178C86 178 76 168 78 150C80 138 98 130 102 106Z', YELLOW) + path('M100 146C106 156 110 158 108 168C106 176 94 176 92 168C90 160 98 156 100 146Z', '#fff3b0'),
  bulb: around(8, () => line('M100 2V12', YELLOW, 8), 100, 78, 22.5) + path('M76 136C76 116 48 106 48 76A52 52 0 0 1 152 76C152 106 124 116 124 136Z', '#ffb82e') + path('M82 132C82 112 56 102 56 76A44 44 0 0 1 144 76C144 102 118 112 118 132Z', '#ffe27a')
    + line('M88 130L82 92L94 102L100 90L106 102L118 92L112 130', ORANGE, 5) + slab(74, 134, 52, 13, 5, STEEL) + slab(76, 148, 48, 12, 5, GREY) + slab(80, 161, 40, 11, 5, STEEL) + path('M86 172H114L106 184H94Z', SLATE) + shine(74, 62, 9, 17, 28),
  battery: slab(78, 16, 44, 22, 6, GREY) + slab(48, 32, 104, 156, 14, '#2d3550') + slab(48, 32, 104, 58, 14, '#e8a33a') + slab(48, 74, 104, 18, 0, '#f7c65b') + path('M108 96L76 142H98L92 176L126 126H104Z', YELLOW)
    + line('M100 48V66M91 57H109', WHITE, 7) + pale(0.35, slab(58, 40, 12, 140, 6, WHITE)),
  plug: line('M100 150C100 190 160 170 170 192', INK, 13) + slab(70, 14, 13, 50, 5, STEEL) + slab(117, 14, 13, 50, 5, STEEL) + path('M48 58H152V96C152 128 130 144 116 150H84C70 144 48 128 48 96Z', '#e5533f') + slab(48, 54, 104, 18, 6, '#ff8a66') + slab(84, 146, 32, 18, 5, '#a93026') + shine(66, 98, 6, 18, 8),
  magnet: path('M26 30H74V104A26 26 0 0 0 126 104V30H174V104A74 74 0 0 1 26 104Z', RED) + path('M36 74H60V104A40 40 0 0 0 76 137L64 160A66 66 0 0 1 36 104Z', '#ff7a63') + path('M26 26H74V64H26ZM126 26H174V64H126Z', STEEL) + path('M26 26H74V38H26ZM126 26H174V38H126Z', WHITE),
  spark: teeth(8, 92, 34, ORANGE) + teeth(8, 74, 30, YELLOW, 100, 100, -67.5) + teeth(4, 66, 18, '#fff6c4') + dot(100, 100, 17, WHITE),
  spring: [40, 66, 92, 118, 144].map((y) => line(`M46 ${y + 8}C60 ${y + 26} 140 ${y + 18} 154 ${y}`, SLATE, 11) + line(`M46 ${y + 8}C46 ${y - 12} 154 ${y - 18} 154 ${y}`, STEEL, 13)).join('') + slab(38, 14, 124, 15, 7, GREY) + slab(38, 170, 124, 15, 7, GREY),
  lamp: slab(56, 172, 88, 14, 7, BROWN) + line('M100 172V104', '#d9a441', 11) + dot(100, 140, 13, '#e8b84a') + path('M70 22H130L170 108H30Z', '#c9503f') + path('M70 22H112L134 108H30Z', '#e8705a') + pale(0.8, path('M42 108H158L164 122H36Z', '#ffe89a')),
  mirror: slab(88, 128, 24, 62, 11, '#a5692f') + egg(100, 80, 62, 72, '#d9a03a') + egg(100, 80, 52, 62, '#eec35f') + egg(100, 80, 46, 56, '#a9d8ea') + pale(0.75, path('M66 100L108 32L124 34L74 116Z', WHITE), path('M92 126L136 58L140 70L102 132Z', WHITE)),
  prism: path('M4 118L74 98L78 108L6 130Z', WHITE) + [[RED, 92], [ORANGE, 103], [YELLOW, 114], [GREEN, 125], [BLUE, 136], [VIOLET, 147]].map(([c, y], i) => path(`M124 ${94 + i * 3.4}L196 ${y}V${Number(y) + 11}L124 ${98 + i * 3.4}Z`, String(c))).join('')
    + pale(0.92, path('M100 22L172 160H28Z', '#a9dcf0')) + path('M100 22L118 56L72 160H28Z', '#d5f2fb') + pale(0.6, path('M96 46L104 60L62 146H48Z', WHITE)),
};
