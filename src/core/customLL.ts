/**
 * Bài tập tuỳ biến cho các phần sau mặt đầu tiên (anh Cường 22/12: "thiết kế tương tự để giải dần 6 mặt").
 * Cầm như tài liệu: mặt đã xong ở DƯỚI, mặt đối diện (thường là vàng) ở TRÊN.
 *  - Bài 3 tầng giữa: chạm ô sai ở tầng giữa, chạm viên cần đưa → đường theo thần chú sang trái/sang phải của tài liệu.
 *  - Bài 4–7 mặt trên: bé chạm hình mặt trên giống khối đang cầm (cánh nào vàng, màu cạnh, góc nào, vàng quay đâu)
 *    → app dựng khối khớp đúng những gì đã chạm và chỉ thần chú theo tài liệu (planStage).
 */
import { FACELETS, applyMove, findPiece, parseAlg, pieceAt, type Color, type CubeState, type Move, type Vec3 } from './cube';
import { ALGS, STAGE_GOAL, planStage, type StageId } from './solver';
import { atHome } from './custom';

const M = (a: string): Move => parseAlg(a)[0];
const yq = (j: number): Move[] => (j === 0 ? [] : j === 1 ? [M('y')] : j === 2 ? [M('y'), M('y')] : [M("y'")]);
const uq = (k: number): Move[] => (k === 0 ? [] : k === 1 ? [M('U')] : k === 2 ? [M('U'), M('U')] : [M("U'")]);
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const run = (s: CubeState, ms: Move[]) => ms.reduce((t, m) => applyMove(t, m), s);

// ---------------------------------------------------------------------------
// Bài 3: tầng giữa (theo tài liệu: chữ T ra trước, thần chú sang trái / sang phải)
// ---------------------------------------------------------------------------
const RIGHT = parseAlg(ALGS.middleRight);
const LEFT = parseAlg(ALGS.middleLeft);

/** Đường đưa cạnh tầng giữa `colors` về nhà; không phá mặt dưới và các cạnh tầng giữa khác đã ở nhà. */
export function middlePath(s0: CubeState, colors: Color[]): Move[] {
  const out: Move[] = [];
  let s = s0;
  const others = (t: CubeState) => middleOthers(t, colors);
  const keep0 = others(s).filter((cs) => atHome(s, cs));
  const bottomOk = bottomSolvedRel;
  for (let guard = 0; guard < 3 && !atHome(s, colors); guard++) {
    let best: Move[] | undefined;
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
      const pre = [...yq(j), ...uq(k)];
      const t = run(s, pre);
      const f = findPiece(t, colors)!;
      if (!same(f.piece.pos, [0, 1, 1])) continue;
      // chữ T: màu ở mặt trước trùng tâm trước
      const frontColor = colors.find((c) => FACELETS[f.faceletOf.get(c)!].face === 'F')!;
      if (frontColor !== t[22]) continue;
      const topColor = colors.find((c) => c !== frontColor)!;
      const alg = topColor === t[13] ? RIGHT : topColor === t[40] ? LEFT : undefined;
      if (!alg) continue;
      const u = run(t, alg);
      if (!atHome(u, colors) || !bottomOk(u) || !keep0.every((cs) => atHome(u, cs))) continue;
      const acts = [...pre, ...alg];
      if (!best || acts.length < best.length) best = acts;
    }
    if (best) { out.push(...best); s = run(s, best); break; }
    // viên kẹt ở tầng giữa (sai chỗ hoặc bị lật): quay khối cho chỗ đó ra trước-phải, làm thần chú sang phải để lấy ra
    const p = findPiece(s, colors)!.piece.pos;
    if (p[1] !== 0) break;
    let j = 0;
    for (; j < 4; j++) if (same(findPiece(run(s, yq(j)), colors)!.piece.pos, [1, 0, 1])) break;
    const pop = [...yq(j), ...RIGHT];
    out.push(...pop);
    s = run(s, pop);
  }
  return tidyY(out);
}

