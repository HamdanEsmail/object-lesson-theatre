import type { Fact } from '../shared/types';

/** The model for a serious question. Quiet, warm, plain, and true. Played by a lamp and a cup. */
export const gentleQuestion = 'Why does Grandpa forget my name?';
export const gentleFacts: Pick<Fact, 'id' | 'kind' | 'say'>[] = [
  { id: 'f1', kind: 'cause', say: 'In Alzheimer’s disease the nerve cells of the brain slowly lose the connections between them.' },
  { id: 'f2', kind: 'step', say: 'When the connections are lost, messages no longer get through, and names and memories cannot be reached.' },
  { id: 'f3', kind: 'evidence', say: 'In a study, patients still had the feeling that a film gave them when they no longer remembered the film.' },
  { id: 'f4', kind: 'doubt', say: 'There is no cure yet; researchers are looking for one.' },
];
export const gentleScript = `TITLE: The Lamp Knows You
TAGLINE: About forgetting, and about what stays.
SET: neon= | weather=clear | time=evening
PLAN: wake, meet, inside, truth, end
CAST: cup = t2 | The Cup | a child who asks | voice=dove | intro=Has a question.
CAST: lamp = t1 | The Lamp | somebody who listens | voice=velvet | intro=Has time tonight.

SCENE: wake
cup (sad, to lamp): Lamp? Are you awake?
lamp (calm, to cup): For you, always.

SCENE: meet
cup (sad, to lamp): Grandpa looked at me today, and he didn't know my name.
lamp (loving, reach, to cup): That hurts. And it isn't your fault. It isn't his either.
lamp (calm, to cup): He has an illness. It's called Alzheimer's, and it's in his brain. {f1}

SCENE: inside | rig=signal | s1=eye | s2=brain | s3=letter | line=connections
lamp (calm, to us): When he sees you, a message sets off to find your name. {f2}
* send s1 s2
lamp (calm, to us): But the illness breaks the connections, one after the other. {f1}
* cut s2
* dim s3
lamp (sad, to us): Your name is lost on the way. He isn't hiding it. He can't reach it. {f2}

SCENE: truth
lamp (calm, to cup): So he forgets your name because the way to it is broken, not because he loves you less. {f1,f2}
cup (puzzled, to lamp): Does he feel ANYTHING when I come?
lamp (loving, heart, to cup): Yes. In a study, the good feeling stayed even when the reason was forgotten. {f3}

SCENE: end
lamp (calm, to us): There's no cure yet. People are looking for one. But you can sit with him, and that counts. {f4}
`;
