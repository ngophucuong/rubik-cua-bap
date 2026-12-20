/**
 * PRD 5.2: "Hướng mũi tên phải hoàn toàn trùng khớp với chiều chuyển động trong animation."
 * Kiểm cho đủ 12 phép xoay cơ bản (6 mặt × 2 chiều), dùng chính thư viện toán của Three.js
 * mà animation dùng (Quaternion.setFromAxisAngle).
 */
import { describe, expect, it } from 'vitest';
import { Quaternion, Vector3 } from 'three';
import { FACELETS, inLayer, moveGeometry, movePerm, type FaceName, type Move } from '../src/core/cube';
import { arrowPath } from '../src/core/arrow';
import { animationQuaternion } from '../src/three/anim';

const MOVES: Move[] = (['U', 'R', 'F', 'D', 'L', 'B'] as FaceName[]).flatMap((b) => [
  { base: b, turns: 1 as const },
  { base: b, turns: -1 as const },
]);
const name = (m: Move) => m.base + (m.turns === -1 ? "'" : '');

describe('Animation 3D khớp với trạng thái logic', () => {
  it.each(MOVES.map((m) => [name(m), m] as const))('%s: quay hết góc animation đưa mỗi ô tới đúng ô logic', (_n, m) => {
    const perm = movePerm(m);
    const g = moveGeometry(m);
    const q = animationQuaternion(m, 1);
    for (const f of FACELETS) {
      if (!inLayer(f.pos, g)) continue;
      // tâm ô màu trong không gian 3D
      const c = new Vector3(...f.pos).add(new Vector3(...f.normal).multiplyScalar(0.5)).applyQuaternion(q);
      const d = FACELETS[perm[f.index]];
      const want = new Vector3(...d.pos).add(new Vector3(...d.normal).multiplyScalar(0.5));
      expect(c.distanceTo(want)).toBeLessThan(1e-9);
    }
  });
});

describe('Mũi tên trùng chiều animation', () => {
  it.each(MOVES.map((m) => [name(m), m] as const))('%s: đầu mũi tên chỉ đúng hướng điểm đó di chuyển khi animation chạy', (_n, m) => {
    const a = arrowPath(m);
    // vận tốc thật của điểm đầu mũi tên trong animation (sai phân nhỏ theo thời gian)
    const q0 = animationQuaternion(m, 0.5);
    const q1 = animationQuaternion(m, 0.5001);
    const inv = q0.clone().invert();
    const p = new Vector3(...a.tip).applyQuaternion(inv); // điểm ở thời điểm t=0.5 là tip
    const v = p.clone().applyQuaternion(q1).sub(p.clone().applyQuaternion(q0)).normalize();
    const dir = new Vector3(...a.tipDir);
    expect(v.dot(dir)).toBeGreaterThan(0.999);
    // và đường mũi tên đi theo chiều đó: điểm sau nằm "phía trước" điểm trước
    const pts = a.points.map((x) => new Vector3(...x));
    for (let i = 1; i < pts.length; i++) {
      const mid = pts[i - 1].clone().lerp(pts[i], 0.5);
      const step = pts[i].clone().sub(pts[i - 1]).normalize();
      const axis = new Vector3(...moveGeometry(m).axisVec);
      const vel = axis.clone().cross(mid).multiplyScalar(Math.sign(moveGeometry(m).angle)).normalize();
      expect(step.dot(vel)).toBeGreaterThan(0.99);
    }
  });

  it('mũi tên nằm trên đúng tầng xoay: U trên mặt trên, R trên mặt phải, L ở cột trái, D ở hàng dưới', () => {
    for (const p of arrowPath({ base: 'U', turns: 1 }).points) expect(p[1]).toBeCloseTo(1.8);
    for (const p of arrowPath({ base: 'U', turns: -1 }).points) expect(p[1]).toBeCloseTo(1.8);
    for (const p of arrowPath({ base: 'R', turns: 1 }).points) expect(p[0]).toBeCloseTo(1.8);
    for (const p of arrowPath({ base: 'R', turns: -1 }).points) expect(p[0]).toBeCloseTo(1.8);
    for (const p of arrowPath({ base: 'L', turns: 1 }).points) expect(p[0]).toBeCloseTo(-1);
    for (const p of arrowPath({ base: 'D', turns: -1 }).points) expect(p[1]).toBeCloseTo(-1);
    // U: tầng trên quay sang trái nhìn từ trước → đầu mũi tên lệch trái so với đuôi
    const u = arrowPath({ base: 'U', turns: 1 });
    expect(u.tip[0]).toBeLessThan(u.points[0][0]);
    // R: cột phải đẩy lên → trên mặt phải, đầu mũi tên cao hơn đuôi
    const r = arrowPath({ base: 'R', turns: 1 });
    expect(r.tip[1]).toBeGreaterThan(r.points[0][1]);
  });

  it('mũi tên luôn nằm ngoài khối (khối từ -1.5 đến 1.5) để không bị viên nào che', () => {
    for (const m of MOVES) for (const p of arrowPath(m).points) expect(Math.max(...p.map(Math.abs))).toBeGreaterThan(1.6);
  });

  it('animation dùng cùng trục với logic', () => {
    for (const m of MOVES) {
      const q = animationQuaternion(m, 1);
      const g = moveGeometry(m);
      const expected = new Quaternion().setFromAxisAngle(new Vector3(...g.axisVec), g.angle);
      expect(Math.abs(q.dot(expected))).toBeGreaterThan(0.999999);
    }
  });
});
