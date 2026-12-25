/**
 * Bộ giải Beginner Layer-by-Layer (LBL) 7 chặng — PRD mục 6 và 11.
 *
 * Nguyên tắc:
 *  - Mọi chuỗi xoay đều được MÔ PHỎNG lại trên trạng thái và kiểm tra mục tiêu
 *    trước khi trả về (assertGoal). Không có chuỗi "đoán".
 *  - Không bao giờ phá phần đã hoàn thành ở cuối mỗi bước (giữ nguyên các viên đã đúng).
 *  - Cấp Cơ bản theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé" (anh Cường, 21/12/2026):
 *    bông hoa cúc (vàng trên) → chữ thập trắng ở đáy; từ chặng 2 trắng DƯỚI, vàng TRÊN.
 *    Chỉ dùng Phải, Trái, Trên, Dưới, Mặt trước; quay cả khối (y) để đưa chỗ cần làm
 *    ra trên-phải-trước rồi đọc thần chú (ALGS).
 *  - Cấp Nâng cao chặng 1: đường ngắn nhất, trắng TRÊN (rồi lật z2 trước chặng 2).
 */
import {
  CORNERS,
  EDGES,
  FACELETS,
  FACES,
  algToString,
  applyAlg,
  applyMove,
  centerColor,
  centerIndex,
  faceOfCenter,
  findPiece,
  moveGeometry,
  movePerm,
  parseAlg,
  pieceAt,
  pieceSolved,
  rotateAboutMoveAxis,
  stateKey,
  FACE_FRAMES,
  type Color,
  type CubeState,
  type FaceName,
  type Move,
  type MoveBase,
  type Vec3,
} from './cube';

export type StageId = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export const STAGES: { id: StageId; name: string; short: string }[] = [
  { id: 1, name: 'Chữ thập trắng', short: 'Chữ thập trắng' },
  { id: 2, name: 'Hoàn thành mặt trắng', short: 'Mặt trắng' },
  { id: 3, name: 'Tầng giữa', short: 'Tầng giữa' },
  { id: 4, name: 'Chữ thập vàng', short: 'Chữ thập vàng' },
  { id: 5, name: 'Ghép màu các cánh vàng', short: 'Cánh vàng' },
  { id: 6, name: 'Góc vàng về đúng nhà', short: 'Góc về nhà' },
  { id: 7, name: 'Quay màu vàng của góc lên trên', short: 'Hoàn thành' },
];

// ---------------------------------------------------------------------------
// Tiện ích
// ---------------------------------------------------------------------------

const normalOf = (f: FaceName): Vec3 => FACE_FRAMES[f].n;

function opposite(c: Color, s: CubeState): Color {
  const f = faceOfCenter(s, c)!;
  const n = normalOf(f);
  const of = FACES.find((g) => {
    const m = normalOf(g);
    return m[0] === -n[0] && m[1] === -n[1] && m[2] === -n[2];
  })!;
  return centerColor(s, of);
}

/** Vị trí "nhà" của viên có các màu này = tổng pháp tuyến các mặt có tâm màu đó. */
export function homePos(s: CubeState, colors: Color[]): Vec3 {
  const p = [0, 0, 0];
  for (const c of colors) {
    const n = normalOf(faceOfCenter(s, c)!);
    p[0] += n[0];
    p[1] += n[1];
    p[2] += n[2];
  }
  return p as unknown as Vec3;
}

/** Viên có các màu này đã ở nhà và đúng hướng. */
export function pieceHome(s: CubeState, colors: Color[]): boolean {
  return pieceSolved(s, pieceAt(homePos(s, colors)));
}

/** Ô của nhà (để vẽ ngôi nhà), mỗi màu một ô. */
export function homeFacelets(s: CubeState, colors: Color[]): Map<Color, number> {
  const p = pieceAt(homePos(s, colors));
  const m = new Map<Color, number>();
  for (const i of p.facelets) m.set(centerColor(s, FACELETS[i].face), i);
  return m;
}

export function whiteOf(_s: CubeState): Color {
  return 'W';
}

export function sideColors(s: CubeState): Color[] {
  const W = whiteOf(s);
  const Y = opposite(W, s);
  return FACES.map((f) => centerColor(s, f)).filter((c) => c !== W && c !== Y);
}

export function crossEdges(s: CubeState): Color[][] {
  return sideColors(s).map((c) => [whiteOf(s), c]);
}

export function whiteCorners(s: CubeState): Color[][] {
  const W = whiteOf(s);
  const Y = opposite(W, s);
  const out: Color[][] = [];
  for (const p of CORNERS) {
    const cs = p.facelets.map((i) => centerColor(s, FACELETS[i].face));
    if (cs.includes(W)) out.push([W, ...cs.filter((c) => c !== W)]);
  }
  void Y;
  return out;
}

export function middleEdges(s: CubeState): Color[][] {
  const W = whiteOf(s);
  const Y = opposite(W, s);
  const out: Color[][] = [];
  for (const p of EDGES) {
    const cs = p.facelets.map((i) => centerColor(s, FACELETS[i].face));
    if (!cs.includes(W) && !cs.includes(Y)) out.push(cs);
  }
  return out;
}

export function yellowEdges(s: CubeState): Color[][] {
  const Y = opposite(whiteOf(s), s);
  return EDGES.map((p) => p.facelets.map((i) => centerColor(s, FACELETS[i].face))).filter((cs) => cs.includes(Y));
}
export function yellowCorners(s: CubeState): Color[][] {
  const Y = opposite(whiteOf(s), s);
  return CORNERS.map((p) => p.facelets.map((i) => centerColor(s, FACELETS[i].face))).filter((cs) => cs.includes(Y));
}

// ---------------------------------------------------------------------------
// Kiểm tra mục tiêu từng chặng (không phụ thuộc hướng cầm)
// ---------------------------------------------------------------------------

export function crossDone(s: CubeState) {
  return crossEdges(s).every((e) => pieceHome(s, e));
}
export function whiteFaceDone(s: CubeState) {
  return crossDone(s) && whiteCorners(s).every((c) => pieceHome(s, c));
}
export function middleDone(s: CubeState) {
  return whiteFaceDone(s) && middleEdges(s).every((e) => pieceHome(s, e));
}
export function yellowFaceFacelets(s: CubeState): number[] {
  const Y = opposite(whiteOf(s), s);
  const f = faceOfCenter(s, Y)!;
  const fi = FACES.indexOf(f);
  return [0, 1, 2, 3, 4, 5, 6, 7, 8].map((k) => fi * 9 + k);
}
export function yellowCrossDone(s: CubeState) {
  const Y = opposite(whiteOf(s), s);
  return middleDone(s) && [1, 3, 5, 7].every((k) => s[yellowFaceFacelets(s)[k]] === Y);
}
export function yellowFaceDone(s: CubeState) {
  const Y = opposite(whiteOf(s), s);
  return middleDone(s) && yellowFaceFacelets(s).every((i) => s[i] === Y);
}
/** Bước 5 (tài liệu): chữ thập vàng và mỗi cánh có màu bên trùng tâm mặt bên. */
export function yellowEdgesHome(s: CubeState) {
  return yellowCrossDone(s) && yellowEdges(s).every((e) => pieceHome(s, e));
}
const samePos = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
/** Góc ở đúng nhà (chưa cần đúng hướng). */
export function cornerAtHome(s: CubeState, c: Color[]) {
  return samePos(findPiece(s, c)!.piece.pos, homePos(s, c));
}
/** Bước 6 (tài liệu): cánh vàng đã ghép màu và 4 góc vàng về đúng nhà (màu vàng chưa cần quay lên). */
export function cornersPlaced(s: CubeState) {
  return yellowEdgesHome(s) && yellowCorners(s).every((c) => cornerAtHome(s, c));
}
export function allDone(s: CubeState) {
  return FACES.every((f) => {
    const fi = FACES.indexOf(f);
    for (let k = 0; k < 9; k++) if (s[fi * 9 + k] !== s[fi * 9 + 4]) return false;
    return true;
  });
}

export const STAGE_GOAL: Record<StageId, (s: CubeState) => boolean> = {
  1: crossDone,
  2: whiteFaceDone,
  3: middleDone,
  4: yellowCrossDone,
  5: yellowEdgesHome,
  6: cornersPlaced,
  7: allDone,
};

/** Chặng đầu tiên chưa xong (8 = đã giải xong). */
export function currentStage(s: CubeState): StageId | 8 {
  for (const st of STAGES) if (!STAGE_GOAL[st.id](s)) return st.id;
  return 8;
}

