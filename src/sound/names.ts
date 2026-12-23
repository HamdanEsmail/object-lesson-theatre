/** Every noise and every piece of music the stage may ask for. */
export const NOISES = [
  // theatre
  'curtain', 'drumroll', 'tada', 'applause', 'gasp', 'laugh', 'aww', 'stamp', 'whoosh', 'pop', 'boing', 'fold', 'flap',
  // people
  'slap', 'thud', 'step', 'knock', 'sniff', 'heartbeat',
  // house
  'door', 'phone', 'lamp', 'tick', 'glass', 'typewriter', 'flashbulb', 'handcuffs', 'pin', 'thunder', 'rain', 'wind',
  // inside
  'drip', 'splash', 'bubble', 'zap', 'ding', 'sparkle', 'squeeze', 'stretch', 'crack', 'burst', 'sizzle', 'freeze', 'hum', 'slide-up', 'slide-down', 'click', 'coin',
  // music that comments
  'sting-shock', 'sting-love', 'sting-sad', 'sting-clue',
] as const;
export type Noise = (typeof NOISES)[number];

/** Loops. The desk fades from one to the next. */
export const TUNES = [
  'morning', // the things wake up
  'soap-theme', 'soap-love', 'soap-tension',
  'noir-theme', 'noir-office', 'noir-tension',
  'inside', // curious, light, for the paper model
  'gentle', // for serious questions
  'finale',
] as const;
export type Tune = (typeof TUNES)[number];
