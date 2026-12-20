/**
 * Hình Rubik nhỏ dạng isometric (SVG) để so sánh Trước/Sau và minh hoạ mục tiêu.
 * Hiển thị 3 mặt U (trên), F (trước), R (phải) theo đúng hướng cầm.
 */
import type { Color, CubeState } from '../core/cube';
import { COLOR_CSS } from '../three/CubeView';
import { svg } from './dom';

export type IsoColor = Color | 'X';
const C = (c: IsoColor) => (c === 'X' ? '#D5DAE3' : COLOR_CSS[c]);

function P(s: number, ox: number, oy: number) {
  return (x: number, y: number, z: number): [number, number] => [ox + (x - z) * 0.866 * s, oy + (x + z) * 0.5 * s - y * s];
}
const pts = (a: [number, number][]) => a.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');

export interface IsoOpts {
  size?: number;
  star?: number[]; // chỉ số ô (0..53) cần vẽ ngôi sao (chỉ ô thuộc U/F/R)
  home?: number[];
  label?: string;
}

export function isoCube(s: readonly IsoColor[], o: IsoOpts = {}): SVGSVGElement {
  const size = o.size ?? 150;
  const sc = size / 6.9;
  const ox = size / 2;
  const oy = size * 0.47;
  const p = P(sc, ox - 0 * sc, oy);
  const e = 0.08;
  const polys: string[] = [];
  const centers: Record<number, [number, number]> = {};
  // U: chỉ số 0..8 (hàng 0 = phía sau)
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const idx = 0 * 9 + j * 3 + i;
      const q: [number, number][] = [p(i + e - 1.5, 1.5, j + e - 1.5), p(i + 1 - e - 1.5, 1.5, j + e - 1.5), p(i + 1 - e - 1.5, 1.5, j + 1 - e - 1.5), p(i + e - 1.5, 1.5, j + 1 - e - 1.5)];
      polys.push(`<polygon points="${pts(q)}" fill="${C(s[idx])}" stroke="#1B1F2A" stroke-width="1.2" stroke-linejoin="round"/>`);
      centers[idx] = p(i + 0.5 - 1.5, 1.5, j + 0.5 - 1.5);
    }
  // F: chỉ số 18..26
  for (let w = 0; w < 3; w++)
    for (let i = 0; i < 3; i++) {
      const idx = 18 + w * 3 + i;
      const a = 1.5 - w - e,
        b = 0.5 - w + e;
      const q: [number, number][] = [p(i + e - 1.5, a, 1.5), p(i + 1 - e - 1.5, a, 1.5), p(i + 1 - e - 1.5, b, 1.5), p(i + e - 1.5, b, 1.5)];
      polys.push(`<polygon points="${pts(q)}" fill="${C(s[idx])}" stroke="#1B1F2A" stroke-width="1.2" stroke-linejoin="round"/>`);
      centers[idx] = p(i + 0.5 - 1.5, 1 - w, 1.5);
    }
  // R: chỉ số 9..17 (cột 0 = phía trước)
  for (let w = 0; w < 3; w++)
    for (let k = 0; k < 3; k++) {
      const idx = 9 + w * 3 + k;
      const a = 1.5 - w - e,
        b = 0.5 - w + e,
        z1 = 1.5 - k - e,
        z0 = 0.5 - k + e;
      const q: [number, number][] = [p(1.5, a, z1), p(1.5, a, z0), p(1.5, b, z0), p(1.5, b, z1)];
      polys.push(`<polygon points="${pts(q)}" fill="${C(s[idx])}" stroke="#1B1F2A" stroke-width="1.2" stroke-linejoin="round"/>`);
      centers[idx] = p(1.5, 1 - w, 1 - k);
    }
  const body = pts([p(-1.5, 1.5, -1.5), p(1.5, 1.5, -1.5), p(1.5, -1.5, -1.5), p(1.5, -1.5, 1.5), p(-1.5, -1.5, 1.5), p(-1.5, 1.5, 1.5)]);
  const star = (c: [number, number], r: number) => {
    const q: [number, number][] = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const rr = i % 2 ? r * 0.45 : r;
      q.push([c[0] + rr * Math.cos(a), c[1] + rr * Math.sin(a)]);
    }
    return `<polygon points="${pts(q)}" fill="#FFC21A" stroke="#1B1F2A" stroke-width="1.4" stroke-linejoin="round"/>`;
  };
  const house = (c: [number, number], r: number) =>
    `<g transform="translate(${c[0].toFixed(1)},${c[1].toFixed(1)})"><circle r="${r}" fill="#fff" stroke="#2F6FEB" stroke-width="2"/><path d="M${-r * 0.5} 0 L0 ${-r * 0.5} L${r * 0.5} 0 M${-r * 0.36} ${-r * 0.1} V${r * 0.5} H${r * 0.36} V${-r * 0.1}" fill="none" stroke="#2F6FEB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  const marks = [...(o.home ?? []).filter((i) => centers[i]).map((i) => house(centers[i], sc * 0.42)), ...(o.star ?? []).filter((i) => centers[i]).map((i) => star(centers[i], sc * 0.42))];
  return svg(
    `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${o.label ?? 'Rubik'}"><polygon points="${body}" fill="#1B1F2A" stroke="#1B1F2A" stroke-width="${sc * 0.18}" stroke-linejoin="round"/>${polys.join('')}${marks.join('')}</svg>`,
  );
}

/** Che các ô không thuộc tập `keep` thành màu xám (minh hoạ mục tiêu). */
export function masked(s: CubeState, keep: (i: number) => boolean): IsoColor[] {
  return s.map((c, i) => (keep(i) || i % 9 === 4 ? c : 'X'));
}
