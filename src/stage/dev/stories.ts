import type { FilmKind } from '@shared/words';

/** A sensible little story for every paper model, for looking at one's work. */
export const STORIES: Record<string, { kind: FilmKind; papers?: string; scene: string }> = {
  hand: { kind: 'detective', scene: `SCENE: inside | rig=body | view=hand
sugar (calm, to us): Fingertips wet? Then I send the order.
* signal nerve vessel
*! squeeze vessel
* fold skin
narrator: The blood vessels tighten. The skin above them loses its cushion... and folds.` },
  hiccup: { kind: 'soap', papers: 'PAPER: air = air | art=air', scene: `SCENE: inside | rig=body | view=chest
narrator: This muscle under your lungs is the diaphragm.
* point diaphragm
* signal nerve diaphragm
*! shake diaphragm
narrator: It jerks. Air rushes in, and the throat snaps shut.
* go air mouth lungs
* close throat` },
  belly: { kind: 'soap', papers: 'PAPER: bread = bread | art=bread', scene: `SCENE: inside | rig=body | view=belly
narrator: An empty stomach still works.
* go bread throat stomach
* squeeze stomach
* signal stomach brain
*! shake gut
narrator: Air and juice are pushed along. That is the growl.` },
  freeze: { kind: 'detective', papers: 'PAPER: icecream = ice | art=ice', scene: `SCENE: inside | rig=body | view=head
narrator: Ice hits the roof of the mouth.
* open mouth
* go icecream mouth throat
* cool throat
*! swell vessel
narrator: The vessels open wide to warm it up, and a nerve calls the brain.
* signal nerve brain
* warm brain` },
  tears: { kind: 'soap', papers: 'PAPER: tear = tear | art=drop', scene: `SCENE: inside | rig=body | view=head
narrator: The gas reaches the eye.
* point eye
* signal eye brain
* close eye
* swell nose` },
  whole: { kind: 'soap', papers: 'PAPER: drops = drops | art=drop', scene: `SCENE: inside | rig=body | view=whole
narrator: The brain gets an order.
* point brain
* signal brain muscle
* go drops mouth stomach
*! signal brain hand
* swell lungs
narrator: And everything moves.` },
  spoon: { kind: 'detective', papers: 'PAPER: bit = metal bits | art=atom', scene: `SCENE: inside | rig=crowd | a=bit | na=24 | box=metal spoon | shell=closed
narrator: In the metal the tiny bits stand in rows, side by side.
* calm
narrator: The soup shakes the first ones. They bump into the next, and the next...
*! rush
narrator: ...until the whole spoon is hot.` },
  boil: { kind: 'soap', papers: 'PAPER: h2o = water | art=molecule\nPAPER: bub = steam bubble | art=bubble', scene: `SCENE: inside | rig=crowd | a=h2o | na=16 | b=bub | nb=6 | box=hot water | shell=open
narrator: Water drifts.
* wander
* rush
narrator: Bubbles rise and leave.
* rise b
*! escape b all
* huddle a` },
  pop: { kind: 'soap', papers: 'PAPER: steam = steam | art=drop\nPAPER: star = starch | art=starch\nPAPER: gas = steam | art=gas', scene: `SCENE: inside | rig=crowd | a=steam | na=10 | b=star | nb=8 | box=popcorn shell | shell=closed
narrator: Water is locked in.
* sort
* turn a gas
* press
*! burst
narrator: Pop.` },
  pairs: { kind: 'detective', papers: 'PAPER: ox = oxygen | art=oxygen\nPAPER: iron = iron | art=gear', scene: `SCENE: inside | rig=crowd | a=iron | na=9 | b=ox | nb=9 | box=blood | shell=none
narrator: They meet.
* mix
* pair
* add b 5
* fade b
narrator: Gone.` },
  onion: { kind: 'soap', scene: `SCENE: inside | rig=lock | a=enzyme | b=sulfur | c=gas
* meet
narrator: The knife breaks the wall, and the two meet at last.
*! become
narrator: Congratulations! It's a GAS.` },
  keys: { kind: 'detective', papers: 'PAPER: key = key | art=key\nPAPER: lock = lock | art=lock\nPAPER: soap = soap | art=soap\nPAPER: fat = fat | art=fat\nPAPER: water = water | art=drop', scene: `SCENE: inside | rig=lock | a=fat | b=water | c=soap
narrator: Fat and water push each other away.
* push
* miss
narrator: Soap holds both.
*! hold
* free
* split a` },
  flips: { kind: 'detective', papers: 'PAPER: key = key | art=key\nPAPER: lock = lock | art=lock', scene: `SCENE: inside | rig=lock | a=key | b=lock
narrator: Not like this.
* miss
* flip b
* pull
*! fit
narrator: Now it fits.` },
  wire: { kind: 'detective', papers: 'PAPER: hot = heat | art=flame\nPAPER: pot = hot soup | art=pot\nPAPER: spoon = metal | art=spring\nPAPER: hand = your hand | art=hand', scene: `SCENE: inside | rig=signal | s1=pot | s2=spoon | s3=hand | line=the spoon | pulse=hot
narrator: The heat travels.
* light s1
* send s1 s3
* shake s3
narrator: Now cut it.
*! cut s2
* send s1 s3
narrator: Nothing arrives.` },
  nerve: { kind: 'soap', papers: 'PAPER: eye = eye | art=eye\nPAPER: brain = brain | art=brain\nPAPER: gland = gland | art=drop\nPAPER: lid = lid | art=skin\nPAPER: face = face | art=person', scene: `SCENE: inside | rig=signal | s1=eye | s2=brain | s3=gland | s4=lid | s5=face | line=nerve
narrator: The eye calls.
* send s1 s2
* repeat
* squeeze s3
* dim s4
narrator: Again and again.` },
  cards: { kind: 'soap', papers: 'PAPER: ship = ship | art=boat\nPAPER: clock = clock | art=clock\nPAPER: coin = coin | art=coin', scene: `SCENE: inside | rig=cards | c1=ship | t1=Sailors | c2=clock | t2=Time zones | c3=coin | t3=Money
narrator: Once upon a time.
* flip c1
* arrow c1 c2
narrator: Then this.
* cross c2
*! tick c3
narrator: Done.` },
};
