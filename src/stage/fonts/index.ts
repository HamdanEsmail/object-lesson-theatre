/** The three typefaces of the theatre, all under the SIL Open Font License. Canvas text needs them loaded before painting. */
const FACES = {
  Shrikhand: new URL('./shrikhand.woff2', import.meta.url).href,
  'Lilita One': new URL('./lilita-one.woff2', import.meta.url).href,
  'Baloo 2': new URL('./baloo-2-bold.woff2', import.meta.url).href,
};
export const SHOW = 'Shrikhand', LOUD = '"Lilita One"', TEXT = '"Baloo 2"';

let ready: Promise<void> | null = null;
export const loadFonts = (): Promise<void> => (ready ??= load());

async function load() {
  await Promise.all(Object.entries(FACES).map(async ([name, url]) => {
    try {
      document.fonts.add(await new FontFace(name, `url(${url})`).load());
    } catch {
      // Without its typeface a word is still a word: the browser takes another one.
    }
  }));
}
