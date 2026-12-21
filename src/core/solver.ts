/**
 * Bộ giải Beginner Layer-by-Layer (LBL) 7 chặng — PRD mục 6 và 11.
 *
 * Nguyên tắc:
 *  - Mọi chuỗi xoay đều được MÔ PHỎNG lại trên trạng thái và kiểm tra mục tiêu
 *    trước khi trả về (assertGoal). Không có chuỗi "đoán".
 *  - Không bao giờ phá phần đã hoàn thành ở cuối mỗi bước (giữ nguyên các viên đã đúng).
 *  - Giữ hướng cầm cố định: chỉ dùng xoay mặt; xoay cả khối duy nhất là "lật" (z2)
 *    trước chặng 3 để mặt vàng lên trên, mặt trước giữ nguyên màu.
 *
 * Quy ước cầm:
 *  - Chặng 1–2: trắng ở TRÊN.
 *  - Chặng 3–7: lật lại, vàng ở TRÊN (trắng ở dưới).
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
  { id: 5, name: 'Hoàn thành mặt vàng', short: 'Mặt vàng' },
  { id: 6, name: 'Đưa góc về đúng chỗ', short: 'Góc đúng chỗ' },
  { id: 7, name: 'Đưa cạnh về đúng chỗ', short: 'Hoàn thành' },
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
export function cornersPlaced(s: CubeState) {
  return yellowFaceDone(s) && yellowCorners(s).every((c) => pieceHome(s, c));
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
  5: yellowFaceDone,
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

export type StepKind = 'flip' | 'piece' | 'shape' | 'turn-top' | 'alg';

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

function planStage2(s0: CubeState): StagePlan {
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

export const ALGS = {
  middleRight: "U R U' R' U' F' U F",
  middleLeft: "U' L' U L U F U' F'",
  yellowCross: "F R U R' U' F'",
  sune: "R U R' U R U2 R'",
  cornerCycle: "R' F R' B2 R F' R' B2 R2",
  edgeCycleA: "R U' R U R U R U' R' U' R2",
  edgeCycleB: "R2 U R U R' U' R' U' R' U R'",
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
  if (n === 11) return [4, 4, 3];
  return [];
}

function planStage3(s0: CubeState): StagePlan {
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
  if (stage === 1 && level === 'basic') return tidy(planStage1Basic(s));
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
      return planLL(4, s, [{ name: 'cross', alg: ALGS.yellowCross }], yellowCrossDone, middleDone, 'Làm phép "chữ thập vàng" nhé!', 'shape');
    case 5:
      return planLL(5, s, [{ name: 'sune', alg: ALGS.sune }], yellowFaceDone, yellowCrossDone, 'Làm phép "cá vàng" để lật góc vàng lên nhé!', 'shape');
    case 6:
      return planLL(6, s, [{ name: 'corner', alg: ALGS.cornerCycle }], cornersPlaced, yellowFaceDone, 'Làm phép "đổi góc" nhé!', 'alg', 6);
    case 7:
      return planLL(
        7,
        s,
        [
          { name: 'edgeA', alg: ALGS.edgeCycleA },
          { name: 'edgeB', alg: ALGS.edgeCycleB },
        ],
        allDone,
        cornersPlaced,
        'Làm phép "đổi cạnh" nhé!',
        'alg',
        5,
      );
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
  const plan = planStage(2, s);
  const st = plan.steps.find((x) => x.target && x.target.join('') === corner.join(''));
  if (st && plan.steps[0] === st) return st.moves;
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
