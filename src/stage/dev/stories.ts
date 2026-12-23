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
};
