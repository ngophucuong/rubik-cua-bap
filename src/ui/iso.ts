/**
 * Hình Rubik nhỏ dạng isometric (SVG) để so sánh Trước/Sau và minh hoạ mục tiêu.
 * Hiển thị 3 mặt U (trên), F (trước), R (phải) theo đúng hướng cầm.
 */
import { FACELETS, inLayer, moveGeometry, type Color, type CubeState, type Move } from '../core/cube';
import { COLOR_CSS } from '../three/CubeView';
import { svg } from './dom';

export type IsoColor = Color | 'X';
const C = (c: IsoColor) => (c === 'X' ? '#D5DAE3' : COLOR_CSS[c]);
const GREY = '#C9D0DC';

function P(s: number, ox: number, oy: number) {
  return (x: number, y: number, z: number): [number, number] => [ox + (x - z) * 0.866 * s, oy + (x + z) * 0.5 * s - y * s];
}
const pts = (a: [number, number][]) => a.map((q) => q[0].toFixed(1) + ',' + q[1].toFixed(1)).join(' ');

export interface IsoOpts {
  size?: number;
  star?: number[]; // chỉ số ô (0..53) cần vẽ ngôi sao (chỉ ô thuộc U/F/R)
  home?: number[];
  label?: string;
  /** tầng sắp xoay: viền tím quanh các ô của tầng + mũi tên trắng trên nền tím chỉ chiều xoay */
  layer?: Move;
  /** ô nào giữ màu; các ô khác tô xám nhạt (tâm luôn giữ màu) */
  keep?: (i: number) => boolean;
}