/** Số viên cạnh chữ thập đã đúng (0..4) — dùng cho mốc chặng 1. */
export const crossCount = (s: CubeState) => crossEdges(s).filter((e) => pieceHome(s, e)).length;
export const whiteCornerCount = (s: CubeState) => whiteCorners(s).filter((c) => pieceHome(s, c)).length;
export const middleCount = (s: CubeState) => middleEdges(s).filter((e) => pieceHome(s, e)).length;

// ---------------------------------------------------------------------------
// Biến đổi công thức theo mặt (giữ hướng cầm, đổi "mặt trước" của công thức)
// ---------------------------------------------------------------------------

/** Ánh xạ mặt khi xoay cả khối theo y một số lần (để áp công thức ở mặt khác). */
export function conjugateByY(alg: Move[], quarters: number): Move[] {
  const q = ((quarters % 4) + 4) % 4;
  if (q === 0) return alg;
  const g = moveGeometry({ base: 'y', turns: q === 2 ? 2 : q === 1 ? 1 : -1 });
  return alg.map((m) => {
    if (m.base === 'x' || m.base === 'y' || m.base === 'z') return m;
    const n = rotateAboutMoveAxis(normalOf(m.base), g);
    const f = FACES.find((F) => {
      const k = normalOf(F);
      return k[0] === n[0] && k[1] === n[1] && k[2] === n[2];
    })!;
    return { base: f as MoveBase, turns: m.turns };
  });
}

