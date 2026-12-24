import { cardboard } from './cut';

export interface Matter { top: string; low: string; speck: string; specks: number; size: number; /** Never lies quite still. */ alive?: boolean }

/** What things are made of, guessed from their name: colour and grain of the cardboard. */
const KNOWN: [RegExp, Matter][] = [
  [/core|lava|magma|fire/i, { top: '#ffb03a', low: '#e4481c', speck: 'rgba(255,240,150,.6)', specks: 30, size: 9, alive: true }],
  [/space|night/i, { top: '#3b2f78', low: '#1b1446', speck: 'rgba(255,255,255,.85)', specks: 60, size: 3 }],
  [/snow|cream|foam|milk/i, { top: '#ffffff', low: '#dbe8f5', speck: 'rgba(160,190,225,.4)', specks: 40, size: 7 }],
  [/ice|frost|frozen|glacier/i, { top: '#dff6ff', low: '#86cdf0', speck: 'rgba(255,255,255,.75)', specks: 26, size: 11 }],
  [/water|sea|ocean|lake|juice|soup|liquid/i, { top: '#55b8ee', low: '#1e69bd', speck: 'rgba(220,245,255,.45)', specks: 28, size: 7, alive: true }],
  [/fat|butter|oil|cheese|wax/i, { top: '#ffe07a', low: '#f0ad2e', speck: 'rgba(255,250,215,.75)', specks: 34, size: 15 }],
  [/muscle|meat|flesh|blood/i, { top: '#ec6a5e', low: '#b8323f', speck: 'rgba(255,200,185,.35)', specks: 60, size: 6 }],
  [/bone|tooth|enamel|shell|egg/i, { top: '#fff7e4', low: '#e3cfa6', speck: 'rgba(190,155,105,.35)', specks: 40, size: 6 }],
  [/skin|peel|dermis|finger/i, { top: '#ffc9a3', low: '#ee9a72', speck: 'rgba(200,90,70,.28)', specks: 44, size: 5 }],
  [/gr[ae]y|rock|stone|concrete|mantle|asphalt/i, { top: '#aeb4bf', low: '#6d7482', speck: 'rgba(60,65,80,.32)', specks: 40, size: 11 }],
  [/sand|desert|beach/i, { top: '#f9dd9a', low: '#dfae5c', speck: 'rgba(160,110,50,.4)', specks: 110, size: 3 }],
  [/grass|leaf|plant|moss|peas|green/i, { top: '#93d65f', low: '#3f9a3c', speck: 'rgba(235,255,190,.4)', specks: 50, size: 5 }],
  [/crust|toast|chocolate|coffee|wood|bark/i, { top: '#d69250', low: '#94562a', speck: 'rgba(90,45,20,.35)', specks: 50, size: 6 }],
  [/soil|earth|ground|mud|dirt|clay/i, { top: '#a0673c', low: '#5e3a22', speck: 'rgba(245,215,170,.4)', specks: 34, size: 8 }],
  [/floor|tile|carpet/i, { top: '#f0b98a', low: '#c27a4c', speck: 'rgba(255,240,215,.4)', specks: 36, size: 8 }],
  [/street|road|pavement|car park/i, { top: '#9aa3b3', low: '#5d6678', speck: 'rgba(255,255,255,.3)', specks: 50, size: 6 }],
  [/bread|dough|cake|crumb|sponge/i, { top: '#fdeabf', low: '#eec47e', speck: 'rgba(190,130,65,.35)', specks: 60, size: 10 }],
  [/cloud|air|sky|gas|atmosphere|steam|wind/i, { top: '#d5effc', low: '#8fcbee', speck: 'rgba(255,255,255,.75)', specks: 30, size: 10, alive: true }],
  [/metal|iron|steel|spoon|copper|pan|pot/i, { top: '#e4ebf2', low: '#8a99ab', speck: 'rgba(255,255,255,.55)', specks: 30, size: 4 }],
  [/glass|window|prism|lens/i, { top: '#d8f7f2', low: '#7fcfd2', speck: 'rgba(255,255,255,.8)', specks: 14, size: 9 }],
  [/(?<!(concrete|stone|gr[ae]y|ice|wood(en)?|glass|metal) )wall|brick|house|clay/i, { top: '#e58a62', low: '#b3522f', speck: 'rgba(255,225,200,.4)', specks: 40, size: 9 }],
  [/cloth|cotton|wool|paper|fabric|jeans/i, { top: '#8fb4ea', low: '#4b72b8', speck: 'rgba(255,255,255,.35)', specks: 90, size: 3 }],
];
const OTHERS: Matter[] = [
  { top: '#f7b267', low: '#dd7a36', speck: 'rgba(255,240,215,.45)', specks: 40, size: 7 },
  { top: '#6cc5b0', low: '#2f8d80', speck: 'rgba(235,255,245,.4)', specks: 40, size: 7 },
  { top: '#e8879c', low: '#b94a70', speck: 'rgba(255,230,235,.4)', specks: 40, size: 7 },
  { top: '#9a8be0', low: '#5c4aa8', speck: 'rgba(240,235,255,.4)', specks: 40, size: 7 },
];

/** The last fitting word counts: "bread crust" is a crust, "earth's core" is a core. */
export function matterOf(words: string, i = 0): Matter {
  let best: Matter | null = null, far = -1;
  for (const [re, m] of KNOWN) {
    const at = words.search(re);
    if (at > far) [best, far] = [m, at];
  }
  return best ?? OTHERS[i % OTHERS.length]!;
}
export const boardOf = (m: Matter, w = 1024, h = 200): HTMLCanvasElement => cardboard(m.top, m.low, { colour: m.speck, n: m.specks, size: m.size }, w, h);
