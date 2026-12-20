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
 * Điểm bắt đầu của mũi tên. Mũi tên phải nằm RÕ trên tầng sẽ xoay:
 *  - U, R, F (mặt thấy được từ góc nhìn chuẩn) và B (camera quay ra sau): vòng tròn nằm ngay trên mặt đó.
 *  - L, D (mặt khuất): mũi tên chạy trên mặt trước, đúng cột trái / hàng dưới.
 *  - Lật/quay cả khối: vòng lớn bao ngoài cả khối, to và dày hơn để khác hẳn xoay một mặt.
 * Giữa cung đặt ở chỗ dễ thấy nhất; cung đối xứng quanh điểm giữa. Khi khối đang xoay thì mũi tên
 * được ẩn (CubeView), nên các viên đang xoay không đè lên nó.
 */
export function arrowStart(m: Move): Vec3 {
  const g = moveGeometry(m);
  const k = g.axisVec;
  const total = arrowAngle(m);
  let mid: Vec3;
  if (g.layers.length !== 1) {
    // cả khối: vòng lớn bán kính 2.7, nằm trước mặt trước (z) hoặc qua góc trước–trên/phải
    if (g.axis === 2) mid = [1.9, 1.9, 1.9];
    else if (g.axis === 0) mid = [1.9, 1.9, 1.9];
    else mid = [1.9, 1.9, 1.9];
    // giữ đúng khoảng cách tới trục: chiếu bỏ thành phần dọc trục rồi phóng tới bán kính 2.7, đặt trước mặt
    const along = mid[g.axis];
    const perp = mid.map((x, i) => (i === g.axis ? 0 : x));
    const L = Math.hypot(...perp);
    mid = perp.map((x, i) => (i === g.axis ? (g.axis === 2 ? 1.9 : along * 0) : (x / L) * 2.7)) as unknown as Vec3;
  } else {
    const c = (v: number[]) => v as unknown as Vec3;
    switch (m.base) {
      case 'U': mid = c([0.85, 1.8, 0.85]); break;
      case 'R': mid = c([1.8, 0.85, 0.85]); break;
      case 'F': mid = c([0.85, 0.85, 1.8]); break;
      case 'B': mid = c([-0.85, 0.85, -1.8]); break; // camera quay ra sau khi xoay mặt sau
      case 'L': mid = c([-1, 0, 2.0]); break; // trên mặt trước, đúng cột trái
      case 'D': mid = c([0, -1, 2.0]); break; // trên mặt trước, đúng hàng dưới
      default: mid = c([k[0] * 1.8, k[1] * 1.8, k[2] * 1.8]);
    }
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