/** Gộp các phép xoay liên tiếp cùng mặt (R R → R2, R R' → bỏ). */
export function simplify(alg: Move[]): Move[] {
  const out: Move[] = [];
  for (const m of alg) {
    const last = out[out.length - 1];
    if (last && last.base === m.base) {
      const t = (((last.turns === 2 ? 2 : last.turns) + (m.turns === 2 ? 2 : m.turns)) % 4 + 4) % 4;
      out.pop();
      if (t === 1) out.push({ base: m.base, turns: 1 });
      else if (t === 2) out.push({ base: m.base, turns: 2 });
      else if (t === 3) out.push({ base: m.base, turns: -1 });
    } else out.push(m);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Kế hoạch
// ---------------------------------------------------------------------------

export type StepKind = 'flip' | 'turn-cube' | 'petal' | 'drop' | 'piece' | 'shape' | 'turn-top' | 'alg';

export interface PlanStep {
  stage: StageId;
  kind: StepKind;
  /** Màu của viên mục tiêu (ngôi sao). Không có = cả nhóm/hình dạng. */
  target?: Color[];
  moves: Move[];
  /** Các nhóm 2–5 lượt cho chế độ Explorer */
  groups: Move[][];
  /** Lời cô (ngắn, đọc to) */
  say: string;
}

export interface StagePlan {
  stage: StageId;
  steps: PlanStep[];
  start: CubeState;
  end: CubeState;
}

const ALL_FACE_MOVES: Move[] = (['U', 'D', 'R', 'L', 'F', 'B'] as FaceName[]).flatMap((b) => [
  { base: b, turns: 1 as const },
  { base: b, turns: -1 as const },
  { base: b, turns: 2 as const },
]);

const COLOR_WORD: Record<Color, string> = { W: 'trắng', Y: 'vàng', R: 'đỏ', O: 'cam', G: 'xanh lá', B: 'xanh dương' };
export const friendName = (cs: Color[]) => 'bạn ' + cs.map((c) => COLOR_WORD[c]).join('–');

function assertGoal(ok: boolean, what: string) {
  if (!ok) throw new Error('Solver: chuỗi xoay không đạt mục tiêu — ' + what);
}

/** Tách chuỗi thành nhóm 2–5 lượt (giữ nguyên các mảnh công thức nếu được). */
export function chunk(moves: Move[], pieces?: number[]): Move[][] {
  if (pieces) {
    const out: Move[][] = [];
    let i = 0;
    for (const n of pieces) {
      out.push(moves.slice(i, i + n));
      i += n;
    }
    if (i < moves.length) out.push(moves.slice(i));
    return out.filter((g) => g.length);
  }
  if (moves.length <= 5) return [moves];
  const out: Move[][] = [];
  let i = 0;
  while (i < moves.length) {
    const rest = moves.length - i;
    const n = rest <= 5 ? rest : rest === 6 ? 3 : 4;
    out.push(moves.slice(i, i + n));
    i += n;
  }
  return out;
}

// ---------------------------------------------------------------------------
// Chặng 1: chữ thập trắng — tìm kiếm tối ưu từng viên, giữ các viên đã đúng
// ---------------------------------------------------------------------------

interface Tracked {
  idx: number[]; // ô hiện tại của từng sticker theo dõi
  goal: number[];
}

function destOf(m: Move): Int8Array {
  return movePerm(m);
}

function pruneTable(goal: number[]): Map<string, number> {
  // BFS cho 1 viên: trạng thái = vị trí các sticker của viên
  const k = (a: number[]) => a.join(',');
  const dist = new Map<string, number>([[k(goal), 0]]);
  let frontier = [goal];
  let d = 0;
  while (frontier.length) {
    d++;
    const next: number[][] = [];
    for (const st of frontier) {
      for (const m of ALL_FACE_MOVES) {
        const p = destOf(m);
        const n = st.map((i) => p[i]);
        const kk = k(n);
        if (!dist.has(kk)) {
          dist.set(kk, d);
          next.push(n);
        }
      }
    }
    frontier = next;
  }
  return dist;
}

const AXIS: Record<string, number> = { U: 1, D: 1, R: 0, L: 0, F: 2, B: 2 };
const FACE_ORDER: Record<string, number> = { U: 0, D: 1, R: 2, L: 3, F: 4, B: 5 };

export interface PathOption {
  moves: Move[];
  /** số viên đã đúng bị dời đi tạm thời trong lúc đi (rồi được đưa về) */
  disturbed: number;
  /** điểm xếp hạng: thấp = dễ hơn */
  score: number;
}

/**
 * Tìm các đường đi đưa (các) viên theo dõi về đích, giữ nguyên các viên khác ở cuối.
 * Trả về nhiều phương án, đã xếp hạng (PRD 9.3, 11.4).
 */
export function searchPaths(tracked: Tracked[], opts: { maxDepth?: number; maxSolutions?: number; extraDepth?: number; avoidB?: boolean } = {}): Move[][] {
  const maxDepth = opts.maxDepth ?? 9;
  const maxSolutions = opts.maxSolutions ?? 40;
  const extra = opts.extraDepth ?? 1;
  const tables = tracked.map((t) => pruneTable(t.goal));
  const h = (cur: number[][]) => {
    let m = 0;
    for (let i = 0; i < cur.length; i++) m = Math.max(m, tables[i].get(cur[i].join(','))!);
    return m;
  };
  const start = tracked.map((t) => t.idx);
  const sols: Move[][] = [];
  let found = -1;
  const path: Move[] = [];
  const dfs = (cur: number[][], depth: number, last?: Move) => {
    if (sols.length >= maxSolutions) return;
    const hv = h(cur);
    if (hv === 0 && depth === 0) {
      sols.push(path.slice());
      return;
    }
    if (hv > depth || depth === 0) return;
    for (const m of ALL_FACE_MOVES) {
      if (opts.avoidB && m.base === 'B') continue;
      if (last) {
        if (last.base === m.base) continue;
        if (AXIS[last.base] === AXIS[m.base] && FACE_ORDER[last.base] > FACE_ORDER[m.base]) continue;
      }
      const p = destOf(m);
      path.push(m);
      dfs(
        cur.map((st) => st.map((i) => p[i])),
        depth - 1,
        m,
      );
      path.pop();
    }
  };
  for (let d = h(start); d <= maxDepth; d++) {
    dfs(start, d);
    if (sols.length && found < 0) found = d;
    if (found >= 0 && d >= found + extra) break;
  }
  return sols;
}

function scorePath(s: CubeState, moves: Move[], keep: Color[][]): PathOption {
  // đếm số viên đã đúng bị dời đi trong quá trình (phá rồi phải sửa lại)
  let cur = s;
  const disturbedSet = new Set<string>();
  for (const m of moves) {
    cur = applyMove(cur, m);
    for (const k of keep) if (!pieceHome(cur, k)) disturbedSet.add(k.join(''));
  }
  const bCount = moves.filter((m) => m.base === 'B').length;
  const dCount = moves.filter((m) => m.base === 'D').length;
  const half = moves.filter((m) => m.turns === 2).length;
  // Ưu tiên: ít lượt, ít phá phần đã xong, tránh mặt sau (khó thấy), tránh xoay đáy
  const score = moves.length * 10 + disturbedSet.size * 6 + bCount * 4 + dCount * 1 + half * 1;
  return { moves, disturbed: disturbedSet.size, score };
}

function trackedFor(s: CubeState, colors: Color[]): Tracked {
  const found = findPiece(s, colors)!;
  const home = homeFacelets(s, colors);
  return { idx: colors.map((c) => found.faceletOf.get(c)!), goal: colors.map((c) => home.get(c)!) };
}

/** Các đường đi đưa một viên cạnh trắng về nhà, giữ các viên chữ thập đã đúng. */
export function crossEdgePaths(s: CubeState, edge: Color[], limit = 6): PathOption[] {
  const done = crossEdges(s).filter((e) => e.join('') !== edge.join('') && pieceHome(s, e));
  const tracked = [trackedFor(s, edge), ...done.map((e) => trackedFor(s, e))];
  const sols = searchPaths(tracked, { maxDepth: 9, maxSolutions: 60, extraDepth: 1 });
  const opts = sols.map((m) => scorePath(s, m, done));
  opts.sort((a, b) => a.score - b.score);
  for (const o of opts) assertGoal(pieceHome(applyAlg(s, o.moves), edge) && done.every((e) => pieceHome(applyAlg(s, o.moves), e)), 'cạnh chữ thập');
  return opts.slice(0, limit);
}

function ensureWhiteUp(s: CubeState, steps: PlanStep[], stage: StageId): CubeState {
  if (centerColor(s, 'U') === 'W') return s;
  if (centerColor(s, 'D') === 'W') {
    const mv = parseAlg('z2');
    steps.push({ stage, kind: 'flip', moves: mv, groups: [mv], say: 'Lật Rubik lại: mặt trắng lên trên nhé!' });
    return applyAlg(s, mv);
  }
  throw new Error('Cần cầm Rubik với mặt trắng ở trên hoặc dưới');
}
function ensureYellowUp(s: CubeState, steps: PlanStep[], stage: StageId): CubeState {
  const Y = opposite('W', s);
  if (centerColor(s, 'U') === Y) return s;
  if (centerColor(s, 'D') === Y) {
    const mv = parseAlg('z2');
    steps.push({ stage, kind: 'flip', moves: mv, groups: [mv], say: 'Lật Rubik lại: mặt vàng lên trên, mặt trắng xuống dưới. Mặt trước vẫn giữ nguyên nhé!' });
    return applyAlg(s, mv);
  }
  throw new Error('Cần cầm Rubik với mặt vàng ở trên hoặc dưới');
}

function planStage1(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureWhiteUp(s0, steps, 1);
  for (let guard = 0; guard < 4 && !crossDone(s); guard++) {
    // chọn viên dễ ghép nhất
    let best: { edge: Color[]; path: PathOption } | undefined;
    for (const e of crossEdges(s)) {
      if (pieceHome(s, e)) continue;
      const p = crossEdgePaths(s, e, 1)[0];
      if (!best || p.score < best.path.score) best = { edge: e, path: p };
    }
    const mv = best!.path.moves;
    steps.push({ stage: 1, kind: 'piece', target: best!.edge, moves: mv, groups: chunk(mv), say: `Mình đưa ${friendName(best!.edge)} về nhà nhé!` });
    s = applyAlg(s, mv);
  }
  assertGoal(crossDone(s), 'chặng 1');
  return { stage: 1, steps, start: s0, end: s };
}

/**
 * Chặng 1 – cách CƠ BẢN (chuẩn, giải thích được từng lượt), mỗi bạn trắng đi 3 chặng nhỏ:
 *  1. Xuống tầng dưới: ở tầng trên thì xoay mặt bên của bạn 2 lần; ở tầng giữa thì xoay mặt bên
 *     để thả bạn xuống, xoay tầng dưới đưa bạn ra, rồi xoay trả mặt bên (bạn đã về nhà không bị lạc).
 *  2. Đi vòng tầng dưới tới ngay dưới nhà.
 *  3. Lên nhà: màu trắng nhìn xuống đất thì xoay mặt nhà 2 lần; trắng nhìn ra ngoài thì dùng một
 *     chuỗi ngắn (tìm trong mặt nhà, hai mặt hai bên và tầng dưới) mà không làm lạc bạn đã về nhà.
 */
const SIDE_OF: Record<string, FaceName> = { '1,0,0': 'R', '-1,0,0': 'L', '0,0,1': 'F', '0,0,-1': 'B' };
const RIGHT_OF_FACE: Partial<Record<FaceName, FaceName>> = { F: 'R', R: 'B', B: 'L', L: 'F' };
const LEFT_OF_FACE: Partial<Record<FaceName, FaceName>> = { F: 'L', L: 'B', B: 'R', R: 'F' };
const sideFaceOf = (p: readonly number[]) => SIDE_OF[[Math.sign(p[0]), 0, Math.sign(p[2])].join()] ;

export function basicCrossEdge(s0: CubeState, e: Color[]): Move[] {
  const out: Move[] = [];
  let s = s0;
  const go = (ms: Move[]) => { out.push(...ms); s = applyAlg(s, ms); };
  const others = () => crossEdges(s).filter((x) => !(x[0] === e[0] && x[1] === e[1]) && pieceHome(s0, x));
  const keepOk = (t: CubeState, keep: Color[][]) => keep.every((x) => pieceHome(t, x));
  const keep = crossEdges(s0).filter((x) => !(x[0] === e[0] && x[1] === e[1]) && pieceHome(s0, x));
  void others;
  // 1. xuống tầng dưới
  let p = findPiece(s, e)!.piece.pos;
  if (p[1] === 1) {
    go([{ base: sideFaceOf(p)!, turns: 2 }]);
  } else if (p[1] === 0) {
    const A = SIDE_OF[[p[0], 0, 0].join()] ?? SIDE_OF[[0, 0, p[2]].join()]!;
    const drop = ([1, -1] as const).map((t) => ({ base: A, turns: t }) as Move).find((m) => findPiece(applyAlg(s, [m]), e)!.piece.pos[1] === -1)!;
    go([drop]);
    // tầng dưới đưa bạn ra khỏi cột của mặt A, rồi trả mặt A về
    go([{ base: 'D', turns: 1 }, { base: A, turns: (drop.turns === 1 ? -1 : 1) as 1 | -1 }]);
  }
  // 2. đi vòng tầng dưới tới ngay dưới nhà
  const h = homePos(s, e);
  for (let q = 0; q < 4; q++) {
    p = findPiece(s, e)!.piece.pos;
    if (p[0] === h[0] && p[2] === h[2]) break;
    go([{ base: 'D', turns: 1 }]);
  }
  // gộp D D D → D'
  // 3. lên nhà
  const C = sideFaceOf(h)!;
  const white = findPiece(s, e)!.faceletOf.get(e[0])!;
  if (FACELETS[white].face === 'D') go([{ base: C, turns: 2 }]);
  else {
    const faces: FaceName[] = [C, RIGHT_OF_FACE[C]!, LEFT_OF_FACE[C]!, 'D'];
    const cand: Move[] = faces.flatMap((f) => [1, -1, 2].map((t) => ({ base: f, turns: t }) as Move));
    let found: Move[] | undefined;
    const dfs = (t: CubeState, path: Move[], depth: number): boolean => {
      if (pieceHome(t, e) && keepOk(t, keep)) { found = [...path]; return true; }
      if (depth === 0) return false;
      for (const m of cand) {
        if (path.length && path[path.length - 1].base === m.base) continue;
        path.push(m);
        if (dfs(applyAlg(t, [m]), path, depth - 1)) return true;
        path.pop();
      }
      return false;
    };
    for (let d = 1; d <= 5 && !found; d++) dfs(s, [], d);
    if (!found) throw new Error('không tìm được đường lên nhà');
    go(found);
  }
  return simplifyMoves(out);
}

function planStage1Basic(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureWhiteUp(s0, steps, 1);
  for (let guard = 0; guard < 4 && !crossDone(s); guard++) {
    // bạn nào cần ít lượt nhất thì làm trước
    let best: { edge: Color[]; mv: Move[] } | undefined;
    for (const e of crossEdges(s)) {
      if (pieceHome(s, e)) continue;
      const mv = basicCrossEdge(s, e);
      if (!best || mv.length < best.mv.length) best = { edge: e, mv };
    }
    const mv = best!.mv;
    steps.push({ stage: 1, kind: 'piece', target: best!.edge, moves: mv, groups: chunk(mv), say: `Mình đưa ${friendName(best!.edge)} về nhà nhé!` });
    s = applyAlg(s, mv);
  }
  assertGoal(crossDone(s), 'chặng 1');
  return { stage: 1, steps, start: s0, end: s };
}

// ---------------------------------------------------------------------------
// Chặng 2: góc trắng — "ra, vào" (R' D' R D) lặp lại, trắng ở trên
// ---------------------------------------------------------------------------

const TRIGGER_BASE = parseAlg("R' D' R D"); // tác động lên góc trên-trước-phải (1,1,1)

/** Số lần y để đưa góc (1,1,1) tới vị trí slot (x,1,z). */
function yQuartersFor(pos: Vec3): number {
  for (let q = 0; q < 4; q++) {
    const g = moveGeometry({ base: 'y', turns: q === 2 ? 2 : q === 1 ? 1 : -1 });
    const p = q === 0 ? ([1, pos[1], 1] as Vec3) : rotateAboutMoveAxis([1, pos[1], 1], g);
    if (p[0] === pos[0] && p[2] === pos[2]) return q;
  }
  throw new Error('slot không hợp lệ');
}
export function triggerAt(pos: Vec3): Move[] {
  return conjugateByY(TRIGGER_BASE, yQuartersFor(pos));
}

function cornerSequence(s0: CubeState, corner: Color[]): Move[] {
  const moves: Move[] = [];
  let s = s0;
  const home = homePos(s, corner);
  const push = (ms: Move[]) => {
    moves.push(...ms);
    s = applyAlg(s, ms);
  };
  let loc = findPiece(s, corner)!.piece.pos;
  if (loc[1] === 1 && !(loc[0] === home[0] && loc[2] === home[2])) {
    push(triggerAt(loc)); // đưa xuống tầng đáy
    loc = findPiece(s, corner)!.piece.pos;
  }
  if (loc[1] === -1) {
    // xoay đáy để góc nằm ngay dưới nhà
    for (const d of [[], parseAlg('D'), parseAlg("D'"), parseAlg('D2')]) {
      const t = applyAlg(s, d);
      const p = findPiece(t, corner)!.piece.pos;
      if (p[0] === home[0] && p[2] === home[2]) {
        push(d);
        break;
      }
    }
  }
  for (let k = 0; k < 6 && !pieceHome(s, corner); k++) push(triggerAt(home));
  assertGoal(pieceHome(s, corner), 'góc trắng');
  return moves;
}

function planStage2WhiteUp(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureWhiteUp(s0, steps, 2);
  for (let guard = 0; guard < 4 && !whiteFaceDone(s); guard++) {
    const done = whiteCorners(s).filter((c) => pieceHome(s, c));
    let best: { c: Color[]; mv: Move[] } | undefined;
    for (const c of whiteCorners(s)) {
      if (pieceHome(s, c)) continue;
      const mv = cornerSequence(s, c);
      if (!best || mv.length < best.mv.length) best = { c, mv };
    }
    const mv = best!.mv;
    const t = applyAlg(s, mv);
    assertGoal(crossDone(t) && done.every((c) => pieceHome(t, c)), 'giữ phần đã xong ở chặng 2');
    // nhóm: các đoạn D và từng "ra vào" 4 lượt
    const pieces: number[] = [];
    let i = 0;
    while (i < mv.length) {
      if (mv[i].base === 'D' && (i + 1 >= mv.length || mv[i + 1].base !== 'D') && !(i >= 3 && mv[i - 1].base !== 'D' && pieces.length && false)) {
        // D đứng một mình trước một bộ ra-vào
      }
      const isTrig = i + 4 <= mv.length && algToString(mv.slice(i, i + 4)).match(/^[RLFB]'? D' [RLFB] D$/);
      if (isTrig) {
        pieces.push(4);
        i += 4;
      } else {
        pieces.push(1);
        i += 1;
      }
    }
    steps.push({ stage: 2, kind: 'piece', target: best!.c, moves: mv, groups: chunk(mv, mergeSingles(pieces)), say: `Mình đưa ${friendName(best!.c)} về góc nhà nhé!` });
    s = t;
  }
  assertGoal(whiteFaceDone(s), 'chặng 2');
  return { stage: 2, steps, start: s0, end: s };
}

function mergeSingles(pieces: number[]): number[] {
  // gộp các lượt lẻ (vd. D) vào nhóm kế tiếp nếu tổng ≤ 5
  const out: number[] = [];
  let carry = 0;
  for (const n of pieces) {
    if (n === 1) {
      carry++;
      continue;
    }
    if (carry && carry + n <= 5) out.push(carry + n);
    else {
      if (carry) out.push(carry);
      out.push(n);
    }
    carry = 0;
  }
  if (carry) out.push(carry);
  return out;
}

// ---------------------------------------------------------------------------
// Chặng 3–7: tìm kiếm theo "macro" (xoay tầng trên + công thức), vàng ở trên
// ---------------------------------------------------------------------------

interface Macro {
  name: string;
  moves: Move[];
  kind: 'turn-top' | 'alg';
}

const U_TURNS: Macro[] = ['U', "U'", 'U2'].map((a) => ({ name: a, moves: parseAlg(a), kind: 'turn-top' as const }));

/** Các "thần chú" theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé" (anh Cường, 21/12/2026). */
export const ALGS = {
  /** Thần chú số 1: Lên – Trái – Xuống – Phải */
  sexy: "R U R' U'",
  /** Thần chú sang phải (anh Cường 25/12, cách hai tay): gạt trên, thần chú số 1 tay phải, quay cả khối sang trái, thần chú tay trái.
   *  Hai tầng dưới ra giống hệt công thức cũ U R U' R' U' F' U F (đã kiểm trên máy). */
  middleRight: "U R U R' U' y L' U' L U",
  /** Thần chú sang trái: gương của sang phải. Cũ: U' L' U L U F U' F' */
  middleLeft: "U' L' U' L U y' R U R' U'",
  yellowCross: "F R U R' U' F'",
  /** Thần chú số 5: ghép màu cánh vàng */
  edges5: "R U R' U R U2 R' U",
  /** Thần chú số 6: góc vàng về đúng nhà (góc ở trên-phải-trước đứng yên) */
  corners6: "U R U' L' U R' U' L",
  /** Thần chú số 7: Phải xuống – Dưới sang trái – Phải lên – Dưới sang phải */
  twist7: "R' D' R D",
};

export const SPELL_NAME: Record<string, string> = {
  sexy: 'Thần chú số 1',
  middleRight: 'Thần chú sang phải',
  middleLeft: 'Thần chú sang trái',
  yellowCross: 'Thần chú số 4',
  edges5: 'Thần chú số 5',
  corners6: 'Thần chú số 6',
  twist7: 'Thần chú số 7',
};

function macroSearch(s: CubeState, macros: Macro[], goal: (t: CubeState) => boolean, maxDepth: number): Macro[] | undefined {
  if (goal(s)) return [];
  // BFS theo số macro, ưu tiên tổng số lượt ít hơn khi bằng nhau
  type Node = { st: CubeState; path: Macro[] };
  let frontier: Node[] = [{ st: s, path: [] }];
  const seen = new Set([stateKey(s)]);
  for (let d = 1; d <= maxDepth; d++) {
    const next: Node[] = [];
    const hits: Macro[][] = [];
    for (const n of frontier) {
      for (const m of macros) {
        const last = n.path[n.path.length - 1];
        if (last && last.kind === 'turn-top' && m.kind === 'turn-top') continue;
        const t = applyAlg(n.st, m.moves);
        const k = stateKey(t);
        if (seen.has(k)) continue;
        seen.add(k);
        const p = [...n.path, m];
        if (goal(t)) hits.push(p);
        next.push({ st: t, path: p });
      }
    }
    if (hits.length) {
      hits.sort((a, b) => a.reduce((x, m) => x + m.moves.length, 0) - b.reduce((x, m) => x + m.moves.length, 0));
      return hits[0];
    }
    frontier = next;
  }
  return undefined;
}

function macrosToSteps(stage: StageId, path: Macro[], target: Color[] | undefined, say: (m: Macro, i: number) => string, kind: StepKind): PlanStep[] {
  // Gộp "xoay tầng trên" vào trước công thức kế tiếp thành 1 bước
  const steps: PlanStep[] = [];
  let pending: Move[] = [];
  path.forEach((m, i) => {
    if (m.kind === 'turn-top') {
      pending = [...pending, ...m.moves];
      return;
    }
    const mv = [...pending, ...m.moves];
    const groups = pending.length ? [pending, ...chunk(m.moves, splitAlg(m.moves.length))] : chunk(m.moves, splitAlg(m.moves.length));
    steps.push({ stage, kind, target, moves: mv, groups, say: say(m, i) });
    pending = [];
  });
  if (pending.length) steps.push({ stage, kind: 'turn-top', target, moves: pending, groups: [pending], say: 'Xoay tầng trên cho các màu khớp với tâm nhé!' });
  return steps;
}

function splitAlg(n: number): number[] {
  if (n <= 5) return [n];
  if (n === 6) return [3, 3];
  if (n === 7) return [4, 3];
  if (n === 8) return [4, 4];
  if (n === 9) return [4, 5];
  if (n === 10) return [1, 4, 1, 4]; // thần chú sang phải/trái hai tay: gạt trên · tay một · quay khối · tay kia
  if (n === 11) return [4, 4, 3];
  return [];
}

function planStage3Conj(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 3);
  const algMacros: Macro[] = [];
  for (let q = 0; q < 4; q++) {
    algMacros.push({ name: `R${q}`, moves: conjugateByY(parseAlg(ALGS.middleRight), q), kind: 'alg' });
    algMacros.push({ name: `L${q}`, moves: conjugateByY(parseAlg(ALGS.middleLeft), q), kind: 'alg' });
  }
  for (let guard = 0; guard < 4 && !middleDone(s); guard++) {
    const done = middleEdges(s).filter((e) => pieceHome(s, e));
    let best: { e: Color[]; path: Macro[]; len: number } | undefined;
    for (const e of middleEdges(s)) {
      if (pieceHome(s, e)) continue;
      const path = macroSearch(s, [...U_TURNS, ...algMacros], (t) => whiteFaceDone(t) && pieceHome(t, e) && done.every((d) => pieceHome(t, d)), 4);
      if (!path) continue;
      const len = path.reduce((x, m) => x + m.moves.length, 0);
      if (!best || len < best.len) best = { e, path, len };
    }
    assertGoal(!!best, 'tìm cạnh tầng giữa');
    const st = macrosToSteps(3, best!.path, best!.e, () => `Đưa ${friendName(best!.e)} xuống tầng giữa, vào nhà giữa tâm ${COLOR_NAME_S[best!.e[0]]} và tâm ${COLOR_NAME_S[best!.e[1]]}`, 'piece');
    for (const x of st) {
      steps.push(x);
      s = applyAlg(s, x.moves);
    }
  }
  assertGoal(middleDone(s), 'chặng 3');
  return { stage: 3, steps, start: s0, end: s };
}

function planLL(stage: StageId, s0: CubeState, algs: { name: string; alg: string }[], goal: (t: CubeState) => boolean, keep: (t: CubeState) => boolean, say: string, kind: StepKind, maxDepth = 8): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, stage);
  const macros: Macro[] = [...U_TURNS, ...algs.map((a) => ({ name: a.name, moves: parseAlg(a.alg), kind: 'alg' as const }))];
  const path = macroSearch(s, macros, (t) => keep(t) && goal(t), maxDepth);
  assertGoal(!!path, `chặng ${stage}`);
  for (const x of macrosToSteps(stage, path!, undefined, () => say, kind)) {
    steps.push(x);
    s = applyAlg(s, x.moves);
  }
  assertGoal(goal(s), `chặng ${stage}`);
  return { stage, steps, start: s0, end: s };
}

