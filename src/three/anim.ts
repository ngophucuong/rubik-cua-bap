import { Quaternion, Vector3 } from 'three';
import { moveGeometry, type Move } from '../core/cube';

/** Phép quay của tầng tại tiến độ t ∈ [0,1] — dùng chung cho animation và kiểm thử. */
export function animationQuaternion(m: Move, t: number): Quaternion {
  const g = moveGeometry(m);
  return new Quaternion().setFromAxisAngle(new Vector3(...g.axisVec), g.angle * t);
}

/** Làm mượt chuyển động (chậm đầu, chậm cuối). */
export const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
