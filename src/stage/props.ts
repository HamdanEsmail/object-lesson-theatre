import { type Ink, gold, halo, oval, painted, rimmed, shade } from './canvas';
import { glovePicture } from './puppet/hands';

/** Large things that come into the picture in front of everybody. Painted once, hung up as cards. */

/** A magnifying glass, seen from very near: around it the picture is dark. */
export const loupe = (): HTMLCanvasElement => painted(1500, 1000, (g) => {
  const x = 750, y = 420, r = 372;
  g.fillStyle = halo(g, x, y, r, 900, [[0, 'rgba(8,4,26,.80)'], [1, 'rgba(8,4,26,.94)']]);
  g.beginPath();
  g.rect(0, 0, 1500, 1000);
  g.arc(x, y, r, 0, 7, true);
  g.fill();
  g.save();
  g.translate(x, y);
  g.rotate(-0.72);
  const grip = (w: number, colour: string | CanvasGradient) => {
    g.fillStyle = colour;
    g.beginPath();
    g.roundRect(-w / 2, r + 10, w, 520, w / 3);
    g.fill();
  };
  grip(122, '#fffdf6');
  grip(98, shade(g, [-50, 0, 50, 0], [[0, '#5a2a12'], [0.4, '#a8602e'], [1, '#4a200c']]));
  g.restore();
  for (const [grow, width, colour] of [[22, 66, '#fffdf6'], [22, 44, ''], [4, 8, 'rgba(60,30,0,.5)']] as const) {
    g.lineWidth = width;
    g.strokeStyle = colour || gold(g, x - r, y - r, x + r, y + r);
    g.beginPath();
    g.arc(x, y, r + grow, 0, 7);
    g.stroke();
  }
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,255,255,.5)';
  g.lineWidth = 24;
  g.beginPath();
  g.arc(x, y, r - 46, 3.5, 4.3);
  g.stroke();
  g.beginPath();
  g.arc(x, y, r - 46, 4.45, 4.55);
  g.stroke();
});

/** The stamp with its wooden handle, in the grip of a white glove as large as an actor. */
export const stampTool = (): HTMLCanvasElement => rimmed(900, 1000, (g) => {
  const wood = shade(g, [320, 0, 580, 0], [[0, '#6a3210'], [0.35, '#c97b3c'], [1, '#54260c']]);
  sleeve(g);
  g.fillStyle = wood;
  g.beginPath();
  g.moveTo(400, 560);
  g.quadraticCurveTo(440, 720, 330, 800);
  g.lineTo(570, 800);
  g.quadraticCurveTo(460, 720, 500, 560);
  g.fill();
  g.fillStyle = shade(g, [0, 790, 0, 900], [[0, '#a85a24'], [1, '#5a280c']]);
  g.beginPath();
  g.roundRect(60, 790, 780, 110, 24);
  g.fill();
  g.fillStyle = '#c4122c';
  g.fillRect(84, 898, 732, 44);
  g.fillStyle = 'rgba(255,255,255,.25)';
  g.fillRect(90, 806, 720, 14);
  g.save();
  g.translate(450, 470);
  g.scale(1, -1);
  g.drawImage(glovePicture('fist'), -330, -330, 660, 660);
  g.restore();
}, 10);
const sleeve = (g: Ink) => {
  g.fillStyle = shade(g, [300, 0, 600, 0], [[0, '#7a0f2e'], [0.5, '#c4284e'], [1, '#6a0a26']]);
  g.fillRect(320, 0, 260, 330);
  g.fillStyle = gold(g, 300, 250, 600, 330);
  g.beginPath();
  g.roundRect(296, 262, 308, 66, 22);
  g.fill();
  g.fillStyle = '#fff3d0';
  for (const x of [360, 450, 540]) {
    oval(g, x, 296, 12, 12);
    g.fill();
  }
};
