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
  apple: { kind: 'detective', papers: 'PAPER: stuff = apple juice stuff | art=molecule\nPAPER: air = oxygen | art=oxygen\nPAPER: brown = brown stuff | art=pigment', scene: `SCENE: inside | rig=crowd | a=stuff | na=8 | b=air | nb=8 | box=inside the cut apple | shell=open
narrator: The cut spilled her insides, and the air gets in.
* mix
* pair
narrator: The helper joins them.
*! colour a brown
narrator: New stuff, and at last it is brown.
* turn a brown` },
  cheese: { kind: 'soap', papers: 'PAPER: fat = drops of fat | art=fat\nPAPER: hand = your hand | art=hand', scene: `SCENE: inside | rig=threads | strands=milk protein | between=fat
narrator: Inside warm cheese everything is one big tangle.
* tangle
narrator: Now somebody pulls.
*! pull
narrator: The long threads lie side by side. That is the string.
* stretch
* snap` },
  clips: { kind: 'soap', scene: `SCENE: inside | rig=threads | strands=protein in the cheese | between=drop
* tangle
* link
narrator: Little clips hold the tangle together.
* unlink
narrator: The clips let go.
*! pull
narrator: You pull, and the threads line up.
* pull` },
  crumb: { kind: 'soap', papers: 'PAPER: water = water | art=drop', scene: `SCENE: inside | rig=threads | strands=starch
narrator: Fresh bread. The long strands of starch lie far apart, so it is soft.
* pull
narrator: Night after night they come closer.
*! gather
narrator: And then they hold each other tight.
* link
narrator: A toaster lets them go again.
* unlink
* part` },
  cat: { kind: 'detective', scene: `SCENE: inside | rig=twist | thing=catside | ground=the floor
narrator: She falls with her legs in the air.
* drop
narrator: Front legs in, and the front half turns.
*! front
narrator: Then the back half follows.
* back
narrator: Four feet down.
* land` },
  eyes: { kind: 'soap', scene: `SCENE: inside | rig=crowd | a=cone | na=9 | b=rod | nb=12 | box=your eye at night | shell=none
narrator: By day the cells for colour work.
* sort
narrator: In the dark they give up.
*! sleep a
narrator: Only the others go on.
* wake a` },
  soda: { kind: 'detective', papers: 'PAPER: gas = gas | art=bubble\nPAPER: water = water | art=drop', scene: `SCENE: inside | rig=crowd | a=gas | na=12 | b=water | nb=10 | box=the sealed bottle | shell=closed
narrator: The gas is locked in.
* press
narrator: Now somebody opens it.
*! burst a
narrator: And out it goes.` },
  mouth: { kind: 'soap', papers: 'PAPER: spit = saliva | art=drop\nPAPER: salt = salt | art=salt', scene: `SCENE: inside | rig=flow | stuff=spit | tube=your mouth | carry=salt
narrator: Saliva takes the salt along.
* load
narrator: It melts in it.
* dissolve
narrator: In a dry cabin less and less comes.
*! dry
narrator: A sip of water helps.
* run steady` },
  fibres: { kind: 'detective', papers: 'PAPER: hand = your hand | art=hand\nPAPER: weight = the weight | art=weight', scene: `SCENE: inside | rig=threads | strands=hair | left=hand | right=weight
narrator: Bridges hold the hair in shape.
* link
* slide
* unlink
* curl
* swell
* shrink
*! pull` },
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
  seat: { kind: 'detective', papers: 'PAPER: sleepy = sleepy stuff | draw=one green jigsaw puzzle piece\nPAPER: joe = caffeine | art=molecule\nPAPER: spot = its spot in the brain | art=brain', scene: `SCENE: inside | rig=lock | a=sleepy | b=spot | c=joe
* fit
narrator: The sleepy stuff goes to its spot, and you get sleepy.
*! take
narrator: Caffeine is built like it, and fits the same spot.
* miss
narrator: So the sleepy stuff has to wait outside.
* free
narrator: Hours later the caffeine leaves.
* fit` },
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
  vein: { kind: 'soap', papers: 'PAPER: blood = blood | art=blood\nPAPER: oxygen = oxygen | art=oxygen', scene: `SCENE: inside | rig=flow | stuff=blood | tube=blood vessel | carry=oxygen | from=lungs | to=muscle
narrator: Blood picks up oxygen.
* load
* run fast
*! narrow nearly
narrator: The vessel gets tight.
* unload` },
  pipe: { kind: 'detective', papers: 'PAPER: water = water | art=drop\nPAPER: hair = hair | art=hair', scene: `SCENE: inside | rig=flow | stuff=water | tube=drain pipe | gate=valve
narrator: Water runs.
* close
* open
*! block hair
narrator: Now it waits.
* leak
* clear
* drain` },
  skin: { kind: 'detective', papers: 'PAPER: water = water | art=drop', scene: `SCENE: inside | rig=layers | l1=skin | l2=blood vessels | l3=fat | through=water
narrator: The skin sits on a cushion.
* pass down l1
* point l2
* shrink l2
* pull l3
*! fold l1
narrator: Now it has nowhere to go but folds.
* smooth l1` },
  lake: { kind: 'soap', papers: 'PAPER: sun = sunlight | art=sun', scene: `SCENE: inside | rig=layers | l1=air | l2=ice | l3=water | l4=mud | through=sun
narrator: A lake in winter.
* cool l1
* bounce l2
* crack l2
* slide l4 right
* heat l3
*! melt l2
* pass down
narrator: Spring.` },
  sky: { kind: 'detective', papers: 'PAPER: sun = sun | art=sun\nPAPER: eye = your eye | art=eye\nPAPER: air = air | art=molecule', scene: `SCENE: inside | rig=wave | kind=light | from=sun | to=eye | through=air | stuff=air
narrator: White light comes in.
* send
* split
* send
*! scatter blue
* pass red
narrator: Blue flies everywhere.
* arrive` },
  sunset: { kind: 'detective', papers: 'PAPER: sun = sun | art=sun\nPAPER: eye = your eye | art=eye\nPAPER: air = air | art=molecule', scene: `SCENE: inside | rig=wave | kind=light | from=sun | to=eye | through=air | stuff=air
narrator: In the evening the light has much more air to cross.
* thicken
* send
*! scatter blue
narrator: On the long way all the blue is thrown out.
* pass red
* arrive` },
  wifi: { kind: 'detective', papers: 'PAPER: router = the router | art=router\nPAPER: phone = the phone | art=phone', scene: `SCENE: inside | rig=wave | kind=radio | from=router | to=phone | through=the concrete wall
narrator: The radio wave sets out.
* send
* pass
*! weaken
narrator: The wall lets only part of it through.
* arrive` },
  echo: { kind: 'soap', papers: 'PAPER: mouth = you | art=person\nPAPER: ear = your ear | art=ear', scene: `SCENE: inside | rig=wave | kind=sound | from=mouth | to=ear | through=tiled wall
narrator: You sing.
* send
* loud
*! bounce
* arrive
narrator: It comes back.
* short
* soak` },
  toast: { kind: 'detective', papers: 'PAPER: slice = buttered toast | art=bread', scene: `SCENE: inside | rig=fall | thing=slice | from=the table | ground=the floor
sugar (calm, to us): Half of it hangs over the edge.
* slide
sugar: So it tips. And it starts to turn.
* tip
*! fall half
narrator: Half a turn. Then the floor was there.
* higher
narrator: From twice as high there is time for a full turn.
* fall full` },
  boat: { kind: 'soap', papers: 'PAPER: boat = steel ship | art=boat\nPAPER: rock = pebble | art=rock', scene: `SCENE: inside | rig=fall | thing=boat | other=rock | ground=the water
narrator: The pebble goes down.
* sink other
narrator: The ship is pulled down as well.
* arrow down thing "its weight"
*! arrow up thing "the water pushes back"
narrator: But the water pushes back.
* float thing` },
  drop: { kind: 'detective', papers: 'PAPER: weight = iron | art=weight\nPAPER: feather = feather | art=feather', scene: `SCENE: inside | rig=fall | thing=weight | other=feather | from=a tower | ground=the street
narrator: In the air the iron wins.
* fall thing
* drift other
* again
narrator: Without air both land together.
*! fall none` },
  ball: { kind: 'soap', papers: 'PAPER: ball = ball | art=ball', scene: `SCENE: inside | rig=fall | thing=ball | from=your hand | ground=the floor
narrator: It falls and is squashed.
* fall
*! bounce
narrator: It jumps up again, lower every time.
* roll left
* toss
* arrow down "gravity"` },
  scale: { kind: 'detective', papers: 'PAPER: feather = feathers | art=feather\nPAPER: iron = iron | art=weight', scene: `SCENE: inside | rig=balance | left=a kilo of feathers | right=a kilo of iron | lp=feather | rp=iron
narrator: Which one is heavier?
* add right 1
* add left 6
* add left 6
*! level
narrator: They weigh the same.
* take left 4
* tip right` },
  money: { kind: 'soap', papers: 'PAPER: coin = coins | art=coin\nPAPER: bread = bread | art=bread', scene: `SCENE: inside | rig=count | r1=Your savings | p1=coin | n1=10 | r2=Loaves you can buy | p2=bread | n2=5
narrator: Ten coins, five loaves.
* mark r1
* add r1 2
* date "Ten years later"
*! take r2 3
narrator: The same coins buy less.
* double r2
* move r1 r2 3
* set r1 4` },
  people: { kind: 'detective', papers: 'PAPER: person = people | art=person', scene: `SCENE: inside | rig=count | r1=the whole city | p1=person | n1=5000
narrator: Everybody lives here.
*! double r1
narrator: Now there are twice as many.` },
  sun: { kind: 'detective', papers: 'PAPER: sun = Sun | art=sun\nPAPER: earth = Earth | art=earth\nPAPER: moon = Moon | art=moon', scene: `SCENE: inside | rig=orbit | middle=sun | planet=earth | moon=moon
narrator: The Sun lights one half.
* shine
*! spin
narrator: Day, night, day.
* tilt
* circle planet half
* circle moon quarter
* look moon` },
  phases: { kind: 'soap', papers: 'PAPER: sun = Sun | art=sun\nPAPER: earth = Earth | art=earth\nPAPER: moon = Moon | art=moon', scene: `SCENE: inside | rig=orbit | middle=sun | planet=earth | moon=moon
* shine
narrator: The Sun always lights up half of the Moon.
* look moon
*! circle moon full
narrator: She circles the Earth, and we see more of her bright half, then less.` },
  leap: { kind: 'soap', papers: 'PAPER: sun = Sun | art=sun\nPAPER: earth = Earth | art=earth', scene: `SCENE: inside | rig=orbit | middle=sun | planet=earth
narrator: One lap around the Sun is a year. But after 365 days she is not quite there.
* circle planet nearly
narrator: Every year a bit more is missing.
* circle planet nearly
* circle planet nearly
* circle planet nearly
narrator: One more day, and she is back at the start.
*! catchup` },
  eclipse: { kind: 'soap', papers: 'PAPER: sun = Sun | art=sun\nPAPER: earth = Earth | art=earth\nPAPER: moon = Moon | art=moon', scene: `SCENE: inside | rig=orbit | middle=sun | planet=earth | moon=moon
narrator: The Moon pulls.
* pull
*! line
narrator: Now it stands in the way.
* look middle` },
};
