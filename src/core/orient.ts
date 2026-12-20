/**
 * Sửa hướng mặt khi chụp: bé có thể cầm Rubik lệch 90/180 độ so với hình hướng dẫn,
 * khi đó từng mặt đọc đúng màu nhưng ghép lại thành khối không có thật.
 * Thử 4 hướng cho mỗi mặt (4^6 = 4096 tổ hợp), giữ các tổ hợp hợp lệ, chọn tổ hợp
 * xoay ít mặt nhất. Tâm không đổi khi xoay nên không ảnh hưởng mặt nào ở đâu.
 * Đây là sửa lỗi CẦM MÁY khi chụp, không phải sửa màu: không đổi màu ô nào.
 */
import { CORNERS, EDGES, FACES, centerIndex, type Color, type CubeState } from './cube';
import { validateState } from './validate';

/** Xoay một mặt 90° theo chiều kim đồng hồ: ô mới j lấy từ ô cũ CW[j]. */
export const CW = [6, 3, 0, 7, 4, 1, 8, 5, 2];

/** Chỉ số ô cũ (0..8) mà ô j lấy sau q lần xoay theo chiều kim đồng hồ. */
export function rotSource(q: number): number[] {
  let src = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  for (let t = 0; t < ((q % 4) + 4) % 4; t++) src = CW.map((j) => src[j]);
  return src;
}

/** Áp xoay q[f] (theo thứ tự FACES) cho một mảng 54 phần tử bất kỳ. */
export function rotateFaces<T>(arr: readonly T[], q: readonly number[]): T[] {
  const out = [...arr];
  FACES.forEach((_, f) => {
    const src = rotSource(q[f]);
    for (let j = 0; j < 9; j++) out[f * 9 + j] = arr[f * 9 + src[j]];
  });
  return out;
}

export interface OrientFix {
  /** Số lần xoay theo chiều kim đồng hồ cho từng mặt (thứ tự FACES). */
  rots: number[];
  state: Color[];
  /** Số trạng thái hợp lệ khác nhau tìm được (1 = chắc chắn). */
  options: number;
}

const cost = (q: number[]) => q.filter((x) => x).length * 10 + q.reduce((a, x) => a + Math.min(x, 4 - x), 0);

/**
 * Trả về cách xoay mặt giúp khối hợp lệ, hoặc null nếu không có. Khối đã hợp lệ thì rots toàn 0.
 * Tìm quay lui theo từng mặt: khi mọi mặt của một viên đã chọn hướng, viên đó phải có bộ màu
 * của một viên thật (theo màu tâm); sai thì cắt nhánh. Chỉ kiểm tra đầy đủ ở lá.
 */
export function fixFaceRotations(s: CubeState): OrientFix | null {
  const centre = FACES.map((f) => s[centerIndex(f)]);
  const key = (cs: Color[]) => [...cs].sort().join('');
  const real = new Set<string>([...EDGES, ...CORNERS].map((p) => key(p.facelets.map((i) => centre[Math.floor(i / 9)]))));
  const pieces = [...EDGES, ...CORNERS].map((p) => ({ fs: p.facelets, last: Math.max(...p.facelets.map((i) => Math.floor(i / 9))) }));
  const srcs = [0, 1, 2, 3].map(rotSource);
  const q = [0, 0, 0, 0, 0, 0];
  const colorAt = (i: number) => s[Math.floor(i / 9) * 9 + srcs[q[Math.floor(i / 9)]][i % 9]];
  const found: { q: number[]; st: Color[] }[] = [];
  const rec = (f: number) => {
    if (f === 6) {
      const st = rotateFaces(s, q);
      if (validateState(st).ok) found.push({ q: [...q], st });
      return;
    }
    for (let r = 0; r < 4; r++) {
      q[f] = r;
      let ok = true;
      for (const p of pieces) if (p.last === f && !real.has(key(p.fs.map(colorAt)))) { ok = false; break; }
      if (ok) rec(f + 1);
    }
    q[f] = 0;
  };
  rec(0);
  if (!found.length) return null;
  found.sort((a, b) => cost(a.q) - cost(b.q));
  const distinct = new Set(found.map((x) => x.st.join(''))).size;
  return { rots: found[0].q, state: found[0].st, options: distinct };
}
