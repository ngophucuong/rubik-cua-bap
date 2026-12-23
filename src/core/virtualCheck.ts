/**
 * Nút KIỂM TRA cho Rubik ảo 7 tầng (anh Cường 24/12): bé bấm giữa chừng, cô xem tầng này đã về nhà mấy viên,
 * tầng trước có đang bị xê dịch không.
 */
import type { Color, CubeState } from './cube';
import { STAGE_GOAL, cornerAtHome, crossEdges, middleEdges, pieceHome, whiteCorners, yellowCorners, yellowEdges, yellowFaceFacelets, type StageId } from './solver';

export interface StageCheck { home: Color[][]; total: number; prevOk: boolean; finished: boolean }

/** Các viên của tầng và viên nào đã xong. */
export function checkStage(stage: StageId, s: CubeState): StageCheck {
  const prevOk = stage === 1 ? true : STAGE_GOAL[(stage - 1) as StageId](s);
  const finished = STAGE_GOAL[stage](s);
  let all: Color[][] = [], home: Color[][] = [];
  if (stage === 1) { all = crossEdges(s); home = all.filter((e) => pieceHome(s, e)); }
  else if (stage === 2) { all = whiteCorners(s); home = all.filter((c) => pieceHome(s, c)); }
  else if (stage === 3) { all = middleEdges(s); home = all.filter((e) => pieceHome(s, e)); }
  else if (stage === 4) {
    const f = yellowFaceFacelets(s);
    const Y = s[f[4]];
    all = yellowEdges(s);
    home = [1, 3, 5, 7].filter((k) => s[f[k]] === Y).map(() => [Y]);
  }
  else if (stage === 5) { all = yellowEdges(s); home = all.filter((e) => pieceHome(s, e)); }
  else if (stage === 6) { all = yellowCorners(s); home = all.filter((c) => cornerAtHome(s, c)); }
  else { all = yellowCorners(s); home = all.filter((c) => pieceHome(s, c)); }
  return { home, total: all.length, prevOk, finished };
}
