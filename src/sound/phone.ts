/**
 * An iPhone treats sound of a web page like the click of a key: with the mute switch on it stays silent. A page may say
 * that its sound is the point (navigator.audioSession, iOS 17 and later). Older ones believe it only while an ordinary
 * <audio> element plays, so an empty one does.
 */
export function insist(): void {
  const nav = navigator as Navigator & { audioSession?: { type: string } };
  if (nav.audioSession) {
    nav.audioSession.type = 'playback';
    return;
  }
  const apple = /iPhone|iPad|iPod/.test(nav.userAgent) || (/Macintosh/.test(nav.userAgent) && nav.maxTouchPoints > 1);
  if (!apple || nothing) return;
  nothing = new Audio(silence());
  nothing.loop = true;
  nothing.setAttribute('playsinline', '');
  nothing.play().catch(() => (nothing = null));
}
let nothing: HTMLAudioElement | null = null;

/** Half a second of nothing as a wave file. */
function silence(): string {
  const n = 4000, b = new DataView(new ArrayBuffer(44 + n));
  const word = (at: number, s: string) => [...s].forEach((c, i) => b.setUint8(at + i, c.charCodeAt(0)));
  word(0, 'RIFF'), b.setUint32(4, 36 + n, true), word(8, 'WAVEfmt '), b.setUint32(16, 16, true), b.setUint16(20, 1, true), b.setUint16(22, 1, true);
  b.setUint32(24, 8000, true), b.setUint32(28, 8000, true), b.setUint16(32, 1, true), b.setUint16(34, 8, true), word(36, 'data'), b.setUint32(40, n, true);
  for (let i = 0; i < n; i++) b.setUint8(44 + i, 128);
  return URL.createObjectURL(new Blob([b.buffer], { type: 'audio/wav' }));
}
