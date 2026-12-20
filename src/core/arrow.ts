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

/**
 * Điểm bắt đầu của mũi tên. Đặt sao cho GIỮA cung nằm ở chỗ dễ thấy nhất từ góc nhìn
 * mặc định (trước–phải–trên) và nằm hẳn ra ngoài khối, để các viên đang xoay không che:
 *  - R/L/x: giữa cung ở cạnh trước–trên; U/D/y: ở cạnh trước–phải (bán kính 2.45 > góc khối 2.12).
 *  - F/B/z: vòng tròn nằm trước mặt, cách mặt 0.3.
 */
export function arrowStart(m: Move): Vec3 {
  const g = moveGeometry(m);
  const k = g.axisVec;
  const total = arrowAngle(m);
  const layer = g.layers.length === 1 ? 1 : 0; // vị trí tầng theo trục có dấu
  let mid: Vec3;
  if (g.axis === 0) mid = [layer * k[0], 1.73, 1.73];
  else if (g.axis === 1) mid = [1.73, layer * k[1], 1.73];
  else {
    const z = g.layers.length === 1 ? 1.8 * k[2] : 1.8;
    mid = [0.92 * Math.sign(z), 0.92, z]; // ở mặt sau camera nhìn từ phía sau nên lật trái phải
  }
  return rotateAxisAngle(mid, k, -total / 2);
}

function arrowAngle(m: Move): number {
  const g = moveGeometry(m);
  return g.angle * (Math.abs(g.quarter) === 2 ? 0.9 : 0.8);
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
  const total = arrowAngle(m);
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
