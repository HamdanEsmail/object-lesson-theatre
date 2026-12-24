/**
 * The closed vocabulary of a screenplay. The writer may only use these words, the reader drops everything else,
 * and the stage has a picture for each of them. The handbook for the writer prints its tables from this file,
 * so the three can never drift apart.
 */

export const FILMS = {
  soap: { ticket: 'Soap opera', tease: 'Love, thunder and a slap' },
  detective: { ticket: 'Detective case', tease: 'Rain, a lamp and three suspects' },
} as const;
export type FilmKind = keyof typeof FILMS;

/** How somebody feels while speaking. Face, body and resting hands follow from it. */
export const MOODS = {
  calm: 'at ease',
  happy: 'beaming',
  proud: 'chest out, chin up',
  smug: 'half-closed eyes, thin smile',
  sly: 'one raised brow, looks sideways',
  loving: 'melting, hearts in the eyes',
  sad: 'hanging brows, trembling mouth',
  crying: 'tears run',
  hurt: 'wounded pride, turns half away',
  scared: 'wide eyes, small, shivers',
  shocked: 'eyes and mouth wide open, jumps back',
  angry: 'low brows, swells up, a vein',
  grumpy: 'heavy lids, pulled-down mouth',
  stern: 'fixed stare, quiet',
  puzzled: 'crooked brows, tilted',
  tired: 'nearly asleep',
} as const;
export type Mood = keyof typeof MOODS;

/** One movement of the hands during the line. */
export const GESTURES = {
  point: 'points at the one spoken to',
  shrug: 'both palms up',
  cross: 'crosses the arms',
  hips: 'hands on the hips',
  heart: 'hand on the heart',
  beg: 'folded hands',
  wave: 'waves',
  slam: 'fist on the table, everything jumps',
  swoon: 'back of the hand to the forehead',
  whisper: 'hand beside the mouth, leans in',
  think: 'hand at the chin',
  reach: 'reaches out, longing',
  hide: 'covers the eyes, peeps through',
  show: 'presents with an open palm',
  fists: 'shakes both fists',
  stop: 'flat hand: stop',
  yawn: 'an enormous yawn with stretched arms, no word needed',
} as const;
export type Gesture = keyof typeof GESTURES;

/** Costumes, cut from paper. */
export const WEARS = {
  fedora: 'grey hat of a detective or a crook',
  trench: 'beige trench coat',
  cap: 'police cap with a star',
  badge: "sheriff's star on the chest",
  eyepatch: 'black, over one eye',
  stripes: "prisoner's stripes",
  glasses: 'round',
  monocle: 'on a chain',
  moustache: 'curled',
  scarf: 'long',
  tie: 'loosened tie',
  bow: 'black bow tie',
  chain: 'thick gold chain',
  flower: 'red rose in the hair',
  pearls: 'string of pearls',
  hoops: 'big golden earrings',
  lipstick: 'red lips and long lashes',
  curlers: 'pink',
  crown: 'small, golden',
  cape: 'black with red lining',
  tophat: "villain's top hat",
  veil: "widow's veil",
  doctor: 'stethoscope and white cap',
  bandage: 'bandage and plaster',
} as const;
export type Wear = keyof typeof WEARS;

/** Synthetic voices. None of them belongs to a real person. */
export const VOICES = {
  velvet: 'deep, warm, slow man; the narrator of soap operas',
  noir: 'low, dry, tired man; a detective',
  brass: 'big booming man, sure of himself',
  reed: 'thin, nervous man, talks fast',
  honey: 'charming man, too friendly',
  romeo: 'passionate young man, sighs, always in love',
  rust: 'old creaky man who has seen everything',
  dove: 'soft young woman, close to tears',
  silk: 'low, elegant, dangerous woman',
  matron: 'loud, bossy older woman with a warm heart',
  crisp: 'sharp, quick, exact woman; a partner or a doctor',
  granny: 'old woman, sly and kind',
  chirp: 'bright, quick, cheerful young woman',
  squeak: 'tiny funny creature',
  hush: 'very calm person who says little',
} as const;
export type Voice = keyof typeof VOICES;

