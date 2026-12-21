/**
 * Các mẹo nền tảng (bài ngắn trên Rubik ảo), xếp từ dễ đến khó.
 * File này chỉ tạo trạng thái khối và các lượt mẫu (có kiểm thử); phần hình + giọng ở src/ui/tips.ts.
 */
import { applyAlg, findPiece, parseAlg, solvedState, type Color, type CubeState, type Move } from './cube';
import { basicCrossEdge, crossEdgePaths, crossEdges, homePos, pieceHome, planStage } from './solver';

export const WG: Color[] = ['W', 'G'];
export const WGR: Color[] = ['W', 'G', 'R'];
const ALL = parseAlg("U U' D D' R R' L L' F F' B B'");

export function rng(seed: number) {
  let x = seed >>> 0 || 1;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}
const scramble = (r: () => number, n = 14) => applyAlg(solvedState(), Array.from({ length: n }, () => ALL[Math.floor(r() * ALL.length)]));

/** Mẹo "đúng chỗ nhưng bị lật": khối có chữ thập trắng, riêng bạn trắng–xanh lá nằm đúng chỗ nhưng lật màu. */
export function flippedCase(): { state: CubeState; fix: Move[] } {
  // tìm ngược: một chuỗi ngắn đưa bạn bị lật về đúng, giữ 3 bạn kia
  const cand = parseAlg("F F' U U' R R' L L' D D'");
  const solved = solvedState();
  const seqs: Move[][] = [[]];
  for (let d = 1; d <= 4; d++) {
    const next: Move[][] = [];
    for (const q of seqs.filter((x) => x.length === d - 1)) for (const m of cand) {
      const p = [...q, m];
      next.push(p);
      const fix = p.slice().reverse().map((x) => ({ base: x.base, turns: (-x.turns) as 1 | -1 }));
      const st = applyAlg(solved, p);
      const at = findPiece(st, WG)!;
      if (at.piece.pos.join() === homePos(st, WG).join() && !pieceHome(st, WG) && crossEdges(st).filter((e) => e.join() !== WG.join()).every((e) => pieceHome(st, e)))
        return { state: st, fix };
    }
    seqs.push(...next);
  }
  throw new Error('không tạo được ca bị lật');
}

/** Mẹo "tầng chờ": bạn trắng–? đang ở chỗ khác, đường cơ bản: xuống tầng dưới → đi vòng tới dưới nhà → lên nhà. */
export function waitingLayerCase(seed = 1): { state: CubeState; target: Color[]; moves: Move[] } {
  const r = rng(seed);
  for (let k = 0; k < 400; k++) {
    let s = scramble(r);
    // làm sẵn 2 bạn chữ thập, chừa các bạn còn lại
    const plan = planStage(1, s, 'basic').steps.filter((x) => x.kind === 'piece');
    for (const st of plan.slice(0, 2)) s = applyAlg(s, st.moves);
    if (s.slice(0, 9)[4] !== 'W') continue;
    const left = crossEdges(s).filter((e) => !pieceHome(s, e));
    for (const e of left) {
      const p = findPiece(s, e)!.piece.pos;
      if (p[1] === 1) continue; // muốn bạn đang ở tầng giữa hoặc tầng dưới
      const moves = basicCrossEdge(s, e);
      if (moves.length >= 3 && moves.length <= 6) return { state: s, target: e, moves };
    }
  }
  throw new Error('không tạo được ca tầng chờ');
}

/** Mẹo "rời tạm rồi về": đường hay nhất phải cho một bạn đã về nhà rời tạm rồi đưa về. */
export function leaveBackCase(seed = 1): { state: CubeState; target: Color[]; moves: Move[] } {
  const r = rng(seed);
  for (let k = 0; k < 400; k++) {
    let s = scramble(r);
    const plan = planStage(1, s, 'basic').steps.filter((x) => x.kind === 'piece');
    for (const st of plan.slice(0, 2)) s = applyAlg(s, st.moves);
    if (s[4] !== 'W') continue;
    for (const e of crossEdges(s).filter((x) => !pieceHome(s, x))) {
      const best = crossEdgePaths(s, e, 6);
      const b = best[0];
      // mọi đường ngắn nhất đều phải làm phiền bạn khác → bé thật sự cần mẹo này
      const shortest = Math.min(...best.map((x) => x.moves.length));
      if (b && b.disturbed > 0 && b.moves.length <= 4 && best.filter((x) => x.moves.length === shortest).every((x) => x.disturbed > 0))
        return { state: s, target: e, moves: b.moves };
    }
  }
  throw new Error('không tạo được ca rời tạm');
}