// ---------------------------------------------------------------------------
// Chặng 4–7 theo tài liệu: vàng trên, trắng dưới; chỉ dùng Phải, Trái, Trên, Dưới, Mặt trước
// và quay cả khối (y) để đưa chỗ cần làm ra trước mặt bé.
// ---------------------------------------------------------------------------

const Y1: Move = { base: 'y', turns: 1 };
const yTurns = (q: number): Move[] => (q === 0 ? [] : q === 2 ? [{ base: 'y', turns: 2 }] : q === 1 ? [Y1] : [{ base: 'y', turns: -1 }]);
const uTurns = (q: number): Move[] => (q === 0 ? [] : q === 2 ? [{ base: 'U', turns: 2 }] : q === 1 ? [{ base: 'U', turns: 1 }] : [{ base: 'U', turns: -1 }]);

/** Hình dấu cộng vàng trên mặt trên: các cánh U-B(1), U-L(3), U-R(5), U-F(7) có màu vàng ở trên. */
function crossBits(s: CubeState): { b: boolean; l: boolean; r: boolean; f: boolean } {
  const Y = opposite(whiteOf(s), s);
  return { b: s[1] === Y, l: s[3] === Y, r: s[5] === Y, f: s[7] === Y };
}
export type CrossShape = 'dot' | 'L' | 'line' | 'cross';
export function yellowCrossShape(s: CubeState): CrossShape {
  const c = crossBits(s);
  const n = [c.b, c.l, c.r, c.f].filter(Boolean).length;
  if (n === 4) return 'cross';
  if (n === 0) return 'dot';
  if ((c.l && c.r) || (c.b && c.f)) return 'line';
  return 'L';
}