/** Ready-made paper pictures. Everything else has to be drawn, which costs time. */
export const ARTS = {
  // water and weather
  drop: 'drop of water', wave: 'water wave', steam: 'steam', ice: 'ice cube', snowflake: 'snowflake', cloud: 'cloud',
  lightning: 'lightning', wind: 'gust of wind', rainbow: 'rainbow', puddle: 'puddle of water',
  // sky
  sun: 'sun', moon: 'moon', earth: 'Earth', planet: 'planet', star: 'star', rocket: 'rocket', satellite: 'satellite',
  // fire, light, electricity
  flame: 'flame', bulb: 'light bulb', battery: 'battery', plug: 'plug', magnet: 'magnet', spark: 'spark', spring: 'metal spring',
  lamp: 'lamp', mirror: 'mirror', prism: 'glass prism',
  // too small to see
  molecule: 'molecule', atom: 'atom', electron: 'electron', bubble: 'bubble', oxygen: 'oxygen', co2: 'carbon dioxide',
  salt: 'salt crystal', sugar: 'sugar crystal', starch: 'starch grain', protein: 'protein thread', fat: 'drop of fat', soap: 'soap molecule with a head and a tail', soapball: 'ball of soap with dirt inside',
  acid: 'acid', scissors: 'pair of scissors (an enzyme)', germ: 'bacterium', virus: 'virus', cell: 'cell', yeast: 'yeast cell', dna: 'DNA',
  pigment: 'grain of colour', gas: 'puff of gas', dust: 'dust',
  // body
  brain: 'brain', nerve: 'nerve', heart: 'heart', lungs: 'lungs', stomach: 'stomach', gut: 'gut', eye: 'eye', ear: 'ear', nose: 'nose',
  tongue: 'tongue', tooth: 'tooth', bone: 'bone', muscle: 'muscle', skin: 'piece of skin', hair: 'hair', finger: 'finger', hand: 'hand',
  foot: 'foot', blood: 'blood cell', vessel: 'blood vessel', person: 'person', baby: 'baby',
  // nature
  leaf: 'leaf', tree: 'tree', root: 'root', seed: 'seed', flower: 'flower', bee: 'bee', mosquito: 'mosquito', bird: 'bird', fish: 'fish', cat: 'cat', dog: 'dog',
  cow: 'cow', rock: 'rock', mountain: 'mountain', volcano: 'volcano', sea: 'sea', river: 'river', sand: 'sand', air: 'air',
  // things
  coin: 'coin', money: 'banknote', letter: 'letter', key: 'key', lock: 'padlock', clock: 'clock', calendar: 'calendar', phone: 'phone',
  tower: 'radio tower', computer: 'computer', house: 'house', shop: 'shop', factory: 'factory', car: 'car', boat: 'boat', plane: 'plane',
  bag: 'shopping bag', box: 'box', gear: 'gear wheel', rope: 'rope', door: 'door', wall: 'brick wall', bucket: 'bucket', pot: 'cooking pot',
  fridge: 'fridge', oven: 'oven', fan: 'fan', tub: 'bathtub', seat: 'theatre seat', duck: 'rubber duck', ball: 'ball', book: 'book', magnifier: 'magnifying glass',
  thermometer: 'thermometer', weight: 'weight', feather: 'feather', bread: 'loaf of bread', popcorn: 'popcorn', milk: 'glass of milk',
  // on the table and in the kitchen
  bottle: 'bottle', cap: 'bottle cap', toast: 'toast', butter: 'butter', cheese: 'cheese', onion: 'onion', carrot: 'carrot', apple: 'apple', egg: 'egg', nail: 'nail', candle: 'candle', honey: 'jar of honey',
  // for what cannot be seen or is hard to find
  zipbag: 'airtight clear bag', router: 'Wi-Fi router', radio: 'radio wave', concrete: 'concrete wall', flake: 'flake of skin', cone: 'eye cell for colour', rod: 'eye cell for the dark', catside: 'cat from the side',
  // signs
  question: 'question mark', alarm: 'alarm bell', stop: 'stop sign', crown: 'crown', trophy: 'trophy', arrow: 'arrow',
} as const;
export type Art = keyof typeof ARTS;

export const WEATHERS = ['clear', 'rain', 'storm', 'snow', 'fog'] as const;
export type Weather = (typeof WEATHERS)[number];
export const TIMES = ['morning', 'day', 'evening', 'night'] as const;
export type TimeOfDay = (typeof TIMES)[number];

/** Where the story lives. Each place plays all scenes, in both kinds of film, with a light of its own. */
export const PLACES = {
  room: 'the villa in a soap opera, the office in a detective case: when no other place fits',
  kitchen: 'stove, steaming pot, hanging pans, a window; police tape in a detective case. For food, cooking, cleaning, the house',
  sky: 'outside on a hill under a huge sky with sun or moon and a small town far away. For sky, weather, space, seasons, plants, animals',
  plane: 'inside an airliner, clouds behind the windows. For flying',
  train: 'a night train, hills flying past. For travel, speed, machines, far countries',
} as const;
export type Place = keyof typeof PLACES;

