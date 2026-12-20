/**
 * Đọc màu từ ảnh chụp — chạy trên máy, không dùng AI.
 *
 * Các bước:
 *  1. Cân bằng trắng: dùng ô TÂM của mặt trắng (biết chắc là trắng) để chỉnh
 *     ánh sáng vàng/xanh của đèn trong nhà. Vì vậy mặt trắng được chụp đầu tiên.
 *  2. So với màu mẫu trong không gian Lab. Màu mẫu ban đầu là màu Rubik thường gặp,
 *     rồi được thay bằng màu THẬT của tâm mỗi mặt khi mặt đó được chụp
 *     (tâm không bao giờ đổi màu nên biết chắc).
 *  3. Cam và đỏ chỉ khác nhau ở độ "vàng" (trục b của Lab) và độ sáng, nên hai
 *     trục này được tính nặng hơn.
 *  4. Sau khi đủ 6 mặt: cân lại để mỗi màu đúng 9 ô — ô nào ít chắc chắn nhất
 *     bị chuyển sang màu còn thiếu.
 *  Mỗi ô trả về danh sách màu xếp theo khả năng, để chạm một lần là đổi sang
 *  màu đoán tiếp theo.
 */
import type { Color } from './cube';

export type RGB = number[];
export const COLOR_ORDER: Color[] = ['W', 'Y', 'O', 'R', 'G', 'B'];

/** Màu mẫu mặc định (sRGB, sau cân bằng trắng). */
const DEFAULT_REF: Record<Color, RGB> = {
  W: [232, 232, 228],
  Y: [228, 208, 40],
  O: [240, 118, 28],
  R: [196, 28, 42],
  G: [28, 158, 80],
  B: [26, 88, 196],
};

