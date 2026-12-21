/**
 * Gợi ý cho Rubik ảo: bé tự xoay, cô gợi ý lượt tiếp theo.
 * Cô giữ một đường đã tính; bé đi đúng đường thì gợi ý lượt kế. Bé đi chỗ khác thì cô tính lại;
 * nếu không tính được từ chỗ đó (ví dụ đang giữa một bộ ra-vào) thì gợi ý quay lại lượt vừa xoay.
 */
import { applyAlg, invertMove, stateKey, type Color, type CubeState, type Move } from './cube';
import { pieceHome } from './solver';

export type PathFor = (s: CubeState, piece: Color[]) => Move[];

export function makeHinter(start: CubeState, target: Color[], group: Color[][], pathFor: PathFor) {
  const done = group.filter((p) => p.join() !== target.join() && pieceHome(start, p));
  const out = (s: CubeState) => done.filter((p) => !pieceHome(s, p));
  const won = (s: CubeState) => pieceHome(s, target) && out(s).length === 0;
  let plan: { keys: string[]; moves: Move[] } = { keys: [], moves: [] };

  const safePath = (s: CubeState, p: Color[]): Move[] | undefined => {
    try {
      // bàn xoay chỉ có lượt 1/4: tách lượt 2 thành hai lượt cùng chiều
      const mv = pathFor(s, p).flatMap((m) => (m.turns === 2 ? [{ base: m.base, turns: 1 } as Move, { base: m.base, turns: 1 } as Move] : [m]));
      return mv.length ? mv : undefined;
    } catch {
      return undefined;
    }
  };

  function replan(s: CubeState): boolean {
    // một đường đầy đủ: đưa ⭐ về nhà rồi đưa các bạn bị đẩy ra về lại
    const moves: Move[] = [];
    let t = s;
    for (let k = 0; k < 8 && !won(t); k++) {
      const p = !pieceHome(t, target) ? target : out(t)[0];
      const mv = safePath(t, p);
      if (!mv) return false;
      moves.push(...mv);
      t = applyAlg(t, mv);
    }
    if (!won(t)) return false;
    const keys: string[] = [];
    let u = s;
    for (const m of moves) { keys.push(stateKey(u)); u = applyAlg(u, [m]); }
    plan = { keys, moves };
    return true;
  }

  replan(start);
  const startPlan = plan;
  return {
    won,
    out,
    /** số lượt của đường cô */
    best: startPlan.moves.length,
    hint(s: CubeState, history: Move[]): Move | undefined {
      if (won(s)) return undefined;
      const i = plan.keys.lastIndexOf(stateKey(s)); // đường có thể đi qua lại một chỗ: lấy lần cuối để không lặp
      if (i >= 0) return plan.moves[i];
      // quay lại: bỏ các cặp lượt tự triệt tiêu (xoay rồi xoay ngược) để không lặp vòng
      const stack: Move[] = [];
      for (const m of history) {
        const top = stack[stack.length - 1];
        if (top && top.base === m.base && (top.turns + m.turns) % 4 === 0) stack.pop();
        else stack.push(m);
      }
      const back = stack.length ? invertMove(stack[stack.length - 1]) : undefined;
      const undoCost = stack.length + startPlan.moves.length;
      if (replan(s) && (plan.moves.length <= undoCost || !back)) return plan.moves[0];
      // quay lại đường cũ ngắn hơn: gợi ý xoay ngược lượt vừa rồi, giữ đường từ đầu
      plan = startPlan;
      return back;
    },
  };
}
