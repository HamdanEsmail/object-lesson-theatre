import type { Sheet } from '../types';

/** A soap opera, after the pilot film "Toxic Love". The table: tomato, pepper, onion, dinner knife, mushroom. */
export const onionSheet: Sheet = {
  question: 'Why do onions make me cry?',
  tone: 'playful',
  answer:
    'Inside an onion two substances are kept apart. The knife breaks the wall between them, they make a stinging gas, and your eyes wash it out with tears.',
  facts: [
    { id: 'f1', kind: 'cause', say: 'In a whole onion cell the enzyme and the sulfur substance are kept apart; cutting brings them together.', quote: 'one compartment inside onion cells contains an enzyme, called allinase … allinase and ACSO mix together and react', source: 0 },
    { id: 'f2', kind: 'step', say: 'Together they make a gas that stings.', quote: 'volatile chemicals released from the onion', source: 1 },
    { id: 'f3', kind: 'step', say: 'The gas irritates the nerves of the eye, and tears rinse it away.', quote: 'irritate the nerves in the cornea', source: 1 },
    { id: 'f4', kind: 'evidence', say: 'A blunt blade and a fast cut throw up more droplets.', quote: 'a greater number of droplets were released by blunter blades and faster cutting speeds.', source: 1 },
    { id: 'f5', kind: 'evidence', say: 'Cold onions from the fridge spray more, not less.', quote: 'refrigerating the onions prior to cutting also produced an increased number of droplets of similar velocity.', source: 1 },
  ],
  chain: ['f1', 'f2', 'f3'],
  picture: 'a blunt knife squashes the cells and droplets fly up; a sharp one glides through',
  ask: 'What keeps the tears away?',
  choices: [
    { text: 'An onion from the fridge', right: false, common: true, why: 'Cold onions sprayed even more droplets in the test.' },
    { text: 'A sharper knife', right: true, common: false, why: 'A sharp blade slices the cells instead of crushing them, so less flies up.' },
    { text: 'Bread in your mouth', right: false, common: false, why: 'The gas goes to the eyes, not through the mouth.' },
  ],
  secret: ['sharp', 'blunt'],
  doubt: { text: 'The researchers counted droplets, not tears. How much less one cries was not measured.' },
  tryIt: null,
  sources: [
    { title: 'Curiosities: Why do onions make us cry when we cut them?', site: 'University of Wisconsin–Madison', url: 'https://news.wisc.edu/curiosities-why-do-onions-make-us-cry-when-we-cut-them/' },
    { title: 'The physics behind why cutting onions makes us cry', site: 'Physics World', url: 'https://physicsworld.com/a/the-physics-behind-why-cutting-onions-makes-us-cry/' },
  ],
};

export const onionScript = `TITLE: Toxic Love
TAGLINE: A love so forbidden, it makes whole kitchens CRY.
SET: neon=AMORE | weather=storm | time=night
PLAN: wake, meet, entrance, run, inside, guess, proof, truth, button, end
CAST: enzo = t1 | Enzo Tomato | the enzyme | voice=romeo | wears=bow | intro=An enzyme with no self-control.
CAST: sulfina = t2 | Sulfina Pepper | the sulfur | voice=dove | wears=flower,hoops | intro=Beautiful. Unstable.
CAST: mama = t3 | Mama Onion | the cell around them | voice=matron | wears=curlers | intro=Nobody gets past her.
CAST: knife = t4 | The Knife | a stranger from the drawer | voice=rust | wears=cape | intro=Only here for the salad.
CAST: champ = t5 | Champ Mushroom | you, watching | voice=squeak | intro=Never cries. Never.
PAPER: gas = stinging gas | art=gas
PAPER: enzyme = the enzyme | art=scissors
PAPER: sulfur = the sulfur | art=molecule
PAPER: drops = droplets | art=drop

SCENE: wake
champ (shocked, whisper): Psst! Did they just ask about HER?
mama (grumpy, cross): Ugh. Fine. CURTAIN!

SCENE: meet
narrator: Enzo and Sulfina live in the same onion cell. One thin wall apart. {f1}
enzo (loving, reach, to sulfina): Sulfina! I can hear you BREATHING through the wall!
sulfina (scared, stop, to enzo): Enzo, no! If we ever touch... somebody will CRY! {f2}
mama (angry, fists, to enzo): That wall... stays... UP!

SCENE: entrance | who=knife
* thunder
knife (sly, show, to mama): Good evening, Mama. I'm only here for the salad.
mama (shocked, stop, to knife): No! Not the WALL!

SCENE: run | a=enzo | b=sulfina
enzo (loving): SULFINA!
sulfina (loving): ENZO!

SCENE: inside | rig=lock | a=enzyme | b=sulfur | c=gas
* meet
narrator: The knife breaks the wall, and the two meet at last. {f1}
* become
narrator: Congratulations! It's a GAS. Tiny, invisible, and it stings. {f2}
champ (crying, hide, to us): Why am I crying? I don't even KNOW these people!
mama (calm, whisper, to champ): You're not sad, darling. Your eyes are RINSING it out. {f3}

SCENE: guess | ask=What keeps the tears away?
- mama = An onion from the fridge (common)
+ knife = A sharper knife
- champ = Bread in your mouth

SCENE: proof | who=knife
*! fx drops multiply full
knife (crying, slam): All right! It was ME! I'm BLUNT! I don't slice the cells, I CRUSH them! {f4}

SCENE: truth | stamp=STAY SHARP
narrator: A blunt blade makes far more droplets fly. And cold onions spray even more. {f4,f5}
narrator: So remember: SHARP knife, slow cut. {f4}

SCENE: button
enzo (loving, reach, to sulfina): My love... shall we have another one?
mama (angry, stop, to enzo): NOT IN MY HOUSE!
* slap mama enzo

SCENE: end
champ (grumpy, cross, to us): Molecules don't kiss. And I'm NOT crying. YOU'RE crying.
`;