function stepAlg(stage: StageId, key: keyof typeof ALGS, say: string, kind: StepKind = 'alg', pre: Move[] = []): PlanStep {
  const alg = parseAlg(ALGS[key]);
  return { stage, kind, moves: [...pre, ...alg], groups: pre.length ? [pre, ...chunk(alg, splitAlg(alg.length))] : chunk(alg, splitAlg(alg.length)), say };
}
function turnCube(stage: StageId, q: number, say: string): PlanStep | undefined {
  const mv = yTurns(q);
  return mv.length ? { stage, kind: 'turn-cube', moves: mv, groups: [mv], say } : undefined;
}

function planStage4(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 4);
  const run = (st: PlanStep) => { steps.push(st); s = applyAlg(s, st.moves); };
  for (let guard = 0; guard < 4 && !yellowCrossDone(s); guard++) {
    const shape = yellowCrossShape(s);
    let pre: Move[] = [];
    if (shape === 'L') {
      // gạt hàng trên cho góc vuông nằm phía sau, bên trái
      pre = uTurns([0, 1, 2, 3].find((q) => { const c = crossBits(applyAlg(s, uTurns(q))); return c.b && c.l; })!);
    } else if (shape === 'line') {
      pre = uTurns([0, 1].find((q) => { const c = crossBits(applyAlg(s, uTurns(q))); return c.l && c.r; })!);
    }
    const say = shape === 'dot' ? 'Chỉ có chấm vàng ở giữa: đọc Thần chú số 4 một lần nhé!'
      : shape === 'L' ? 'Hình góc vuông: để góc vuông ở phía sau bên trái, đọc Thần chú số 4 nhé!'
      : 'Một đường thẳng: để đường thẳng nằm ngang, đọc Thần chú số 4 nhé!';
    run(stepAlg(4, 'yellowCross', say, 'shape', pre));
  }
  assertGoal(yellowCrossDone(s), 'chặng 4');
  return { stage: 4, steps, start: s0, end: s };
}

/** Cánh vàng nào có màu bên trùng tâm (theo hướng hiện tại, không xoay). Thứ tự: sau, trái, phải, trước. */
function edgeMatches(s: CubeState): { b: boolean; l: boolean; r: boolean; f: boolean } {
  // cánh U-B: ô mặt B hàng trên giữa; U-L: L hàng trên giữa; ...
  const side = (face: FaceName) => { const fi = FACES.indexOf(face); return s[fi * 9 + 1] === s[fi * 9 + 4]; };
  return { b: side('B'), l: side('L'), r: side('R'), f: side('F') };
}
const countTrue = (o: Record<string, boolean>) => Object.values(o).filter(Boolean).length;

