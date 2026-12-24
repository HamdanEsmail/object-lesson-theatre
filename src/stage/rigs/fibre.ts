import * as THREE from 'three';
import { painted } from '../canvas';

/** A round strand with a white cut edge and the fine lines of a twisted fibre. */
export const fibre = (tone: string): HTMLCanvasElement => {
  const css = (k: number, to: string) => `#${new THREE.Color(tone).lerp(new THREE.Color(to), k).getHexString()}`;
  return painted(1024, 48, (g) => {
    const s = g.createLinearGradient(0, 0, 0, 48);
    ([[0, '#fff6e8'], [0.09, '#fff6e8'], [0.1, css(0.4, '#3a1408')], [0.28, tone], [0.4, css(0.6, '#ffffff')], [0.55, tone], [0.89, css(0.45, '#3a1408')], [0.9, '#fff6e8'], [1, '#fff6e8']] as const).forEach(([k, c]) => s.addColorStop(k, c));
    g.fillStyle = s;
    g.fillRect(0, 0, 1024, 48);
    g.lineWidth = 2.5;
    for (let i = 0; i < 60; i++) {
      g.strokeStyle = i % 2 ? 'rgba(255,255,255,.28)' : 'rgba(70,20,10,.2)';
      g.beginPath();
      g.moveTo(i * 17.4, 42);
      g.quadraticCurveTo(i * 17.4 + 12, 26, i * 17.4 + 16, 6);
      g.stroke();
    }
  });
};
