// Written by tools/sound/pack.py. Do not edit.
import type { Noise, Tune } from './names';

/** Changes with the sounds, so that no browser plays an old file. */
export const EDITION = '4ec9cdb3';
/** Every tune file begins this many seconds before its first bar and ends as many after its last. */
export const BEFORE = 0.25;
/** Second of the click at the head of noises.mp3. */
export const MARK = 0.1;
/** One round, in seconds. */
export const ROUND: Record<Tune, number> = {
  'morning': 17.14285,
  'soap-theme': 30.47619,
  'soap-love': 27.69231,
  'soap-tension': 16.55173,
  'noir-theme': 25.71429,
  'noir-office': 24.00000,
  'noir-tension': 20.00000,
  'inside': 26.66667,
  'gentle': 26.66667,
  'finale': 27.82608,
};
/** Where in noises.mp3: second, length. */
export const PLACE: Record<Noise, readonly [number, number]> = {
  'curtain': [0.4000, 1.2734],
  'drumroll': [1.7634, 2.9985],
  'tada': [4.8518, 1.9299],
  'applause': [6.8717, 3.4478],
  'gasp': [10.4094, 0.8948],
  'laugh': [11.3942, 1.8704],
  'aww': [13.3546, 1.4844],
  'stamp': [14.9290, 0.3787],
  'whoosh': [15.3976, 0.4063],
  'pop': [15.8940, 0.1300],
  'boing': [16.1140, 0.7324],
  'fold': [16.9364, 0.5764],
  'flap': [17.6028, 0.1718],
  'slap': [17.8646, 0.2785],
  'thud': [18.2330, 0.3300],
  'step': [18.6530, 0.1862],
  'knock': [18.9292, 0.6241],
  'sniff': [19.6433, 0.6000],
  'heartbeat': [20.3332, 0.4650],
  'door': [20.8882, 1.0638],
  'phone': [22.0420, 1.6120],
  'lamp': [23.7440, 0.4693],
  'tick': [24.3032, 0.1289],
  'glass': [24.5221, 0.8790],
  'typewriter': [25.4911, 1.4635],
  'flashbulb': [27.0446, 1.0844],
  'clang': [28.2189, 1.0250],
  'pin': [29.3339, 0.0915],
  'thunder': [29.5154, 2.6367],
  'rain': [32.2421, 3.1766],
  'wind': [35.5087, 2.5564],
  'drip': [38.1551, 0.1700],
  'splash': [38.4151, 0.8724],
  'bubble': [39.3774, 0.6600],
  'zap': [40.1274, 0.3747],
  'ding': [40.5921, 0.9463],
  'sparkle': [41.6284, 1.0207],
  'squeeze': [42.7391, 0.4587],
  'stretch': [43.2878, 0.7997],
  'crack': [44.1775, 0.3166],
  'burst': [44.5842, 0.7802],
  'sizzle': [45.4544, 1.0497],
  'freeze': [46.5940, 1.0029],
  'hum': [47.6870, 1.4829],
  'slide-up': [49.2598, 0.5169],
  'slide-down': [49.8667, 0.6170],
  'click': [50.5737, 0.0348],
  'coin': [50.6985, 0.7726],
  'sting-shock': [51.5611, 1.9858],
  'sting-love': [53.6370, 2.6640],
  'sting-sad': [56.3910, 2.9773],
  'sting-clue': [59.4583, 1.8054],
};