function planStage5(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 5);
  const run = (st: PlanStep | undefined) => { if (st) { steps.push(st); s = applyAlg(s, st.moves); } };
  for (let guard = 0; guard < 6 && !yellowEdgesHome(s); guard++) {
    // 1. gạt hàng trên cho có ít nhất 2 cánh trùng màu (chọn cách nhiều cánh trùng nhất)
    const q = [0, 1, 2, 3].reduce((best, k) => (countTrue(edgeMatches(applyAlg(s, uTurns(k)))) > countTrue(edgeMatches(applyAlg(s, uTurns(best)))) ? k : best), 0);
    const pre = uTurns(q);
    const t = applyAlg(s, pre);
    if (yellowEdgesHome(t)) { run({ stage: 5, kind: 'turn-top', moves: pre, groups: [pre], say: 'Gạt hàng trên cho các cánh trùng màu nhé!' }); break; }
    const m = edgeMatches(t);
    const adjacent = (m.b && m.r) || (m.r && m.f) || (m.f && m.l) || (m.l && m.b);
    if (pre.length) run({ stage: 5, kind: 'turn-top', moves: pre, groups: [pre], say: 'Gạt hàng trên cho có 2 cánh trùng màu với tâm nhé!' });
    if (adjacent) {
      // quay cả khối cho 2 cánh trùng màu nằm phía sau và bên phải
      const k = [0, 1, 2, 3].find((y) => { const e = edgeMatches(applyAlg(s, yTurns(y))); return e.b && e.r; })!;
      run(turnCube(5, k, 'Quay cả khối cho 2 cánh trùng màu nằm ở phía sau và bên phải nhé!'));
      run(stepAlg(5, 'edges5', 'Hai cánh trùng màu ở sau và phải: đọc Thần chú số 5 nhé!', 'alg'));
    } else {
      run(stepAlg(5, 'edges5', 'Hai cánh trùng màu nằm đối nhau: đọc Thần chú số 5 một lần, rồi nhìn lại nhé!', 'alg'));
    }
  }
  assertGoal(yellowEdgesHome(s), 'chặng 5');
  return { stage: 5, steps, start: s0, end: s };
}

/** Góc ở trên-phải-trước (1,1,1) đã đúng nhà chưa. */
function cornerUFRHome(s: CubeState): boolean {
  const p = pieceAt([1, 1, 1] as unknown as Vec3);
  const cs = p.facelets.map((i) => s[i]);
  return samePos(homePos(s, cs), [1, 1, 1]);
}

function planStage6(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 6);
  const run = (st: PlanStep | undefined) => { if (st) { steps.push(st); s = applyAlg(s, st.moves); } };
  for (let guard = 0; guard < 6 && !cornersPlaced(s); guard++) {
    const k = [0, 1, 2, 3].find((y) => cornerUFRHome(applyAlg(s, yTurns(y))));
    if (k === undefined) {
      run(stepAlg(6, 'corners6', 'Chưa có góc nào đúng nhà: đọc Thần chú số 6 một lần, sẽ có một góc về đúng nhà.'));
      continue;
    }
    run(turnCube(6, k, 'Quay cả khối cho góc đã đúng nhà nằm ở trên, bên phải, phía trước nhé!'));
    run(stepAlg(6, 'corners6', 'Giữ góc đúng nhà ở trên, bên phải, phía trước: đọc Thần chú số 6 nhé!'));
  }
  assertGoal(cornersPlaced(s), 'chặng 6');
  return { stage: 6, steps, start: s0, end: s };
}

/**
 * Bước 7 (anh Cường 24/12 đổi cho dễ nhớ): úp mặt vàng xuống đáy, giữ nguyên mặt trước đến hết.
 * Góc đang làm luôn ở dưới – trước – phải. Vàng của góc nhìn sang phải: thần chú số 1 hai lần; nhìn ra trước: bốn lần;
 * không thấy vàng ở trước hay phải (vàng úp xuống đáy): góc đã xong. Giữa các góc chỉ xoay tầng đáy, không quay cả khối.
 * Đã kiểm trên máy: vàng phải → luôn 2 lần, vàng trước → luôn 4 lần.
 */
export const STEP7_SAY = {
  flip: 'Lật cả khối: mặt vàng úp xuống đáy, mặt trắng lên trên. Mặt trước vẫn quay về phía con, cầm nguyên như thế đến hết bước này nhé!',
  right: 'Nhìn góc dưới, trước, phải: màu vàng nhìn sang bên phải. Đọc thần chú số 1 hai lần. Hai tầng trên trông như hỏng là bình thường nhé!',
  front: 'Nhìn góc dưới, trước, phải: màu vàng nhìn ra phía trước. Đọc thần chú số 1 bốn lần. Hai tầng trên trông như hỏng là bình thường nhé!',
  next: 'Góc này xong rồi. Giữ nguyên tay cầm, chỉ xoay tầng đáy một nấc, rồi nhìn lại góc dưới, trước, phải.',
  end: 'Xoay tầng đáy cho các màu khớp nhau. Xong rồi!',
};
function planStage7(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  const Y = opposite('W', s0);
  let s = s0;
  const run = (st: PlanStep | undefined) => { if (st) { steps.push(st); s = applyAlg(s, st.moves); } };
  if (centerColor(s, 'U') === Y) {
    const mv = parseAlg('z2');
    run({ stage: 7, kind: 'flip', moves: mv, groups: [mv], say: STEP7_SAY.flip });
  } else if (centerColor(s, 'D') !== Y) throw new Error('Cần cầm Rubik với mặt vàng ở trên hoặc dưới');
  const DFR = { d: 3 * 9 + 2, f: 2 * 9 + 8, r: 1 * 9 + 6 };
  const done = (t: CubeState) => t[DFR.d] === Y;
  const allYellowDown = (t: CubeState) => [0, 1, 2, 3, 4, 5, 6, 7, 8].every((k) => t[3 * 9 + k] === Y);
  const D1: Move[] = [{ base: 'D', turns: 1 }];
  for (let guard = 0; guard < 8 && !allYellowDown(s); guard++) {
    if (done(s)) { run({ stage: 7, kind: 'turn-top', moves: D1, groups: [D1], say: STEP7_SAY.next }); continue; }
    const right = s[DFR.r] === Y;
    const n = right ? 2 : 4;
    const all: Move[] = [];
    for (let k = 0; k < n; k++) all.push(...parseAlg(ALGS.sexy));
    run({ stage: 7, kind: 'alg', moves: all, groups: chunk(all, Array(n).fill(4)), say: right ? STEP7_SAY.right : STEP7_SAY.front });
    assertGoal(done(s), 'xoay góc vàng');
  }
  const dTurns = (q: number): Move[] => (q === 0 ? [] : q === 2 ? [{ base: 'D', turns: 2 }] : q === 1 ? [{ base: 'D', turns: 1 }] : [{ base: 'D', turns: -1 }]);
  const q = [0, 1, 2, 3].find((k) => allDone(applyAlg(s, dTurns(k))));
  assertGoal(q !== undefined, 'chặng 7: xoay tầng đáy cho khớp');
  const mv = dTurns(q!);
  if (mv.length) run({ stage: 7, kind: 'turn-top', moves: mv, groups: [mv], say: STEP7_SAY.end });
  assertGoal(allDone(s), 'chặng 7');
  return { stage: 7, steps, start: s0, end: s };
}

// ---------------------------------------------------------------------------
// Chặng 1–3 theo tài liệu: bông hoa cúc (vàng trên) → chữ thập trắng ở đáy;
// trắng dưới đáy, cầm chỗ cần làm ra trước mặt rồi đọc thần chú.
// ---------------------------------------------------------------------------

const EDGE_SLOTS_U: Vec3[] = [[0, 1, -1], [-1, 1, 0], [1, 1, 0], [0, 1, 1]] as unknown as Vec3[];
/** Cánh trắng đã nằm trên mặt trên, màu trắng nhìn lên (cánh hoa cúc). */
function isPetal(s: CubeState, e: Color[]): boolean {
  const f = findPiece(s, e)!;
  return FACELETS[f.faceletOf.get(e[0])!].face === 'U';
}
// tài liệu chỉ dạy Phải, Trái, Trên, Dưới, Mặt trước: tránh mặt sau (khó với tay bé), chỉ dùng khi không còn cách
const DAISY_MOVES: Move[] = ALL_FACE_MOVES.filter((m) => m.base !== 'B');

