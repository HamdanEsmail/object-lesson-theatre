import type { Thing } from '@shared/types';
import { type Ink, paintedLater } from './canvas';
import { fitFont, stampArt } from './cards';
import type { PhotoSource } from './cut';
import { LOUD, SHOW, TEXT } from './fonts';
import { TAU } from './math';
import { snapshot } from './snapshot';

const INK = '#1b2433';

/** Who plays whom in a detective case: a folder with a sheet in it, a stamp on top, and the photo in which the suspect was seen. */
export function policeFile(n: number, as: string, name: string, part: string, seen: { photo: PhotoSource; thing: Thing } | null): HTMLCanvasElement {
  return paintedLater(1120, 800, (g) => {
    const stamp = stampArt(part.toUpperCase());
    g.save();
    g.shadowColor = 'rgba(0,0,0,.45)';
    g.shadowBlur = 26;
    g.shadowOffsetY = 14;
    folder(g);
    g.restore();
    g.fillStyle = '#7a4d1c';
    g.font = `58px ${LOUD}`;
    g.textBaseline = 'middle';
    g.textAlign = 'center';
    g.fillText(`FILE ${n}`, 215, 72);

    g.translate(560, 420);
    g.rotate(-0.022);
    g.fillStyle = '#fffdf3';
    g.fillRect(-470, -270, 940, 560);
    g.fillStyle = 'rgba(70,120,160,.16)';
    for (let y = -170; y < 270; y += 52) g.fillRect(-470, y, 940, 3);
    g.fillStyle = 'rgba(201,24,47,.35)';
    g.fillRect(-414, -270, 3, 560);

    g.fillStyle = INK;
    const middle = seen ? 122 : 0, room = seen ? 600 : 850;
    fitFont(g, `${as}, as`, TEXT, 62, room);
    g.fillText(`${as}, as`, middle, -214);
    const cut = name.lastIndexOf(' '), rows = cut > 0 && name.length > 11 ? [name.slice(0, cut), name.slice(cut + 1)] : [name];
    const size = Math.min(...rows.map((r) => fitFont(g, r, SHOW, rows.length > 1 ? 122 : 160, room)));
    g.font = `${size}px ${SHOW}`;
    rows.forEach((r, i) => g.fillText(r, middle, -30 + (i - (rows.length - 1) / 2) * size * 0.98));
    // the stamp was pressed on in a hurry
    const w = Math.min(760, (stamp.width / stamp.height) * 170);
    g.rotate(-0.045);
    g.globalAlpha = 0.95;
    g.drawImage(stamp, -w / 2, 204 - (w * stamp.height) / stamp.width / 2, w, (w * stamp.height) / stamp.width);
    g.globalAlpha = 1;
    if (!seen) return clip(g);
    g.save();
    g.translate(-352, -92);
    g.rotate(-0.07);
    snapshot(g, seen.photo, seen.thing, 290);
    g.restore();
    clip(g, -712);
  });
}

function folder(g: Ink) {
  g.fillStyle = '#d9a95c';
  g.beginPath();
  g.roundRect(50, 26, 330, 160, 26);
  g.fill();
  g.fillStyle = '#ecc27a';
  g.beginPath();
  g.roundRect(34, 106, 1052, 650, 22);
  g.fill();
  g.strokeStyle = '#fff3d6';
  g.lineWidth = 7;
  g.stroke();
}
/** A paper clip at the upper edge. */
function clip(g: Ink, x = 0) {
  g.translate(x, 0);
  g.strokeStyle = '#8b99a8';
  g.lineWidth = 9;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(372, -300);
  g.lineTo(372, -196);
  g.arc(392, -196, 20, TAU / 2, 0, true);
  g.lineTo(412, -312);
  g.arc(384, -312, 28, 0, TAU / 2, true);
  g.lineTo(356, -210);
  g.stroke();
}
