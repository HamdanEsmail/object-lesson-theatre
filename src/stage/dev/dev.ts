import { faceSheet } from './sheets';

/** What tools/stills.mjs calls. Every sheet is a canvas; the tool saves it as a picture. */
const sheets = { faces: faceSheet };

declare global {
  interface Window { stills: (name: string, o: Record<string, string>) => Promise<string> }
}
window.stills = async (name, _o) => {
  const make = sheets[name as keyof typeof sheets];
  if (!make) throw new Error(`There is no sheet called ${name}`);
  return (await make()).toDataURL('image/jpeg', 0.88);
};
document.body.dataset.ready = 'yes';