/**
 * What a word after a verb may be:
 * who = a role or a paper, role, paper, fact (f1), n (a number), text ("in quotes"), or one of the words listed with |.
 * A question mark behind the name makes it optional.
 */
export interface Verb {
  args: string;
  does: string;
}

/** Stage moves for every scene except `inside`, where the rig brings its own. */
export const ACTS = {
  enter: { args: 'who:who from?:left|right|top|door', does: 'comes on' },
  leave: { args: 'who:role to?:left|right|top|door', does: 'goes off' },
  go: { args: 'who:role to:who', does: 'steps up close to somebody' },
  turn: { args: 'who:role', does: 'turns the back, then looks over the shoulder' },
  jump: { args: 'who:who', does: 'jumps' },
  faint: { args: 'who:role', does: 'faints' },
  wake: { args: 'who:role', does: 'comes round again' },
  kneel: { args: 'who:role', does: 'falls on the knees' },
  shake: { args: 'who:who', does: 'trembles' },
  nod: { args: 'who:role', does: 'nods' },
  hug: { args: 'a:role b:role', does: 'a hugs b' },
  push: { args: 'a:role b:who', does: 'a pushes b away' },
  slap: { args: 'a:role b:role', does: 'a slaps b' },
  sit: { args: 'a:role b:who', does: 'a climbs on top of b and stays sitting there' },
  stick: { args: 'a:role b:who', does: 'a flies to b and hangs on it, like a magnet' },
  give: { args: 'a:role what:paper b:role', does: 'a hands something to b' },
  show: { args: 'what:paper at?:role', does: 'the paper pops up large, or in the hand of a role' },
  hide: { args: 'what:paper', does: 'the paper vanishes' },
  sign: { args: 'who:who words:text', does: 'a card with at most three words above somebody; "" takes it away' },
  strings: { args: 'a:role b:who colour?:colour', does: 'a sticks to b and pulls back: long strings stretch between them, like melted cheese' },
  light: { args: 'how:warm|cold|red|green|gold|dark|day|grey', does: 'the light changes; grey = so dark that every colour is gone, from faces too' },
  spot: { args: 'who:who', does: 'everything goes dark except one spotlight' },
  thunder: { args: '', does: 'lightning and thunder' },
  smoke: { args: '', does: 'smoke drifts through' },
  petals: { args: '', does: 'rose petals fall' },
  pin: { args: 'what:fact|paper words:text', does: 'pins a card to the evidence board, or lays it into the letter; a fact brings its source along' },
  link: { args: 'a:fact|who b:fact|who', does: 'a red thread between two cards or suspects' },
  clear: { args: 'who:role', does: 'stamp NOT GUILTY: this suspect is out' },
  arrest: { args: 'who:role', does: 'a cage falls over them with a clang' },
  fx: { args: 'who:who effect:effect colour?:colour amount?:little|half|full', does: 'something happens to a body: see the effects' },
  wait: { args: '', does: 'one long breath of silence' },
} as const satisfies Record<string, Verb>;
export type Act = keyof typeof ACTS;

/** What `fx` can do to a thing or a paper. It stays that way until the end or until the opposite happens. */
export const EFFECTS = {
  grow: 'gets bigger', shrink: 'gets smaller', swell: 'puffs up round', squash: 'pressed flat', stretch: 'pulled long',
  wrinkle: 'folds into wrinkles', smooth: 'becomes smooth again', limp: 'goes soft and hangs down', stiff: 'goes hard and straight',
  tilt: 'leans over', fill: 'fills up from below with a colour', drain: 'runs empty from the top', tint: 'takes on a colour', glow: 'glows',
  open: 'is cut through: one sees its inside in the colour you name, the peel stays as a rim; once more with another colour, and only the inside slowly changes',
  out: 'its flame goes out, a thread of smoke rises', lit: 'its flame burns, or burns again',
  smoke: 'light smoke rises from its top', freeze: 'frost creeps over it', melt: 'drips and sags', shiver: 'trembles', drip: 'drops fall from it',
  crack: 'cracks run through it', split: 'breaks into two halves', multiply: 'becomes many small copies', sink: 'sinks into the ground',
  float: 'rises into the air', spin: 'turns round; half = turns over and stays head down', sparkle: 'sparkles clean', vanish: 'dissolves',
  foam: 'foam wells up over its brim', bag: 'sits in a clear airtight bag',
  bitten: 'crunch: a piece is bitten out of it', splash: 'drops fly out of it on all sides, a puddle stays',
} as const;
export type Effect = keyof typeof EFFECTS;

export const COLOURS = ['red', 'orange', 'yellow', 'green', 'blue', 'violet', 'brown', 'grey', 'white', 'gold', 'cream', 'pink'] as const;
export type Colour = (typeof COLOURS)[number];