/** Đường ngắn nhất đưa cánh trắng e lên làm cánh hoa, các cánh đã có vẫn ở trên (được phép đổi chỗ quanh nhụy). */
export function petalPath(s0: CubeState, e: Color[]): Move[] {
  const keep = crossEdges(s0).filter((x) => x.join('') !== e.join('') && isPetal(s0, x));
  // cánh trắng tình cờ đã về đúng nhà dưới đáy thì để yên
  const home = crossEdges(s0).filter((x) => x.join('') !== e.join('') && pieceHome(s0, x));
  if (isPetal(s0, e)) return [];
  let found: Move[] | undefined;
  const path: Move[] = [];
  const dfs = (t: CubeState, depth: number): boolean => {
    if (depth === 0) return isPetal(t, e) && keep.every((x) => isPetal(t, x)) && home.every((x) => pieceHome(t, x));
    for (const m of DAISY_MOVES) {
      const last = path[path.length - 1];
      if (last && last.base === m.base) continue;
      path.push(m);
      if (dfs(applyAlg(t, [m]), depth - 1)) { found = [...path]; return true; }
      path.pop();
    }
    return false;
  };
  for (let d = 1; d <= 6 && !found; d++) dfs(s0, d);
  if (!found) {
    const saved = DAISY_MOVES.splice(0, DAISY_MOVES.length, ...ALL_FACE_MOVES);
    for (let d = 1; d <= 6 && !found; d++) dfs(s0, d);
    DAISY_MOVES.splice(0, DAISY_MOVES.length, ...saved);
  }
  if (!found) throw new Error('không tìm được đường lên cánh hoa');
  return found;
}

function planStage1Daisy(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 1);
  // 1. bông hoa cúc: nhụy vàng, 4 cánh trắng
  for (let guard = 0; guard < 4; guard++) {
    const todo = crossEdges(s).filter((e) => !isPetal(s, e) && !pieceHome(s, e));
    if (!todo.length) break;
    let best: { e: Color[]; mv: Move[] } | undefined;
    for (const e of todo) {
      const mv = petalPath(s, e);
      if (!best || mv.length < best.mv.length) best = { e, mv };
    }
    steps.push({ stage: 1, kind: 'petal', target: best!.e, moves: best!.mv, groups: chunk(best!.mv), say: `Đưa ${friendName(best!.e)} lên làm cánh hoa: màu trắng nhìn lên trời nhé!` });
    s = applyAlg(s, best!.mv);
  }
  // 2. mỗi cánh: gạt hàng trên cho cánh đứng ngay trên tâm cùng màu, xoay mặt đó 2 lần
  for (let guard = 0; guard < 4 && !crossDone(s); guard++) {
    let best: { e: Color[]; mv: Move[] } | undefined;
    for (const e of crossEdges(s)) {
      if (pieceHome(s, e) || !isPetal(s, e)) continue;
      for (let q = 0; q < 4; q++) {
        const t = applyAlg(s, uTurns(q));
        const p = findPiece(t, e)!.piece.pos;
        const face = SIDE_OF[[p[0], 0, p[2]].join()]!;
        if (centerColor(t, face) !== e[1]) continue;
        const mv = [...uTurns(q), { base: face, turns: 2 } as Move];
        if (!best || mv.length < best.mv.length) best = { e, mv };
      }
    }
    assertGoal(!!best, 'bông hoa cúc → chữ thập');
    const say = `Gạt hàng trên cho cánh ${COLOR_NAME_S[best!.e[1]]} đứng trên tâm ${COLOR_NAME_S[best!.e[1]]}, rồi xoay mặt đó 2 lần: cánh trắng chui xuống đáy!`;
    let mv = best!.mv;
    const last = mv[mv.length - 1];
    if (last.base === 'B') {
      // mặt sau khó xoay: gạt hàng trên, quay cả khối cho mặt đó ra trước, rồi Mặt trước 2 lần
      mv = [...mv.slice(0, -1), { base: 'y', turns: 2 }, { base: 'F', turns: 2 }];
    }
    steps.push({ stage: 1, kind: 'drop', target: best!.e, moves: mv, groups: [mv], say: last.base === 'B' ? say.replace('rồi xoay mặt đó 2 lần', `quay cả khối cho tâm ${COLOR_NAME_S[best!.e[1]]} ra trước, rồi Mặt trước quay 2 lần`) : say });
    s = applyAlg(s, mv);
  }
  assertGoal(crossDone(s), 'chặng 1 (bông hoa cúc)');
  return { stage: 1, steps, start: s0, end: s };
}

const SEXY = parseAlg(ALGS.sexy);
/** Góc ở (x,y,z) theo hướng hiện tại: các màu của viên. */
const piecesColorsAt = (s: CubeState, pos: number[]) => pieceAt(pos as unknown as Vec3).facelets.map((i) => s[i]);
/** Số lần y để chỗ (x,_,z) nằm ở phía trước bên phải (1,_,1). */
function yToFrontRight(pos: readonly number[]): number {
  return [0, 1, 2, 3].find((q) => {
    // y quay cả khối như U: điểm (x,z) → sau q lần
    let x = pos[0], z = pos[2];
    for (let i = 0; i < q; i++) [x, z] = [-z, x];
    return x === 1 && z === 1;
  })!;
}

/** Góc trắng ngay trên nhà: nhìn ô trắng để biết đọc thần chú số 1 mấy lần (anh Cường 25/12, đã kiểm trên máy). */
export const CORNER_SAY: Record<number, string> = {
  1: 'Ô trắng của góc nhìn sang bên phải: đọc Thần chú số 1 một lần, góc chui xuống nhà.',
  3: 'Ô trắng của góc nhìn lên trên: đọc Thần chú số 1 ba lần, góc chui xuống nhà.',
  5: 'Ô trắng của góc nhìn ra phía trước: đọc Thần chú số 1 năm lần, góc chui xuống nhà.',
};
function planStage2(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 2);
  const run = (st: PlanStep | undefined) => { if (st) { steps.push(st); s = applyAlg(s, st.moves); } };
  for (let guard = 0; guard < 8 && !whiteFaceDone(s); guard++) {
    const todo = whiteCorners(s).filter((c) => !pieceHome(s, c));
    // ưu tiên góc trắng đang ở hàng trên cùng
    const top = todo.find((c) => findPiece(s, c)!.piece.pos[1] === 1);
    if (top) {
      // gạt hàng trên cho góc đứng ngay trên chỗ giữa hai mặt cùng màu
      const home = homePos(s, top);
      const q = [0, 1, 2, 3].find((k) => { const p = findPiece(applyAlg(s, uTurns(k)), top)!.piece.pos; return p[0] === home[0] && p[2] === home[2]; })!;
      const pre = uTurns(q);
      if (pre.length) run({ stage: 2, kind: 'turn-top', target: top, moves: pre, groups: [pre], say: `Gạt hàng trên cho ${friendName(top)} đứng ngay trên nhà của bạn ấy nhé!` });
      run(turnCube(2, yToFrontRight(home), 'Quay cả khối cho góc nằm ở trên, bên phải, phía trước mặt con nhé!'));
      const all: Move[] = []; let t = s; let n = 0;
      while (!pieceHome(t, top) && n < 6) { t = applyAlg(t, SEXY); all.push(...SEXY); n++; }
      assertGoal(pieceHome(t, top), 'góc trắng (thần chú số 1)');
      steps.push({ stage: 2, kind: 'piece', target: top, moves: all, groups: chunk(all, Array(n).fill(4)), say: CORNER_SAY[n] ?? `Đọc Thần chú số 1: Lên – Trái – Xuống – Phải, ${n} lần, đến khi góc chui xuống và màu trắng nằm dưới đáy.` });
      s = t;
    } else {
      // góc trắng ở dưới đáy nhưng sai chỗ hoặc quay sai: cầm cho góc ở dưới, bên phải, phía trước
      const c = todo[0];
      const p = findPiece(s, c)!.piece.pos;
      run(turnCube(2, yToFrontRight(p), 'Quay cả khối cho góc đó nằm ở dưới, bên phải, phía trước nhé!'));
      if (samePos(findPiece(s, c)!.piece.pos, homePos(s, c))) {
        const all: Move[] = []; let t = s; let n = 0;
        while (!pieceHome(t, c) && n < 6) { t = applyAlg(t, SEXY); all.push(...SEXY); n++; }
        assertGoal(pieceHome(t, c), 'góc trắng quay sai');
        steps.push({ stage: 2, kind: 'piece', target: c, moves: all, groups: chunk(all, Array(n).fill(4)), say: `Góc trắng quay sai hướng: đọc Thần chú số 1, ${n} lần, đến khi đúng.` });
        s = t;
      } else {
        steps.push({ stage: 2, kind: 'piece', target: c, moves: [...SEXY], groups: [SEXY], say: 'Góc này nằm sai nhà: đọc Thần chú số 1 một lần để đưa góc lên hàng trên.' });
        s = applyAlg(s, SEXY);
      }
    }
  }
  assertGoal(whiteFaceDone(s), 'chặng 2');
  return { stage: 2, steps, start: s0, end: s };
}

