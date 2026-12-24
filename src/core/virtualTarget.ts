/**
 * Rubik ảo tầng 1–3, chế độ "chọn nhà, tìm ngôi sao" (anh Cường 24/12): bé chọn một nhà còn trống của tầng,
 * tìm viên (ngôi sao) hợp nhà, rồi đưa viên đó về nhà theo mẹo của tầng, không phá các viên đã về nhà.
 */
import type { Color, CubeState, Move } from './cube';
import { applyAlg } from './cube';
import { crossEdges, middleEdges, pieceHome, whiteCorners, type StageId } from './solver';
import { cornerMeoPath, edgeMeoPath, middlePath } from './customLL';
import { solvePiece } from './custom';

export const TARGET_STAGES = [1, 2, 3] as const;

/** Các viên của tầng (4 viên). */
export function stagePieces(stage: StageId, s: CubeState): Color[][] {
  return stage === 1 ? crossEdges(s) : stage === 2 ? whiteCorners(s) : middleEdges(s);
}

/** Màu theo thứ tự các hàm mẹo cần: màu mặt đầu (trắng) trước ở tầng 1–2. */
function order(stage: StageId, cs: Color[], white: Color): Color[] {
  if (stage === 3) return cs;
  return [white, ...cs.filter((c) => c !== white)];
}

/** Đường đưa viên `cs` về nhà ở tầng `stage`, giữ các viên khác của tầng (và tầng trước) đã về nhà. */
export function targetPath(stage: StageId, s: CubeState, cs: Color[], white: Color): Move[] {
  const colors = order(stage, cs, white);
  const keep = stagePieces(stage, s).filter((p) => p.join() !== cs.join() && pieceHome(s, p));
  if (stage === 1) return edgeMeoPath(s, colors, keep) ?? solvePiece(s, colors, keep);
  if (stage === 2) return cornerMeoPath(s, colors);
  return middlePath(s, colors);
}

/** Viên còn chưa về nhà, viên nào gần nhà nhất (ít lượt nhất) để cô gợi ý. */
export function easiestHome(stage: StageId, s: CubeState, white: Color): Color[] | undefined {
  let best: { cs: Color[]; n: number } | undefined;
  for (const cs of stagePieces(stage, s)) {
    if (pieceHome(s, cs)) continue;
    const n = targetPath(stage, s, cs, white).length;
    if (!best || n < best.n) best = { cs, n };
  }
  return best?.cs;
}

export const endOf = (s: CubeState, ms: Move[]) => applyAlg(s, ms);
