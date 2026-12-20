/**
 * Bài tập nền tảng "Đưa ngôi sao lên tầng": một lượt xoay đưa viên đi đâu.
 * Tầng 1 = trên cùng (y = 1), tầng 2 = giữa (y = 0), tầng 3 = dưới cùng (y = -1), mặt trắng ở trên.
 * Viên góc chỉ ở tầng 1 hoặc 3; viên cạnh ở cả 3 tầng.
 */
import { CORNERS, EDGES, moveGeometry, inLayer, rotateAboutMoveAxis, type Move, type MoveBase, type Vec3 } from './cube';

export type Layer = 1 | 2 | 3;
export const layerOf = (p: Vec3): Layer => (p[1] === 1 ? 1 : p[1] === 0 ? 2 : 3);

/** 12 lượt bé được bấm (6 mặt × 2 chiều). */
export const PAD_MOVES: Move[] = (['R', 'L', 'U', 'D', 'F', 'B'] as MoveBase[]).flatMap((b) => [{ base: b, turns: 1 }, { base: b, turns: -1 }] as Move[]);

export function movePos(p: Vec3, m: Move): Vec3 {
  const g = moveGeometry(m);
  return inLayer(p, g) ? rotateAboutMoveAxis(p, g) : p;
}

/** Đường ngắn nhất (theo PAD_MOVES) đưa viên ở vị trí p tới tầng đích. Có thể có nhiều, trả về tất cả đường ngắn nhất. */
export function shortestToLayer(p: Vec3, target: Layer, maxDepth = 3): Move[][] {
  return shortestTo(p, (q) => layerOf(q) === target, maxDepth);
}

/** Đường ngắn nhất tới chỗ thoả điều kiện (tầng, hoặc đúng một ô nhà). */
export function shortestTo(p: Vec3, goal: (q: Vec3) => boolean, maxDepth = 3): Move[][] {
  if (goal(p)) return [[]];
  let frontier: { p: Vec3; path: Move[] }[] = [{ p, path: [] }];
  for (let d = 1; d <= maxDepth; d++) {
    const next: { p: Vec3; path: Move[] }[] = [];
    const hits: Move[][] = [];
    for (const f of frontier)
      for (const m of PAD_MOVES) {
        const q = movePos(f.p, m);
        if (q.join() === f.p.join()) continue;
        const path = [...f.path, m];
        if (goal(q)) hits.push(path);
        else next.push({ p: q, path });
      }
    if (hits.length) return hits;
    frontier = next;
  }
  return [];
}

export interface LayerTask {
  kind: 'edge' | 'corner';
  start: Vec3;
  target: Layer;
  /** có thì phải về đúng ô nhà này (bài 2 lượt), không chỉ lên tầng */
  home?: Vec3;
  /** số lượt ít nhất */
  best: number;
}

export function taskGoal(t: LayerTask) {
  return (q: Vec3) => (t.home ? q.join() === t.home.join() : layerOf(q) === t.target);
}

/** Tạo đề: viên cạnh/góc ở chỗ ngẫu nhiên, đưa tới tầng khác, cần đúng `moves` lượt ít nhất. */
export function makeLayerTask(kind: 'edge' | 'corner', moves: 1 | 2, rng: () => number = Math.random): LayerTask {
  // chỉ dùng chỗ nhìn thấy được từ góc nhìn chuẩn (có mặt trên, trước hoặc phải)
  const pool = (kind === 'edge' ? EDGES : CORNERS).map((p) => p.pos).filter((p) => p[0] === 1 || p[1] === 1 || p[2] === 1);
  for (let guard = 0; guard < 500; guard++) {
    const start = pool[Math.floor(rng() * pool.length)];
    const targets: Layer[] = (kind === 'edge' ? [1, 2, 3] : [1, 3]).filter((t) => t !== layerOf(start)) as Layer[];
    // ưu tiên "lên tầng 1" như các chặng đầu
    const target = rng() < 0.6 && targets.includes(1) ? 1 : targets[Math.floor(rng() * targets.length)];
    if (moves === 1) {
      const best = shortestToLayer(start, target)[0]?.length ?? 9;
      if (best === 1) return { kind, start, target, best };
      continue;
    } else {
      // 2 lượt: về đúng một ô nhà ở tầng đích
      const homes = pool.filter((q) => layerOf(q) === target);
      const home = homes[Math.floor(rng() * homes.length)];
      const best = shortestTo(start, (q) => q.join() === home.join())[0]?.length ?? 9;
      if (best === 2) return { kind, start, target, home, best };
    }
  }
  // dự phòng: luôn có đề 1 lượt
  const start = (kind === 'edge' ? [0, -1, 1] : [1, -1, 1]) as unknown as Vec3;
  return { kind, start, target: 1, best: shortestToLayer(start, 1)[0].length };
}
