/**
 * Sửa hướng mặt khi chụp: bé có thể cầm Rubik lệch 90/180 độ so với hình hướng dẫn,
 * khi đó từng mặt đọc đúng màu nhưng ghép lại thành khối không có thật.
 * Thử 4 hướng cho mỗi mặt (4^6 = 4096 tổ hợp), giữ các tổ hợp hợp lệ, chọn tổ hợp
 * xoay ít mặt nhất. Tâm không đổi khi xoay nên không ảnh hưởng mặt nào ở đâu.
 * Đây là sửa lỗi CẦM MÁY khi chụp, không phải sửa màu: không đổi màu ô nào.
 */
import { FACES, type Color, type CubeState } from './cube';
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

/** Trả về cách xoay mặt giúp khối hợp lệ, hoặc null nếu không có. Khối đã hợp lệ thì rots toàn 0. */
export function fixFaceRotations(s: CubeState): OrientFix | null {
  const found: { q: number[]; st: Color[] }[] = [];
  for (let m = 0; m < 4 ** 6; m++) {
    const q = FACES.map((_, i) => Math.floor(m / 4 ** i) % 4);
    const st = rotateFaces(s, q);
    if (validateState(st).ok) found.push({ q, st });
  }
  if (!found.length) return null;
  found.sort((a, b) => cost(a.q) - cost(b.q));
  const distinct = new Set(found.map((x) => x.st.join(''))).size;
  return { rots: found[0].q, state: found[0].st, options: distinct };
}
