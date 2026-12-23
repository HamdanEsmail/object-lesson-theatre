import type { Verb } from './words';

/**
 * Rigs are the paper models of the scene `inside`: ways to show how something works.
 * Each has named parts, filled in by the writer, and its own few verbs.
 * Kinds of parts: paper = the id of a PAPER (or of a role), text = words for a label, n = a number, or listed words.
 */
export interface Rig {
  shows: string;
  goodFor: string;
  parts: Record<string, string>;
  verbs: Record<string, Verb>;
}

const HOW_MUCH = 'little|half|nearly';

export const ORGANS = [
  'brain', 'eye', 'ear', 'nose', 'mouth', 'throat', 'lungs', 'heart', 'stomach', 'gut', 'diaphragm',
  'nerve', 'vessel', 'muscle', 'skin', 'hand', 'finger', 'leg',
] as const;
export type Organ = (typeof ORGANS)[number];

export const RIGS = {
  flow: {
    shows: 'A channel from left to right in which something streams.',
    goodFor: 'blood, water in pipes, air, electricity in a wire, traffic, money',
    parts: { stuff: 'paper', tube: 'text', gate: 'text?', carry: 'paper?', from: 'text?', to: 'text?' },
    verbs: {
      run: { args: 'speed:slow|steady|fast|stop|back', does: 'the stuff streams at this speed' },
      narrow: { args: `much?:${HOW_MUCH}`, does: 'the channel gets tighter' },
      widen: { args: `much?:${HOW_MUCH}`, does: 'the channel gets wider' },
      block: { args: 'with?:paper', does: 'something plugs the channel, the stuff piles up behind it' },
      clear: { args: '', does: 'the plug is gone' },
      open: { args: '', does: 'the gate opens' },
      close: { args: '', does: 'the gate closes' },
      leak: { args: '', does: 'the stuff escapes through a hole' },
      load: { args: '', does: 'every piece takes one of the carried things along' },
      unload: { args: '', does: 'the carried things are dropped at the right end' },
      drain: { args: '', does: 'the channel runs empty' },
    },
  },
  crowd: {
    shows: 'A box seen from the inside, full of tiny things that move. Above it a and b hang once more with their names.',
    goodFor: 'heat, gas, bubbles, dissolving, colours in a leaf, pressure, smell, people. Not for long strands: take threads',
    parts: { a: 'paper', na: 'n', b: 'paper?', nb: 'n?', box: 'text', shell: 'open|closed|none' },
    verbs: {
      calm: { args: '', does: 'they stand in neat rows and hardly move' },
      wander: { args: '', does: 'they drift around' },
      rush: { args: '', does: 'they race and bump into each other' },
      spread: { args: 'who?:a|b', does: 'they move apart and fill the space' },
      huddle: { args: 'who?:a|b', does: 'they crowd together' },
      rise: { args: 'who:a|b', does: 'they float up' },
      sink: { args: 'who:a|b', does: 'they sink down' },
      escape: { args: 'who:a|b much?:few|half|all', does: 'they leave through the top' },
      add: { args: 'who:a|b n:n', does: 'more of them come in' },
      fade: { args: 'who:a|b', does: 'they get smaller and smaller and are gone' },
      mix: { args: '', does: 'the two kinds mingle' },
      sort: { args: '', does: 'the two kinds separate' },
      pair: { args: '', does: 'every b takes hold of an a and stays with it (as many b as a: then nobody is left over)' },
      turn: { args: 'who:a|b into:paper', does: 'they change into something else: into the picture of this paper, whatever its name says' },
      colour: { args: 'who:a|b colour:colour', does: 'they take on this colour one after the other, for example brown' },
      press: { args: '', does: 'they push against the walls, the box bulges' },
      burst: { args: '', does: 'the box bursts open' },
    },
  },
  threads: {
    shows: 'Eight long strands seen from very near: a knotted heap or neat lines side by side. They fill the picture.',
    goodFor: 'everything that is long and thin or made of fibres: cheese strings, dough, hair, wool, rubber, muscles, spider silk, spaghetti, paper',
    parts: { strands: 'text', between: 'paper?', left: 'paper?', right: 'paper?' },
    verbs: {
      tangle: { args: '', does: 'the strands lie in a knotted heap' },
      pull: { args: '', does: 'both ends are pulled: the heap opens and all strands lie side by side, long and straight' },
      stretch: { args: '', does: 'the strands get longer and thinner' },
      snap: { args: '', does: 'the strands tear in the middle one after the other, the torn ends spring back' },
      curl: { args: '', does: 'the strands roll up into curls' },
      link: { args: '', does: 'little bridges hold every strand to its neighbours' },
      unlink: { args: '', does: 'the bridges are gone' },
      gather: { args: '', does: 'the strands come closer until they lie tight side by side' },
      part: { args: '', does: 'the strands move apart again' },
      slide: { args: '', does: 'the strands slip past each other, every second one the other way; bridges between them break' },
      swell: { args: '', does: 'the strands get thick until they touch each other' },
      shrink: { args: '', does: 'the strands get short and thick' },
    },
  },
  layers: {
    shows: 'A slice through something, two to four layers on top of each other.',
    goodFor: 'things that really lie on top of each other: skin, ground, ice, air above the Earth, the crust of bread, a wall. Never for time, a year or a calendar',
    parts: { l1: 'text', l2: 'text', l3: 'text?', l4: 'text?', through: 'paper?' },
    verbs: {
      point: { args: 'layer:layer', does: 'the layer lights up with its name' },
      pull: { args: 'layer:layer', does: 'the layer is pulled down, everything above sags with it' },
      shrink: { args: 'layer:layer', does: 'the layer gets thinner' },
      swell: { args: 'layer:layer', does: 'the layer gets thicker' },
      fold: { args: 'layer:layer', does: 'the layer folds into wrinkles' },
      smooth: { args: 'layer:layer', does: 'the layer lies flat again' },
      slide: { args: 'layer:layer to:left|right', does: 'the layer slides along' },
      crack: { args: 'layer:layer', does: 'the layer cracks' },
      heat: { args: 'layer:layer', does: 'the layer glows hot' },
      cool: { args: 'layer:layer', does: 'the layer turns blue with cold' },
      pass: { args: 'way:down|up to?:layer', does: 'the thing passes through, as far as this layer' },
      bounce: { args: 'layer:layer', does: 'the thing bounces off this layer' },
      melt: { args: 'layer:layer', does: 'the layer melts away and is gone' },
    },
  },
  signal: {
    shows: 'Two to five stations in a row, joined by a line. Something runs along it. Three are the clearest: with five nobody can read the name tags on a phone.',
    goodFor: 'nerves, orders in the body, the internet, phones, chains of cause and effect',
    parts: { s1: 'paper', s2: 'paper', s3: 'paper?', s4: 'paper?', s5: 'paper?', line: 'text', pulse: 'paper?' },
    verbs: {
      send: { args: 'from:station to:station', does: 'a light runs from one station to the other' },
      cut: { args: 'after:station', does: 'the line behind this station breaks' },
      mend: { args: 'after:station', does: 'the line is whole again' },
      light: { args: 'at:station', does: 'the station wakes up and shines' },
      dim: { args: 'at:station', does: 'the station goes dark' },
      shake: { args: 'at:station', does: 'the station trembles, it reacts' },
      squeeze: { args: 'at:station', does: 'the station pulls itself together, small and tight' },
      repeat: { args: '', does: 'the signal comes again and again' },
    },
  },
  wave: {
    shows: 'Light, sound or radio as a wavy line on its way from the thing on the left to the thing on the right, through whatever stands in the middle.',
    goodFor: 'sky blue and sunset red, rainbows, colours, echo, hearing, Wi-Fi behind a wall, microwaves, shadows',
    parts: { kind: 'light|sound|radio', from: 'paper', to: 'paper', through: 'text?', stuff: 'paper?' },
    verbs: {
      send: { args: 'colour?:colour', does: 'a new wave goes out as far as the middle, white light when no colour is named; the old one is gone' },
      split: { args: '', does: 'white light fans out into its colours' },
      scatter: { args: 'colour:colour', does: 'this colour is thrown in all directions; after thicken this happens all along the way' },
      pass: { args: 'colour?:colour', does: 'it goes straight through to the other side' },
      weaken: { args: '', does: 'the thing in the middle lets only part of it through: behind it the wave is a third as high, in front of it as high as before' },
      thicken: { args: '', does: 'the thing in the middle becomes three times as wide, so the way through it is long' },
      bounce: { args: '', does: 'it is thrown back' },
      bend: { args: '', does: 'it changes direction' },
      soak: { args: 'colour?:colour', does: 'it is swallowed, what swallows it warms up' },
      long: { args: '', does: 'the wave gets longer' },
      short: { args: '', does: 'the wave gets shorter' },
      loud: { args: '', does: 'the whole wave gets higher, in front of the middle and behind it' },
      quiet: { args: '', does: 'the whole wave gets lower, in front of the middle and behind it; for a wall that lets only part through take weaken' },
      arrive: { args: '', does: 'it reaches the other thing, which reacts' },
    },
  },
  lock: {
    shows: 'Two or three pieces that fit together, or don’t.',
    goodFor: 'soap, enzymes, chemistry, magnets, glue, vaccines, digestion',
    parts: { a: 'paper', b: 'paper', c: 'paper?' },
    verbs: {
      meet: { args: '', does: 'a and b come close' },
      fit: { args: '', does: 'they click together' },
      miss: { args: '', does: 'they don’t fit and bounce off' },
      pull: { args: '', does: 'they pull each other close' },
      push: { args: '', does: 'they push each other away' },
      split: { args: 'who:a|b|c', does: 'this one breaks into two' },
      become: { args: '', does: 'a and b turn into c' },
      hold: { args: '', does: 'c takes a in one hand and b in the other' },
      free: { args: '', does: 'they let go' },
      flip: { args: 'who:a|b|c', does: 'this one turns round' },
    },
  },
  fall: {
    shows: 'A thing seen from the side, on an edge above the ground or above water: from=the table, a bridge, a tower; without from= it stands on the ground or lies in the water. It moves the way real things do.',
    goodFor: 'falling, tipping over, bouncing, rolling, floating and sinking, flying, weight, pushing and pulling',
    parts: { thing: 'paper', other: 'paper?', from: 'text?', ground: 'text' },
    verbs: {
      slide: { args: 'who?:thing|other', does: 'it is pushed as far as the edge, half of it hangs over; without from= it slides along the ground' },
      tip: { args: '', does: 'it tilts over the edge and begins to turn' },
      fall: { args: 'turn?:none|quarter|half|full who?:thing|other', does: 'it falls down, turns this far on the way, and pale copies of it stay in the air. With other= both fall at the same time, unless one is named' },
      drift: { args: 'who?:thing|other', does: 'it comes down slowly and sways, like a feather' },
      toss: { args: 'turn?:none|half|full', does: 'it is thrown up into the air, turns and comes down again' },
      bounce: { args: 'who?:thing|other', does: 'it falls and jumps up again, lower every time' },
      roll: { args: 'way?:left|right', does: 'it rolls along' },
      float: { args: 'who?:thing|other', does: 'it lies on the water and bobs; ground has to be water' },
      sink: { args: 'who?:thing|other', does: 'it goes down to the bottom of the water; ground has to be water' },
      rise: { args: 'who?:thing|other', does: 'it goes up, out of the water or into the air' },
      arrow: { args: 'way:up|down|left|right who?:thing|other words:text', does: 'a big arrow with these words shows what pulls or pushes it this way; it stays until the thing moves' },
      higher: { args: '', does: 'the edge is now nearly twice as high, and the thing is back on it' },
      again: { args: '', does: 'the thing is back where it began' },
    },
  },
  balance: {
    shows: 'A pair of scales.',
    goodFor: 'comparing, prices, energy, choices',
    parts: { left: 'text', right: 'text', lp: 'paper', rp: 'paper' },
    verbs: {
      add: { args: 'side:left|right n:n', does: 'lays pieces on this side' },
      take: { args: 'side:left|right n:n', does: 'takes pieces off this side' },
      tip: { args: 'side:left|right', does: 'this side sinks' },
      level: { args: '', does: 'both sides level out' },
    },
  },
  count: {
    shows: 'Rows of things with their number in front.',
    goodFor: 'money, prices, interest, amounts, chances, population',
    parts: { r1: 'text', p1: 'paper', n1: 'n', r2: 'text?', p2: 'paper?', n2: 'n?', r3: 'text?', p3: 'paper?', n3: 'n?' },
    verbs: {
      set: { args: 'row:row n:n', does: 'the row has this number now' },
      add: { args: 'row:row n:n', does: 'more are added one by one' },
      take: { args: 'row:row n:n', does: 'some are taken away one by one' },
      double: { args: 'row:row', does: 'every one becomes two' },
      move: { args: 'from:row to:row n:n', does: 'pieces hop from one row to the other and turn into what lies there' },
      mark: { args: 'row:row', does: 'this row lights up' },
      date: { args: 'words:text', does: 'a calendar page turns: "Ten years later"' },
    },
  },
  orbit: {
    shows: 'The Sun in the middle, the Earth on its path around it and the Moon around the Earth, as paper balls.',
    goodFor: 'day and night, the year, leap years and the calendar, seasons, the shape of the Moon, tides, eclipses, gravity, satellites',
    parts: { middle: 'paper', planet: 'paper', moon: 'paper?' },
    verbs: {
      shine: { args: '', does: 'light falls on one half, the other half is dark' },
      spin: { args: '', does: 'the planet turns once: day, night, day' },
      circle: { args: 'who:planet|moon much?:quarter|half|full|nearly', does: 'it travels along its path, the planet round the middle, the moon round the planet. nearly = the planet stops a little before the flag where it set out; the missing bit is red and gets longer with every such lap' },
      catchup: { args: '', does: 'the planet goes the missing steps too and stands at the flag again: the red gap is closed' },
      tilt: { args: '', does: 'the axis of the planet tilts' },
      line: { args: '', does: 'all three stand in one line, a shadow falls' },
      look: { args: 'at:middle|moon', does: 'a round window shows what one sees from the ground' },
      pull: { args: '', does: 'golden cords pull between them, and the water of the planet bulges out' },
    },
  },
  body: {
    shows: 'A paper person, open like a doll’s house.',
    goodFor: 'hiccups, yawning, tears, sneezing, hunger, goosebumps, wrinkled fingers, brain freeze',
    parts: { view: 'whole|head|chest|belly|hand' },
    verbs: {
      point: { args: 'at:organ', does: 'the organ lights up with its name' },
      go: { args: 'what:paper from:organ to:organ', does: 'something travels through the body' },
      signal: { args: 'from:organ to:organ', does: 'a spark runs along the nerve' },
      squeeze: { args: 'what:organ', does: 'the organ gets tight and small' },
      swell: { args: 'what:organ', does: 'the organ gets thick and big' },
      relax: { args: 'what:organ', does: 'the organ is back to normal' },
      shake: { args: 'what:organ', does: 'the organ twitches' },
      fold: { args: 'what:organ', does: 'the organ folds into wrinkles' },
      open: { args: 'what:organ', does: 'the organ opens' },
      close: { args: 'what:organ', does: 'the organ closes' },
      warm: { args: 'what:organ', does: 'the organ turns red' },
      cool: { args: 'what:organ', does: 'the organ turns blue' },
    },
  },
  cards: {
    shows: 'Two to four paper cards that turn over one by one.',
    goodFor: 'history, words, reasons side by side: when nothing else fits',
    parts: { c1: 'paper', t1: 'text', c2: 'paper', t2: 'text', c3: 'paper?', t3: 'text?', c4: 'paper?', t4: 'text?' },
    verbs: {
      flip: { args: 'card:card', does: 'the card turns and shows its picture' },
      arrow: { args: 'from:card to:card', does: 'an arrow leads from one card to the other' },
      tick: { args: 'card:card', does: 'the card is open and gets a green tick' },
      cross: { args: 'card:card', does: 'the card is open, turns pale and gets a red cross' },
    },
  },
} as const satisfies Record<string, Rig>;
export type RigId = keyof typeof RIGS;
