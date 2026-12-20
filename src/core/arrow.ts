/**
 * Mũi tên chỉ hướng xoay — sinh ra từ CHÍNH chuyển động quay của phép xoay.
 *
 * Mũi tên là quỹ đạo của một điểm nằm ngay ngoài tầng đang xoay, quay quanh trục
 * xoay theo đúng góc của phép xoay (moveGeometry). Vì animation 3D dùng cùng
 * trục và cùng góc, hướng mũi tên luôn trùng chiều chuyển động. Có kiểm thử
 * cho cả 12 phép xoay (tests/arrow.test.ts).
 */
import { moveGeometry, type Move, type Vec3 } from './cube';

/** Quay điểm p quanh trục đơn vị k một góc a (công thức Rodrigues, quy tắc bàn tay phải). */
export function rotateAxisAngle(p: Vec3, k: Vec3, a: number): Vec3 {
  const c = Math.cos(a);
  const s = Math.sin(a);
  const d = k[0] * p[0] + k[1] * p[1] + k[2] * p[2];
  const cx = k[1] * p[2] - k[2] * p[1];
  const cy = k[2] * p[0] - k[0] * p[2];
  const cz = k[0] * p[1] - k[1] * p[0];
  return [p[0] * c + cx * s + k[0] * d * (1 - c), p[1] * c + cy * s + k[1] * d * (1 - c), p[2] * c + cz * s + k[2] * d * (1 - c)];
}

/** Điểm bắt đầu của mũi tên: trên phần tầng nhìn thấy được từ phía trước–trên. */
export function arrowStart(m: Move): Vec3 {
  const g = moveGeometry(m);
  const a = g.axisVec;
  const R = 1.62; // ngay ngoài bề mặt khối (khối từ -1.5 đến 1.5)
  if (g.layers.length === 3) {
    // xoay cả khối: vòng lớn
    if (g.axis === 2) return [-1.2, 1.2, 1.7];
    return g.axis === 0 ? [1.7, -0.4, R] : [0.5, 1.7, R];
  }
  if (g.axis === 0) return [a[0] * 1.0, -0.35, R]; // R/L: bắt đầu ở mặt trước
  if (g.axis === 1) return [0.55, a[1] * 1.0, R]; // U/D: bắt đầu ở mặt trước
  // F/B: vòng tròn trong mặt
  return [-1.05, 1.05, a[2] * 1.62];
}

export interface ArrowPath {
  points: Vec3[];
  /** hướng tiếp tuyến tại đầu mũi tên (đơn vị) */
  tipDir: Vec3;
  tip: Vec3;
}

export function arrowPath(m: Move, samples = 24): ArrowPath {
  const g = moveGeometry(m);
  const k = g.axisVec;
  const total = g.angle * (Math.abs(g.quarter) === 2 ? 0.9 : 0.8);
  const p0 = arrowStart(m);
  const pts: Vec3[] = [];
  for (let i = 0; i <= samples; i++) pts.push(rotateAxisAngle(p0, k, (total * i) / samples));
  const tip = pts[pts.length - 1];
  // tiếp tuyến = vận tốc của điểm khi quay theo chiều của góc: sign(angle) * (k × p)
  const sgn = Math.sign(g.angle);
  const v: Vec3 = [sgn * (k[1] * tip[2] - k[2] * tip[1]), sgn * (k[2] * tip[0] - k[0] * tip[2]), sgn * (k[0] * tip[1] - k[1] * tip[0])];
  const L = Math.hypot(...v) || 1;
  return { points: pts, tip, tipDir: [v[0] / L, v[1] / L, v[2] / L] };
}