/** The set pieces: scenes that were directed once by hand and play with any cast. */
export interface Piece {
  /** What one sees, per kind of film. */
  soap: string;
  detective: string;
  /** Options after the bar. A question mark makes one optional. */
  opts: string;
  use: string;
}
export const PIECES = {
  wake: {
    soap: 'Still in the photo. Eyes open, somebody grumbles, somebody has a problem.',
    detective: 'Still in the photo. Eyes open, somebody grumbles, somebody has a problem.',
    opts: '',
    use: 'Always first. Two or three short lines, 24 words at most. Name the problem of the question.',
  },
  meet: {
    soap: 'Evening in the villa. Two of them, violins, too much feeling.',
    detective: 'The office at night, rain on the window. The client comes in.',
    opts: '',
    use: 'Sets up who wants what. Two to four lines.',
  },
  entrance: {
    soap: 'Thunder. The doors fly open. Three jumps closer to the face.',
    detective: 'A silhouette behind the glass door. It opens.',
    opts: 'who:role',
    use: 'One figure arrives with a bang. One to three lines.',
  },
  quarrel: {
    soap: 'Face to face. The camera comes closer with every line.',
    detective: 'Face to face across the desk. The camera comes closer with every line.',
    opts: '',
    use: 'Two or three of them clash. Three to five short lines, the last one the hardest.',
  },
  grill: {
    soap: '',
    detective: 'Interrogation under a swinging lamp. The suspect sweats.',
    opts: 'who:role',
    use: 'Detective film only. Two to four lines about one suspect.',
  },
  secret: {
    soap: 'Spotlight, slow push in, petals. A confession.',
    detective: 'At the window, stripes of light through the blinds. Thinking aloud.',
    opts: 'who:role',
    use: 'One figure alone. One or two lines, at most 25 words.',
  },
  evidence: {
    soap: 'A letter by candlelight: what the doctors found.',
    detective: 'The board with photos, cards and red thread.',
    opts: '',
    use: 'What researchers saw. One to three lines, one or two `pin` moves with facts.',
  },
  inside: {
    soap: 'The heart of the film: a paper model shows how it really works.',
    detective: 'The heart of the film: the crime is played again with a paper model.',
    opts: 'rig:rig',
    use: 'Exactly one. Two to four steps; every step is one or two moves of the rig and one line about them.',
  },
  run: {
    soap: 'Slow motion: two run towards each other and touch.',
    detective: 'The chase: one runs, one follows, then the grip on the shoulder.',
    opts: 'a:role b:role',
    use: 'When two things meet, react, catch or lose each other. No or one line.',
  },
  guess: {
    soap: 'The film stops. Three signs.',
    detective: 'The film stops. The line-up: three suspects with numbers.',
    opts: 'ask:text',
    use: 'Exactly one. The family votes.',
  },
  proof: {
    soap: 'One spotlight, silence. It happens in front of everybody.',
    detective: 'Under the big magnifying glass, silence. It happens.',
    opts: 'who:who',
    use: 'When the answer can be shown on one body. One to three moves, no line before the `*!` move.',
  },
  truth: {
    soap: 'The stamp comes down: the answer in one sentence.',
    detective: 'The stamp comes down: the answer in one sentence.',
    opts: 'stamp:text',
    use: 'Always after the big moment. One or two lines. The first one answers the question in plain words.',
  },
  button: {
    soap: 'The last laugh: a slap, a faint, almost a kiss.',
    detective: 'The last laugh: a falling cage, a falling hat, the phone rings again.',
    opts: '',
    use: 'One to three short lines and one or two moves. Comes back to the first joke.',
  },
  end: {
    soap: 'The curtain, the cast bows.',
    detective: 'The blinds close, the cast bows.',
    opts: '',
    use: 'Always last. One or two short lines, the last laugh. Then TRY.',
  },
  // written by the reader itself from the title and the cast, never by the writer
  title: { soap: 'The title in neon with roses.', detective: 'The neon sign in the rain.', opts: '', use: 'automatic' },
  stars: { soap: 'Star cards, one for each role.', detective: 'Police files, one for each role.', opts: '', use: 'automatic' },
} as const satisfies Record<string, Piece>;
export type PieceId = keyof typeof PIECES;
export const AUTOMATIC: readonly PieceId[] = ['title', 'stars'];

/** Ids that every play may use without casting them. */
export const NARRATOR = 'narrator';
export const AUDIENCE = 'us';
/** The dark figure in the line-up or behind the sign: used when a choice must not give anything away. */
export const SHADOW = '?';