function planStage3(s0: CubeState): StagePlan {
  const steps: PlanStep[] = [];
  let s = ensureYellowUp(s0, steps, 3);
  const Y = opposite(whiteOf(s), s);
  const run = (st: PlanStep | undefined) => { if (st) { steps.push(st); s = applyAlg(s, st.moves); } };
  for (let guard = 0; guard < 10 && !middleDone(s); guard++) {
    const todo = middleEdges(s).filter((e) => !pieceHome(s, e));
    // chọn viên ở hàng trên cần ít việc chuẩn bị nhất (đã thành chữ T trước mặt thì làm luôn)
    const fitOf = (t: CubeState, e: Color[]) => {
      const f = findPiece(t, e)!;
      const sideF = [...f.faceletOf.entries()].find(([, i]) => FACELETS[i].face !== 'U')!;
      return centerColor(t, FACELETS[sideF[1]].face) === sideF[0] ? FACELETS[sideF[1]].face : undefined;
    };
    const prep = (e: Color[]) => {
      const q = [0, 1, 2, 3].find((k) => fitOf(applyAlg(s, uTurns(k)), e))!;
      const face = fitOf(applyAlg(s, uTurns(q)), e)!;
      return (q ? 1 : 0) + (face === 'F' ? 0 : 1);
    };
    const tops = todo.filter((e) => findPiece(s, e)!.piece.pos[1] === 1).sort((a, b) => prep(a) - prep(b));
    const top = tops[0];
    if (top) {
      const fit = (t: CubeState) => fitOf(t, top);
      const q = [0, 1, 2, 3].find((k) => fit(applyAlg(s, uTurns(k))))!;
      const pre = uTurns(q);
      if (pre.length) run({ stage: 3, kind: 'turn-top', target: top, moves: pre, groups: [pre], say: 'Gạt hàng trên cho màu mặt bên của viên trùng với ô giữa ngay dưới nó: thành chữ T nhé!' });
      const face = fit(s)!;
      const yq = [0, 1, 2, 3].find((k) => { let x = 0, z = 0; const n = FACE_FRAMES[face].n; x = n[0]; z = n[2]; for (let i = 0; i < k; i++) [x, z] = [-z, x]; return x === 0 && z === 1; })!;
      run(turnCube(3, yq, 'Quay cả khối cho chữ T nằm trước mặt con nhé!'));
      // màu mặt trên của viên giống tâm bên trái → sang trái; giống bên phải → sang phải
      const f = findPiece(s, top)!;
      const upColor = [...f.faceletOf.entries()].find(([, i]) => FACELETS[i].face === 'U')![0];
      const right = centerColor(s, 'R') === upColor;
      run(stepAlg(3, right ? 'middleRight' : 'middleLeft', right ? 'Màu trên giống tâm bên phải: đọc Thần chú sang phải nhé!' : 'Màu trên giống tâm bên trái: đọc Thần chú sang trái nhé!', 'piece'));
      steps[steps.length - 1].target = top;
    } else {
      // viên nằm ở hàng giữa nhưng sai chỗ hoặc bị lật: cầm cho viên ở bên phải phía trước, đẩy lên
      const e = todo[0];
      const p = findPiece(s, e)!.piece.pos;
      run(turnCube(3, yToFrontRight(p), 'Quay cả khối cho viên nằm sai ở bên phải, phía trước nhé!'));
      run(stepAlg(3, 'middleRight', 'Viên nằm sai chỗ: đọc Thần chú sang phải một lần để đẩy viên lên hàng trên.', 'piece'));
      steps[steps.length - 1].target = e;
    }
    void Y;
  }
  assertGoal(middleDone(s), 'chặng 3');
  return { stage: 3, steps, start: s0, end: s };
}

/** Cách cũ: chữ thập trắng ở mặt trên, đi thẳng từng bạn về nhà (dùng cho bài tập "Chọn nhà, tìm bạn"). */
export function planCrossWhiteUp(s: CubeState): StagePlan {
  return tidy(planStage1Basic(s));
}

/**
 * Gộp các lượt liền nhau cùng mặt: U U → U2, U U U' → U, U U' → (bỏ). Giúp bé không phải làm
 * "U rồi lại U" như hai bước riêng. Trạng thái cuối không đổi.
 */
export function simplifyMoves(ms: Move[]): Move[] {
  const out: Move[] = [];
  for (const m of ms) {
    const last = out[out.length - 1];
    if (last && last.base === m.base) {
      const q = (((last.turns === 2 ? 2 : last.turns) + (m.turns === 2 ? 2 : m.turns)) % 4 + 4) % 4;
      out.pop();
      if (q === 1) out.push({ base: m.base, turns: 1 });
      else if (q === 2) out.push({ base: m.base, turns: 2 });
      else if (q === 3) out.push({ base: m.base, turns: -1 });
    } else out.push(m);
  }
  return out;
}

function tidy(p: StagePlan): StagePlan {
  for (const st of p.steps) {
    const sm = simplifyMoves(st.moves);
    if (sm.length !== st.moves.length) {
      st.moves = sm;
      st.groups = chunk(sm);
    }
  }
  p.steps = p.steps.filter((st) => st.moves.length || st.kind === 'flip');
  return p;
}

const COLOR_NAME_S: Record<Color, string> = { W: 'trắng', Y: 'vàng', R: 'đỏ', O: 'cam', G: 'xanh lá', B: 'xanh dương' };

/** Cấp độ: cơ bản = cách chuẩn giải thích được từng lượt; nâng cao = đường đi ngắn nhất. */
export type Level = 'basic' | 'advanced';

export function planStage(stage: StageId, s: CubeState, level: Level = 'basic'): StagePlan {
  if (stage === 1 && level === 'basic') return tidy(planStage1Daisy(s));
  return tidy(planStageRaw(stage, s));
}

function planStageRaw(stage: StageId, s: CubeState): StagePlan {
  switch (stage) {
    case 1:
      return planStage1(s);
    case 2:
      return planStage2(s);
    case 3:
      return planStage3(s);
    case 4:
      return planStage4(s);
    case 5:
      return planStage5(s);
    case 6:
      return planStage6(s);
    case 7:
      return planStage7(s);
  }
}

/** Lời giải hoàn chỉnh từ trạng thái hiện tại: các chặng từ chặng hiện tại đến hết. */
export function planAll(s0: CubeState, level: Level = 'basic'): StagePlan[] {
  const out: StagePlan[] = [];
  let s = s0;
  for (let st = currentStage(s); st !== 8; st = currentStage(s)) {
    const p = planStage(st, s, level);
    out.push(p);
    s = p.end;
    if (out.length > 8) throw new Error('Solver lặp');
  }
  return out;
}

/** Ghép tất cả bước thành một chuỗi xoay. */
export const planMoves = (p: StagePlan[]) => p.flatMap((x) => x.steps.flatMap((s) => s.moves));

/** Đường đưa một góc trắng về nhà (dùng thuật toán chặng 2 đã kiểm chứng). */
export function cornerPath(s: CubeState, corner: Color[]): Move[] {
  // dùng đúng thuật toán chặng 2 (đã kiểm chứng) cho một góc
  if (centerColor(s, 'U') === 'W') {
    const plan = planStage2WhiteUp(s);
    const st = plan.steps.find((x) => x.target && x.target.join('') === corner.join(''));
    if (st && plan.steps[0] === st) return st.moves;
  }
  // tự tính riêng cho góc được chọn
  const out: Move[] = [];
  let t = s;
  const home = homePos(t, corner);
  const push = (ms: Move[]) => { out.push(...ms); t = applyAlg(t, ms); };
  let loc = findPiece(t, corner)!.piece.pos;
  if (loc[1] === 1 && !(loc[0] === home[0] && loc[2] === home[2])) { push(triggerAt(loc)); loc = findPiece(t, corner)!.piece.pos; }
  if (loc[1] === -1) {
    for (const d of ['', 'D', "D'", 'D2']) {
      const p = findPiece(applyAlg(t, d), corner)!.piece.pos;
      if (p[0] === home[0] && p[2] === home[2]) { push(parseAlg(d)); break; }
    }
  }
  for (let k = 0; k < 6 && !pieceHome(t, corner); k++) push(triggerAt(home));
  return out;
}
