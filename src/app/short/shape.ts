/** Seconds of the card at the end. */
export const CARD = 2.6;
/** A wide film for wide screens, a tall one for phones: that is how it is watched where it is sent. `page`: how wide the stage believes to be, for its letters. */
export const sizeFor = (tall: boolean) => (tall ? { W: 720, H: 1280, page: 420 } : { W: 1280, H: 720, page: 1280 });
/** A browser that can write films at all. Which kind of film is asked when it begins. */
export const canFilm = (): boolean => typeof VideoEncoder !== 'undefined' && typeof OfflineAudioContext !== 'undefined';
