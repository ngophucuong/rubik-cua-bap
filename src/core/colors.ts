/** Nhận màu từ ảnh chụp — chạy trên máy, không dùng AI. */
import type { Color } from './cube';

function rgbToLab([r, g, b]: number[]): number[] {
  const f = (c: number) => {
    c /= 255;
    return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
  };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  x = t(x); y = t(y); z = t(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Gán màu: mỗi ô vào tâm gần nhất trong không gian Lab. Xuất ra để kiểm thử. */
export function classify(samples: number[][], centerColors: Color[]): Color[] {
  const labs = samples.map(rgbToLab);
  const refs = centerColors.map((c, fi) => ({ c, lab: labs[fi * 9 + 4] }));
  return labs.map((l) => {
    let best = refs[0];
    let bd = Infinity;
    for (const r of refs) {
      const d = (l[0] - r.lab[0]) ** 2 * 0.5 + (l[1] - r.lab[1]) ** 2 + (l[2] - r.lab[2]) ** 2;
      if (d < bd) { bd = d; best = r; }
    }
    return best.c;
  });
}

