/**
 * The network in front of Convex keeps a copy of a file only if its name says that it will never change. So every build
 * gives our pictures, sounds and films a second name with a mark in it (tools/media.ts), and the pages ask for that one.
 * Otherwise Convex would send the trailer and the music again to everybody who comes, and that is what it counts.
 */
declare const __MEDIA__: string; // comes from vite.config.ts, and only into a finished build

const OURS = /^\/(?:trailer|sound|shows|tables|pictures)\/[^?"]+\.(?:mp4|mp3|jpg|webp)$/;
export const isMedia = (path: string): boolean => OURS.test(path);
/** `/sound/noises.mp3` with the mark `m1ab` is `/sound/noises-m1ab.mp3`. */
export const marked = (path: string, mark: string): string => (mark && isMedia(path) ? path.replace(/\.(\w+)$/, `-${mark}.$1`) : path);

const MARK = typeof __MEDIA__ === 'undefined' ? '' : __MEDIA__;
/** The address from which a page loads one of our own files. Everything else stays as it is. */
export const media = (path: string, mark = MARK): string => marked(path, mark);
/** The same for a kept film, which names its photo and its voices itself. */
export const withMedia = <T>(json: string, mark = MARK): T => JSON.parse(json, (_, value) => (typeof value === 'string' ? marked(value, mark) : value)) as T;
