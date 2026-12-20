/**
 * Quy ước hướng cầm khi chụp từng mặt. Dùng chung cho màn chụp và cho kiểm thử đầu cuối
 * (tests/pipeline.test.ts) để chắc rằng ảnh chụp, trạng thái logic và hình 3D cùng một hệ trục.
 */
import type { FaceName } from './cube';

/** Thứ tự chụp: mặt trắng (U) trước để cân bằng trắng. */
export const ORDER: FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'];
/** Xoay cả khối để đưa mặt cần chụp ra phía trước (hình hướng dẫn). */
export const SHOW: Record<FaceName, string> = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };
/** Khi chụp mặt f, mặt nào nằm phía trên. */
export const UP_OF: Record<FaceName, FaceName> = { U: 'B', D: 'F', F: 'U', R: 'U', B: 'U', L: 'U' };
