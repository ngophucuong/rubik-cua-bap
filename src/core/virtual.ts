/**
 * Gợi ý cho Rubik ảo: bé tự xoay, cô gợi ý lượt tiếp theo.
 * Cô giữ một đường đã tính; bé đi đúng đường thì gợi ý lượt kế. Bé đi chỗ khác thì cô tính lại;
 * nếu không tính được từ chỗ đó (ví dụ đang giữa một bộ ra-vào) thì gợi ý quay lại lượt vừa xoay.
 */
import { applyAlg, findPiece, invertMove, stateKey, type Color, type CubeState, type Move } from './cube';
import { homePos, pieceHome } from './solver';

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

// ---------------------------------------------------------------------------
// Cô xem lại các lượt con đã xoay
// ---------------------------------------------------------------------------
export interface MoveEvent {
  /** bạn ⭐ về đúng nhà ở lượt này */
  starHome?: boolean;
  /** bạn ⭐ đang ở nhà thì bị xoay ra */
  starLeft?: boolean;
  /** các bạn đã về nhà bị đẩy ra ở lượt này */
  kicked: Color[][];
  /** các bạn bị đẩy ra trước đó được đưa về lại ở lượt này */
  back: Color[][];
}

export interface Review {
  won: boolean;
  starHome: boolean;
  /** ⭐ đúng ô nhà nhưng màu chưa khớp tâm */
  flipped: boolean;
  /** bạn đang bị đẩy ra và lượt (tính từ 1) đã đẩy bạn ấy ra lần cuối */
  kicked: { piece: Color[]; at: number }[];
  events: MoveEvent[];
  /** số lượt còn thiếu theo đường của cô (0 nếu xong) */
  remaining: number;
}

export function reviewMoves(start: CubeState, moves: Move[], target: Color[], group: Color[][], pathFor: PathFor): Review {
  const done = group.filter((p) => p.join() !== target.join() && pieceHome(start, p));
  const events: MoveEvent[] = [];
  const lastKick = new Map<string, number>();
  let s = start;
  moves.forEach((m, i) => {
    const t = applyAlg(s, [m]);
    const ev: MoveEvent = { kicked: [], back: [] };
    if (!pieceHome(s, target) && pieceHome(t, target)) ev.starHome = true;
    if (pieceHome(s, target) && !pieceHome(t, target)) ev.starLeft = true;
    for (const p of done) {
      if (pieceHome(s, p) && !pieceHome(t, p)) { ev.kicked.push(p); lastKick.set(p.join(), i + 1); }
      if (!pieceHome(s, p) && pieceHome(t, p)) ev.back.push(p);
    }
    events.push(ev);
    s = t;
  });
  const starHome = pieceHome(s, target);
  const at = findPiece(s, target)!.piece.pos;
  const flipped = !starHome && at.join() === homePos(s, target).join();
  const kicked = done.filter((p) => !pieceHome(s, p)).map((p) => ({ piece: p, at: lastKick.get(p.join()) ?? 0 }));
  const won = starHome && kicked.length === 0;
  // còn bao nhiêu lượt: đi theo gợi ý của cô từ chỗ hiện tại
  let remaining = 0;
  if (!won) {
    const hz = makeHinter(start, target, group, pathFor);
    let u = s;
    const hist = [...moves];
    while (!hz.won(u) && remaining < 40) {
      const m = hz.hint(u, hist);
      if (!m) break;
      u = applyAlg(u, [m]);
      hist.push(m);
      remaining++;
    }
  }
  return { won, starHome, flipped, kicked, events, remaining };
}