/** Chiếu 3D → 2D đúng như hình iso (dùng chung cho mũi tên). */
function proj(sc: number, ox: number, oy: number, v: [number, number, number]) {
  return P(sc, ox, oy)(v[0], v[1], v[2]);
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
  const g = o.layer ? moveGeometry(o.layer) : undefined;
  const inL = (idx: number) => !!g && inLayer(FACELETS[idx].pos, g);
  const starSet = new Set(o.star ?? []);
  // ngôi sao luôn giữ màu thật dù các ô khác xám
  const fill = (idx: number) => (o.keep && idx % 9 !== 4 && !starSet.has(idx) && !o.keep(idx) ? GREY : C(s[idx]));
  const stroke = (idx: number) => (inL(idx) ? 'stroke="#6D3FD1" stroke-width="2.6"' : 'stroke="#1B1F2A" stroke-width="1.2"');
  // U: chỉ số 0..8 (hàng 0 = phía sau)
  for (let j = 0; j < 3; j++)
    for (let i = 0; i < 3; i++) {
      const idx = 0 * 9 + j * 3 + i;
      const q: [number, number][] = [p(i + e - 1.5, 1.5, j + e - 1.5), p(i + 1 - e - 1.5, 1.5, j + e - 1.5), p(i + 1 - e - 1.5, 1.5, j + 1 - e - 1.5), p(i + e - 1.5, 1.5, j + 1 - e - 1.5)];
      polys.push(`<polygon points="${pts(q)}" fill="${fill(idx)}" ${stroke(idx)} stroke-linejoin="round"/>`);
      centers[idx] = p(i + 0.5 - 1.5, 1.5, j + 0.5 - 1.5);
    }
  // F: chỉ số 18..26
  for (let w = 0; w < 3; w++)
    for (let i = 0; i < 3; i++) {
      const idx = 18 + w * 3 + i;
      const a = 1.5 - w - e,
        b = 0.5 - w + e;
      const q: [number, number][] = [p(i + e - 1.5, a, 1.5), p(i + 1 - e - 1.5, a, 1.5), p(i + 1 - e - 1.5, b, 1.5), p(i + e - 1.5, b, 1.5)];
      polys.push(`<polygon points="${pts(q)}" fill="${fill(idx)}" ${stroke(idx)} stroke-linejoin="round"/>`);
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
      polys.push(`<polygon points="${pts(q)}" fill="${fill(idx)}" ${stroke(idx)} stroke-linejoin="round"/>`);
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
  // mũi tên trên một ô của tầng: hướng = vận tốc thật của ô đó khi xoay (cùng hình học với 3D)
  const glyph: string[] = [];
  if (g && Math.abs(g.quarter) !== 0) {
    const sgn = Math.sign(g.angle);
    const k = g.axisVec;
    let best: { idx: number; d: [number, number]; len: number } | undefined;
    for (const idx of Object.keys(centers).map(Number)) {
      if (!inL(idx) || idx % 9 === 4 || (o.star ?? []).includes(idx) || (o.home ?? []).includes(idx)) continue;
      const f = FACELETS[idx];
      const pnt: [number, number, number] = [f.pos[0] + f.normal[0] * 0.5, f.pos[1] + f.normal[1] * 0.5, f.pos[2] + f.normal[2] * 0.5];
      const v: [number, number, number] = [sgn * (k[1] * pnt[2] - k[2] * pnt[1]), sgn * (k[2] * pnt[0] - k[0] * pnt[2]), sgn * (k[0] * pnt[1] - k[1] * pnt[0])];
      // chỉ lấy phần vận tốc nằm trong mặt của ô (mũi tên vẽ trên mặt ô)
      const n = f.normal;
      const dn = v[0] * n[0] + v[1] * n[1] + v[2] * n[2];
      const vt: [number, number, number] = [v[0] - dn * n[0], v[1] - dn * n[1], v[2] - dn * n[2]];
      const a = proj(sc, ox, oy, pnt), b = proj(sc, ox, oy, [pnt[0] + vt[0] * 0.3, pnt[1] + vt[1] * 0.3, pnt[2] + vt[2] * 0.3]);
      const d: [number, number] = [b[0] - a[0], b[1] - a[1]];
      const len = Math.hypot(d[0], d[1]) + (f.face === 'F' ? 2 : 0);
      if (!best || len > best.len) best = { idx, d, len };
    }
    if (best && Math.hypot(...best.d) > 0.5) {
      const c = centers[best.idx];
      const L = Math.hypot(...best.d);
      const ux = best.d[0] / L, uy = best.d[1] / L;
      const r = sc * 0.36;
      const t0: [number, number] = [c[0] - ux * r, c[1] - uy * r], t1: [number, number] = [c[0] + ux * r, c[1] + uy * r];
      const hx = -uy * r * 0.5, hy = ux * r * 0.5;
      glyph.push(`<circle cx="${c[0].toFixed(1)}" cy="${c[1].toFixed(1)}" r="${(sc * 0.46).toFixed(1)}" fill="#6D3FD1" stroke="#fff" stroke-width="1.5"/>`);
      glyph.push(`<path d="M${t0[0].toFixed(1)} ${t0[1].toFixed(1)} L${t1[0].toFixed(1)} ${t1[1].toFixed(1)} M${(t1[0] - ux * r * 0.6 + hx).toFixed(1)} ${(t1[1] - uy * r * 0.6 + hy).toFixed(1)} L${t1[0].toFixed(1)} ${t1[1].toFixed(1)} L${(t1[0] - ux * r * 0.6 - hx).toFixed(1)} ${(t1[1] - uy * r * 0.6 - hy).toFixed(1)}" fill="none" stroke="#fff" stroke-width="${Math.max(2, sc * 0.13).toFixed(1)}" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  const marks = [...glyph, ...(o.home ?? []).filter((i) => centers[i]).map((i) => house(centers[i], sc * 0.42)), ...(o.star ?? []).filter((i) => centers[i]).map((i) => star(centers[i], sc * 0.42))];
  return svg(
    `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${o.label ?? 'Rubik'}"><polygon points="${body}" fill="#1B1F2A" stroke="#1B1F2A" stroke-width="${sc * 0.18}" stroke-linejoin="round"/>${polys.join('')}${marks.join('')}</svg>`,
  );
}

/** Che các ô không thuộc tập `keep` thành màu xám (minh hoạ mục tiêu). */
export function masked(s: CubeState, keep: (i: number) => boolean): IsoColor[] {
  return s.map((c, i) => (keep(i) || i % 9 === 4 ? c : 'X'));
}