function middleOthers(s: CubeState, colors: Color[]): Color[][] {
  const up = s[4], down = s[31];
  const ring = [s[22], s[13], s[49], s[40]] as Color[];
  return ring.map((c, k) => [c, ring[(k + 1) % 4]]).filter((cs) => !cs.includes(up) && !cs.includes(down) && cs.join() !== colors.join() && cs.slice().reverse().join() !== colors.join());
}
/** Mặt dưới + tầng dưới (8 viên) còn đúng: mọi ô tầng dưới cùng màu tâm của mặt đó. */
function bottomSolvedRel(t: CubeState): boolean {
  return FACELETS.filter((f) => f.pos[1] === -1).every((f) => t[f.index] === t[faceCenter(f.face)]);
}
const faceCenter = (face: string) => ['U', 'R', 'F', 'D', 'L', 'B'].indexOf(face) * 9 + 4;

/** y y y → y', y y' → bỏ. */
function tidyY(ms: Move[]): Move[] {
  const out: Move[] = [];
  for (const m of ms) {
    const last = out[out.length - 1];
    if (last && m.base === 'y' && last.base === 'y' && last.turns === -m.turns) { out.pop(); continue; }
    out.push(m);
    const n = out.length;
    if (n >= 3 && out.slice(n - 3).every((x) => x.base === 'y' && x.turns === 1)) out.splice(n - 3, 3, M("y'"));
  }
  return out;
}

// ---------------------------------------------------------------------------
// Bài 4–7: dựng khối từ những gì bé chạm trên mặt trên
// ---------------------------------------------------------------------------
/** Ô mặt trên của 4 chỗ cạnh (trước, phải, sau, trái) và 4 chỗ góc (trước-phải, phải-sau, sau-trái, trái-trước). */
export const EDGE_SLOTS = [7, 5, 1, 3];
export const CORNER_SLOTS = [8, 2, 0, 6];

export interface LLModel {
  /** cạnh ở chỗ j là cạnh của tâm bên thứ edgePiece[j] (0..3 theo vòng trước, phải, sau, trái) */
  edgePiece: number[];
  /** cạnh ở chỗ j có màu mặt trên quay lên không */
  edgeUp: boolean[];
  /** góc ở chỗ j là góc thứ cornerPiece[j] (góc k nằm giữa tâm bên k và k+1) */
  cornerPiece: number[];
  /** màu mặt trên của góc ở chỗ j: 0 = quay lên, 1/2 = quay ra hai mặt bên (theo chiều kim đồng hồ) */
  cornerTwist: number[];
}
export const solvedModel = (): LLModel => ({ edgePiece: [0, 1, 2, 3], edgeUp: [true, true, true, true], cornerPiece: [0, 1, 2, 3], cornerTwist: [0, 0, 0, 0] });

const parity = (p: number[]) => { let n = 0; for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) if (p[i] > p[j]) n++; return n % 2; };

/** Khối có giải được không; nếu không, nói vì sao (để bé kiểm tra lại). */
export function modelProblem(m: LLModel): string | undefined {
  if (new Set(m.edgePiece).size !== 4) return 'Mỗi màu cạnh chỉ có ở một chỗ. Con kiểm tra lại màu các cạnh nhé.';
  if (new Set(m.cornerPiece).size !== 4) return 'Mỗi góc chỉ có ở một chỗ. Con kiểm tra lại các góc nhé.';
  if (m.edgeUp.filter((x) => !x).length % 2) return 'Số cánh chưa quay lên luôn là 0, 2 hoặc 4. Con nhìn lại mặt trên nhé.';
  if (m.cornerTwist.reduce((a, b) => a + b, 0) % 3) return 'Hướng màu của các góc chưa khớp. Con nhìn lại từng góc nhé.';
  if (parity(m.edgePiece) !== parity(m.cornerPiece)) return 'Cách xếp này không có trên khối thật. Con nhìn lại các góc nhé.';
  return undefined;
}