function lin(c: number) {
  c /= 255;
  return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
}
export function rgbToLab([r, g, b]: RGB): number[] {
  const R = lin(r), G = lin(g), B = lin(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  x = t(x);
  y = t(y);
  z = t(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Hệ số cân bằng trắng từ màu đo được của một ô trắng. */
export function whiteGains(white: RGB | undefined): RGB {
  if (!white) return [1, 1, 1];
  const m = Math.max(white[0], white[1], white[2], 1);
  const n = Math.min(white[0], white[1], white[2]);
  // ô "trắng" đo được quá đậm màu (chụp lệch, không phải ô trắng) → không chỉnh
  if (m / Math.max(n, 1) > 1.8 || m < 60) return [1, 1, 1];
  // đưa ô trắng về xám sáng (giữ độ sáng tương đối, chỉ chỉnh lệch màu và phơi sáng)
  const target = Math.min(235, Math.max(150, m));
  return white.map((v) => Math.min(4, target / Math.max(v, 8)));
}
export const applyGains = (c: RGB, g: RGB): RGB => c.map((v, i) => Math.min(255, v * g[i]));

/** Khoảng cách có trọng số: nhấn mạnh màu sắc (a, b), giảm độ sáng (bóng đổ). */
function dist(l1: number[], l2: number[]) {
  const dL = l1[0] - l2[0];
  const da = l1[1] - l2[1];
  const db = l1[2] - l2[2];
  // độ bão hoà thấp (gần xám) → ưu tiên trắng
  return 0.35 * dL * dL + 1.0 * da * da + 1.25 * db * db;
}

export interface Refs {
  gains: RGB;
  lab: Record<Color, number[]>;
}

/** Màu mẫu: mặc định, thay bằng tâm thật đã chụp (đã cân bằng trắng). */
export function buildRefs(centers: Partial<Record<Color, RGB>>, white?: RGB): Refs {
  const gains = whiteGains(white ?? centers.W);
  const lab = {} as Record<Color, number[]>;
  for (const c of COLOR_ORDER) {
    const raw = centers[c];
    lab[c] = rgbToLab(raw ? applyGains(raw, gains) : DEFAULT_REF[c]);
  }
  return { gains, lab };
}

export interface Guess {
  ranked: Color[]; // màu xếp theo khả năng
  costs: Record<Color, number>;
}

export function guessOne(rgb: RGB, refs: Refs): Guess {
  const l = rgbToLab(applyGains(rgb, refs.gains));
  const costs = {} as Record<Color, number>;
  for (const c of COLOR_ORDER) costs[c] = dist(l, refs.lab[c]);
  // ô rất nhạt màu (chroma thấp) và sáng: gần như chắc là trắng
  const chroma = Math.hypot(l[1], l[2]);
  if (chroma < 14 && l[0] > 55) costs.W *= 0.3;
  const ranked = [...COLOR_ORDER].sort((a, b) => costs[a] - costs[b]);
  return { ranked, costs };
}

/**
 * Đọc cả khối (54 ô, thứ tự facelet). `centerColors[f]` là màu tâm mặt f (biết trước).
 * `locked`: ô người dùng đã sửa tay — giữ nguyên.
 * Trả về màu và các lựa chọn xếp hạng cho từng ô.
 */
export function classifyAll(samples: RGB[], centerColors: Color[], locked: Map<number, Color> = new Map()): { colors: Color[]; guesses: Guess[] } {
  const centers: Partial<Record<Color, RGB>> = {};
  centerColors.forEach((c, f) => (centers[c] = samples[f * 9 + 4]));
  const refs = buildRefs(centers);
  const guesses = samples.map((s) => guessOne(s, refs));
  const colors: Color[] = guesses.map((g, i) => (i % 9 === 4 ? centerColors[Math.floor(i / 9)] : locked.get(i) ?? g.ranked[0]));
  balance(colors, guesses, (i) => i % 9 === 4 || locked.has(i));
  // xếp hạng lại để màu đang chọn đứng đầu (chạm → màu kế tiếp)
  guesses.forEach((g, i) => (g.ranked = [colors[i], ...g.ranked.filter((c) => c !== colors[i])]));
  return { colors, guesses };
}

/** Cân lại để mỗi màu đúng 9 ô, chuyển những ô ít chắc chắn nhất. */
export function balance(colors: Color[], guesses: Guess[], fixed: (i: number) => boolean) {
  for (let iter = 0; iter < 60; iter++) {
    const count = Object.fromEntries(COLOR_ORDER.map((c) => [c, 0])) as Record<Color, number>;
    colors.forEach((c) => count[c]++);
    const over = COLOR_ORDER.filter((c) => count[c] > 9);
    const under = COLOR_ORDER.filter((c) => count[c] < 9);
    if (!over.length || !under.length) return;
    let best: { i: number; to: Color; d: number } | undefined;
    for (let i = 0; i < colors.length; i++) {
      if (fixed(i) || !over.includes(colors[i])) continue;
      for (const to of under) {
        const d = guesses[i].costs[to] - guesses[i].costs[colors[i]];
        if (!best || d < best.d) best = { i, to, d };
      }
    }
    if (!best) return;
    colors[best.i] = best.to;
  }
}

/** Tương thích cũ: chỉ trả về màu. */
export function classify(samples: RGB[], centerColors: Color[]): Color[] {
  return classifyAll(samples, centerColors).colors;
}

/** Đoán 9 ô của MỘT mặt ngay sau khi chụp (dùng các tâm đã biết đến lúc đó). */
export function classifyFace(face: RGB[], faceCenter: Color, knownCenters: Partial<Record<Color, RGB>>): Guess[] {
  const centers = { ...knownCenters, [faceCenter]: face[4] };
  const refs = buildRefs(centers);
  return face.map((s, k) => {
    const g = guessOne(s, refs);
    if (k === 4) g.ranked = [faceCenter, ...g.ranked.filter((c) => c !== faceCenter)];
    return g;
  });
}

/** Lấy mẫu màu một ô: trung vị từng kênh (bền với vệt sáng, viền đen). */
export function medianRGB(data: Uint8ClampedArray): RGB {
  const r: number[] = [], g: number[] = [], b: number[] = [];
  for (let i = 0; i < data.length; i += 4) {
    r.push(data[i]);
    g.push(data[i + 1]);
    b.push(data[i + 2]);
  }
  const med = (a: number[]) => {
    a.sort((x, y) => x - y);
    return a[Math.floor(a.length / 2)] ?? 0;
  };
  return [med(r), med(g), med(b)];
}
