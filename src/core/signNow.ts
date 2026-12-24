import type { CubeState } from './cube';
import { cornerAtHome, yellowCorners, yellowCrossShape, yellowFaceFacelets } from './solver';

/** Dấu hiệu đang thấy trên khối (tầng 4–7, vàng ở trên). */
export function signNow(stage: number, s: CubeState): string | undefined {
  try {
    if (stage === 4) return yellowCrossShape(s);
    if (stage === 5) {
      const m = [2, 1, 5, 4].map((f) => s[f * 9 + 1] === s[f * 9 + 4]); // F, R, B, L
      const n = m.filter(Boolean).length;
      if (n < 2) return 'none';
      return m.some((x, i) => x && m[(i + 1) % 4]) ? 'adj' : 'opp';
    }
    if (stage === 6) return yellowCorners(s).some((c) => cornerAtHome(s, c)) ? 'one' : 'none6';
    if (stage === 7) {
      const Y = s[yellowFaceFacelets(s)[4]];
      if (s[4] === Y) return 'flip7';
      if (s[3 * 9 + 4] !== Y) return undefined;
      return s[1 * 9 + 6] === Y ? 'right' : s[2 * 9 + 8] === Y ? 'front' : 'next';
    }
  } catch { /* khối chưa đúng đầu bước */ }
  return undefined;
}

