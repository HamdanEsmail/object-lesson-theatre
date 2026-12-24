import type { Sheet } from '../types';

/** A detective case with the breakfast table (public/tables/breakfast). Written by hand as the model for the writer. */
export const bathSheet: Sheet = {
  question: 'Why do my fingers go wrinkly in the bath?',
  tone: 'playful',
  answer:
    'Your nerves do it. When your fingertips stay wet, the nerves tell the tiny blood vessels inside to tighten, and that pulls the skin above them into folds.',
  facts: [
    {
      id: 'f1', kind: 'myth', say: 'Many people think that the skin soaks up water and swells.',
      quote: 'Received wisdom held that the water swelled your skin and made your fingers wrinkly', source: 0,
    },
    {
      id: 'f2', kind: 'evidence', say: 'Fingers with a damaged nerve stay smooth in water.',
      quote: 'Patients with nerve damage in their hands did not exhibit wrinkling in the affected fingers.', source: 1,
    },
    {
      id: 'f3', kind: 'cause', say: 'In water the nerves make the blood vessels under the skin tighten.',
      quote: 'blood vessels beneath the skin actually contract after prolonged immersion', source: 0,
    },
    {
      id: 'f4', kind: 'step', say: 'The tight vessels take up less room, so the skin above them is pulled down into folds.',
      quote: 'resulting in negative pressure and downward tugging of the outermost layer of skin.', source: 1,
    },
    {
      id: 'f5', kind: 'doubt', say: 'Whether wrinkles really give a better grip on wet things is still argued about.',
      quote: 'Water-induced finger wrinkles do not affect touch acuity or dexterity in handling wet objects', source: 2,
    },
  ],
  chain: ['f3', 'f4'],
  picture: 'the vessels under the skin get tight, and the skin above them sinks into folds',
  ask: 'Who wrinkled the finger?',
  choices: [
    { text: 'The water soaked in', right: false, common: true, why: 'Then a finger with a broken nerve would wrinkle too, and it stays smooth.' },
    { text: 'The soap dried it out', right: false, common: false, why: 'Fingers wrinkle in clear water as well.' },
    { text: 'Somebody inside pulled', right: true, common: false, why: 'The nerves tighten the vessels, and the skin is pulled in from below.' },
  ],
  secret: ['nerve', 'vessel', 'inside', 'blood'],
  doubt: { text: 'Scientists still argue about what the wrinkles are good for. Some tests found a better grip on wet things, others found none.', fact: 'f5' },
  tryIt: 'Hold one hand in warm water for ten minutes. Then pick up wet spoons, first with the dry hand, then with the wrinkled one.',
  sources: [
    { title: 'Do your fingers wrinkle the same way every time you’re in the water too long?', site: 'Binghamton University', url: 'https://www.binghamton.edu/news/story/5547/do-your-fingers-wrinkle-the-same-way-every-time-youre-in-the-water-too-long-new-research-says-yes' },
    { title: 'The Science Behind Pruney Fingers', site: 'The Scientist', url: 'https://www.the-scientist.com/the-science-behind-pruney-fingers-71410' },
    { title: 'Water-Induced Finger Wrinkles Do Not Affect Touch Acuity or Dexterity in Handling Wet Objects', site: 'PLoS ONE', url: 'https://pubmed.ncbi.nlm.nih.gov/24416318/' },
  ],
};

export const bathScript = `TITLE: The Big Soak
TAGLINE: She went in smooth.
SET: neon=BATHS | weather=rain | time=night | props=duck
PLAN: wake, meet, grill, guess, evidence, inside, truth, button, end
CAST: pott = t1 | Inspector Pott | the detective | voice=noir | wears=fedora,trench | intro=Always close to boiling.
CAST: nella = t6 | Nella Napkin | the skin on your finger | voice=dove | wears=pearls | intro=Freshly ironed. Until tonight.
CAST: water = paper:drop | Big Water | the bathwater | voice=brass | wears=chain | intro=He gets into everything.
CAST: butter = t7 | Slick Butter | the soap | voice=honey | wears=moustache | intro=Nobody has ever held him.
CAST: sugar = t8 | Sugar | a silent witness | really=the nerve | voice=hush | intro=Saw it all. Said nothing.
PAPER: duck = rubber duck | art=duck

SCENE: wake
pott (grumpy): Who turned on the light? My tea isn't READY!
nella (shocked, beg, to pott): Inspector! ONE bath, and look at my face!

SCENE: meet
nella (hurt, heart, to pott): I was IRONED this morning! Ten minutes in warm water... and now folds!
pott (calm, think, to nella): Folds. Nasty. Who was in that tub with you?
nella (scared, whisper, to pott): Only the water. And the soap.

SCENE: grill | who=water
pott (stern, slam, to water): You soaked into her! You blew her up like a SPONGE! {f1}
* shake water
water (smug, shrug, to pott): Everybody says that. I soak everybody. Ask around.
butter (sly, show, to pott): Don't look at me, Inspector. I slip. I never hold on.

SCENE: guess | ask=Who wrinkled Nella?
- water = The water soaked in (common)
- butter = The soap dried her out
+ ? = Somebody inside pulled

SCENE: evidence
* pin f2 "broken nerve"
pott (stern, point, to us): Same bath. Same soap. But this finger here has a broken nerve. {f2}
pott (shocked): Smooth as an EGG. Not one wrinkle! {f2}
* clear water
water (proud, cross): TOLD you.

SCENE: inside | rig=body | view=hand
sugar (calm, to us): Fingertips wet? Then I send the order. {f3}
* signal nerve vessel
*! squeeze vessel
* fold skin
narrator: The blood vessels tighten. The skin above them loses its cushion... and folds. {f3,f4}

SCENE: truth | stamp=INSIDE JOB
* sign sugar "THE NERVE"
pott (proud, point, to sugar): It was an INSIDE job! Her own nerves pulled the skin in. {f3,f4}

SCENE: button
nella (shocked, to pott): You mean... I did this to MYSELF?
* faint nella
pott (tired): Case closed. Somebody get her a towel.

SCENE: end
pott (happy, to us): And at last, my tea is READY. Hm. Why does it taste of SOAP?
butter (sly, shrug, to us): I told you, Inspector. I slip.
TRY: Hold one hand in warm water for ten minutes. Then pick up wet spoons, first with the dry hand, then with the wrinkled one.
`;