const posOfU = (i: number): Vec3 => FACELETS[i].pos;

/** Dựng khối: mặt dưới, tầng giữa đã xong; tầng trên theo model. base = khối chuẩn đã cầm đúng hướng. */
export function synthLL(base: CubeState, m: LLModel): CubeState {
  const out = [...base];
  const top = base[4];
  const ring = [base[22], base[13], base[49], base[40]] as Color[];
  // cạnh
  EDGE_SLOTS.forEach((ui, j) => {
    const p = pieceAt(posOfU(ui));
    const side = p.facelets.find((f) => f !== ui)!;
    const c = ring[m.edgePiece[j]];
    out[ui] = m.edgeUp[j] ? top : c;
    out[side] = m.edgeUp[j] ? c : top;
  });
  // góc: màu theo chiều kim đồng hồ bắt đầu từ màu mặt trên, chép sang chỗ mới rồi xoay theo twist
  CORNER_SLOTS.forEach((ui, j) => {
    const homeSlot = CORNER_SLOTS[m.cornerPiece[j]];
    const hp = pieceAt(posOfU(homeSlot));
    const cols = hp.facelets.map((f) => base[f]); // bắt đầu ở ô mặt trên (màu top)
    const dp = pieceAt(posOfU(ui));
    const t = m.cornerTwist[j];
    dp.facelets.forEach((f, i) => { out[f] = cols[(i - t + 3) % 3]; });
  });
  return out;
}

/** Đường theo tài liệu cho bài 4–7 (chặng 4–7), gồm các lượt và lời cô của từng bước. */
export function llPlan(task: number, s: CubeState): { moves: Move[]; says: string[] } {
  const stages: StageId[] = task === 7 ? [7] : [task as StageId];
  const moves: Move[] = [];
  const says: string[] = [];
  let t = s;
  for (const st of stages) {
    if (STAGE_GOAL[st](t)) continue;
    const p = planStage(st, t, 'basic');
    for (const step of p.steps) for (const m of step.moves) { moves.push(m); says.push(step.say); }
    t = p.end;
  }
  return { moves, says };
}
export const llGoal = (task: number) => STAGE_GOAL[task as StageId];


/**
 * Bài 6 (anh Cường 22/12: "không chọn được màu vàng ở góc"): bé tô đúng 3 ô của mỗi góc như mắt thấy.
 * paint[j] = màu 3 ô của góc ở chỗ j, theo thứ tự ô của viên (bắt đầu ô mặt trên, theo chiều kim đồng hồ).
 * Trả về góc nào, vàng quay đâu; góc nào không có trên khối thật thì báo chỗ đó.
 */
export function cornersFromPaint(base: CubeState, paint: Color[][]): { cornerPiece: number[]; cornerTwist: number[] } | { bad: number } {
  const home = CORNER_SLOTS.map((ui) => pieceAt(posOfU(ui)).facelets.map((f) => base[f]));
  const cornerPiece: number[] = [], cornerTwist: number[] = [];
  for (let j = 0; j < 4; j++) {
    let found = false;
    for (let t = 0; t < 3 && !found; t++) {
      const r = [0, 1, 2].map((i) => paint[j][(i + t) % 3]);
      const k = home.findIndex((hc) => hc.join() === r.join());
      if (k >= 0) { cornerPiece.push(k); cornerTwist.push(t); found = true; }
    }
    if (!found) return { bad: j };
  }
  return { cornerPiece, cornerTwist };
}
/** Màu 3 ô của mỗi góc trên khối dựng sẵn (để làm hình ban đầu cho bé tô). */
export const cornerPaint = (s: CubeState): Color[][] => CORNER_SLOTS.map((ui) => pieceAt(posOfU(ui)).facelets.map((f) => s[f]));
export const cornerFacelets = (): number[][] => CORNER_SLOTS.map((ui) => pieceAt(posOfU(ui)).facelets);
