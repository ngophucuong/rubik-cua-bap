/**
 * Bài tập tuỳ biến cho các phần sau mặt đầu tiên (anh Cường 22/12: "thiết kế tương tự để giải dần 6 mặt").
 * Cầm như tài liệu: mặt đã xong ở DƯỚI, mặt đối diện (thường là vàng) ở TRÊN.
 *  - Bài 3 tầng giữa: chạm ô sai ở tầng giữa, chạm viên cần đưa → đường theo thần chú sang trái/sang phải của tài liệu.
 *  - Bài 4–7 mặt trên: bé chạm hình mặt trên giống khối đang cầm (cánh nào vàng, màu cạnh, góc nào, vàng quay đâu)
 *    → app dựng khối khớp đúng những gì đã chạm và chỉ thần chú theo tài liệu (planStage).
 */
import { FACELETS, applyMove, findPiece, movePerm, parseAlg, pieceAt, type Color, type CubeState, type Move, type Vec3 } from './cube';
import { ALGS, STAGE_GOAL, planStage, type StageId } from './solver';
import { atHome, homeFacelets } from './custom';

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
    for (const step of p.steps) for (const m of quarter(step.moves)) { moves.push(m); says.push(step.say); }
    t = p.end;
  }
  return { moves, says };
}
/** Lượt ×2 tách thành 2 lượt 1/4 (bàn phím của bé chỉ có lượt 1/4; giữ nguyên Lật cả khối). */
export const quarter = (ms: Move[]): Move[] => ms.flatMap((m) => (m.turns === 2 && m.base !== 'z' ? [{ ...m, turns: 1 } as Move, { ...m, turns: 1 } as Move] : [m]));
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

// ---------------------------------------------------------------------------
// Bài 1–2 theo "Sổ mẹo giải Rubik theo tầng" (anh Cường 23/12): lật cho mặt đầu tiên xuống dưới,
// đưa viên về VỊ TRÍ CHUẨN rồi làm công thức.
// ---------------------------------------------------------------------------
const Z2: Move = { base: 'z', turns: 2 } as Move;
const SOLVE_NB: Move[] = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'"].map((a) => M(a));
const RH = parseAlg(ALGS.sexy);

/** Tìm đường ngắn nhất (theo vị trí riêng các viên theo dõi) tới khi goal(vị trí) đúng. */
function trackSearch(s: CubeState, tracked: Color[][], goal: (pos: number[]) => boolean, maxD = 7): Move[] | undefined {
  const pos0 = tracked.flatMap((cs) => { const f = findPiece(s, cs)!; return cs.map((c) => f.faceletOf.get(c)!); });
  if (goal(pos0)) return [];
  let frontier: { pos: number[]; path: Move[] }[] = [{ pos: pos0, path: [] }];
  const seen = new Set([pos0.join(',')]);
  for (let d = 0; d < maxD; d++) {
    const next: typeof frontier = [];
    for (const { pos, path } of frontier) for (const m of SOLVE_NB) {
      const pm = movePerm(m);
      const np = pos.map((p) => pm[p]);
      const k = np.join(',');
      if (seen.has(k)) continue;
      seen.add(k);
      const pp = [...path, m];
      if (goal(np)) return pp;
      next.push({ pos: np, path: pp });
    }
    frontier = next;
    if (seen.size > 300000) return undefined;
  }
  return undefined;
}

/**
 * Bài 1 (chữ thập): lật cả khối cho mặt đầu tiên xuống dưới. Quay cả khối cho nhà ra phía trước.
 * Đưa viên lên tầng trên thành "cánh hoa": màu mặt đầu nhìn lên, màu hông nằm ngay trên tâm cùng màu (vị trí chuẩn).
 * Rồi xoay mặt trước 2 lần. Các cạnh đã về nhà (keep) không bị đụng.
 */
export function edgeMeoPath(s0: CubeState, colors: Color[], keep: Color[][] = []): Move[] | undefined {
  if (atHome(s0, colors)) return [];
  let s = s0;
  const out: Move[] = [];
  const push = (ms: Move[]) => { for (const m of ms) { out.push(m); s = applyMove(s, m); } };
  if (s[31] !== colors[0]) push([Z2]);
  if (atHome(s, colors)) return out;
  const kept = keep.filter((cs) => cs.join() !== colors.join() && atHome(s, cs));
  // quay cả khối cho nhà (giữa tâm dưới và tâm màu hông) ra phía trước
  for (let j = 0; j < 4 && s[22] !== colors[1]; j++) push([M('y')]);
  const keepHome = kept.map((cs) => { const hf = homeFacelets(s, cs); return cs.map((c) => hf.get(c)!); });
  // vị trí chuẩn: màu đầu ở ô 7 (mặt trên, sát mặt trước), màu hông ở ô 19 (mặt trước, hàng trên)
  const goal = (pos: number[]) => pos[0] === 7 && pos[1] === 19 && keepHome.every((hf, i) => hf.every((f, k) => pos[2 + i * 2 + k] === f));
  const p = trackSearch(s, [colors, ...kept], goal);
  if (!p) return undefined;
  push(p);
  push([M('F'), M('F')]);
  return atHome(s, colors) && kept.every((cs) => atHome(s, cs)) ? out : undefined;
}

/**
 * Bài 2 (góc): lật cả khối cho mặt đầu tiên xuống dưới. Góc kẹt ở tầng dưới: quay cả khối cho nó ra trước-phải,
 * làm thần chú 1 lần để lấy lên. Góc ở tầng trên: quay cả khối cho nhà ra trước-phải, gạt hàng trên cho góc nằm
 * ngay trên nhà (vị trí chuẩn), rồi lặp thần chú số 1 đến khi góc vào nhà (1, 3 hoặc 5 lần).
 */
export function cornerMeoPath(s0: CubeState, colors: Color[]): Move[] {
  let s = s0;
  const out: Move[] = [];
  const push = (ms: Move[]) => { for (const m of ms) { out.push(m); s = applyMove(s, m); } };
  if (atHome(s, colors)) return out;
  if (s[31] !== colors[0]) push([Z2]);
  const at = (p: readonly number[], x: number, y: number, z: number) => p[0] === x && p[1] === y && p[2] === z;
  for (let guard = 0; guard < 3 && !atHome(s, colors); guard++) {
    const p = findPiece(s, colors)!.piece.pos;
    if (p[1] === -1) {
      let j = 0;
      for (; j < 4; j++) if (at(findPiece(run(s, yq(j)), colors)!.piece.pos, 1, -1, 1)) break;
      push([...yq(j), ...RH]);
      continue;
    }
    let j = 0;
    for (; j < 4; j++) { const t = run(s, yq(j)); const hf = homeFacelets(t, colors); if (at(FACELETS[hf.get(colors[0])!].pos, 1, -1, 1)) break; }
    push(yq(j));
    let k = 0;
    for (; k < 4; k++) if (at(findPiece(run(s, uq(k)), colors)!.piece.pos, 1, 1, 1)) break;
    push(uq(k));
    for (let n = 0; n < 6 && !atHome(s, colors); n++) push(RH);
  }
  return tidyY(out);
}

// ---------------------------------------------------------------------------
// Đánh dấu thần chú trên đường đi (anh Cường 23/12: "chỗ nào dùng thần chú thì đánh dấu")
// ---------------------------------------------------------------------------
export const SPELLS: { name: string; alg: string }[] = [
  { name: 'Thần chú sang phải', alg: ALGS.middleRight },
  { name: 'Thần chú sang trái', alg: ALGS.middleLeft },
  { name: 'Thần chú số 5', alg: ALGS.edges5 },
  { name: 'Thần chú số 6', alg: ALGS.corners6 },
  { name: 'Thần chú số 4', alg: ALGS.yellowCross },
  { name: 'Thần chú số 1', alg: ALGS.sexy },
  { name: 'Thần chú tay trái', alg: "F' U' F U" },
  { name: 'Thần chú số 7', alg: "R' D' R D" },
];
const mkey = (m: Move) => `${m.base}${m.turns}`;
/** Mỗi lượt thuộc thần chú nào (tên, lượt thứ mấy trong thần chú, dài bao nhiêu). */
export function spellTags(moves: Move[]): ({ name: string; i: number; n: number } | undefined)[] {
  const out: ({ name: string; i: number; n: number } | undefined)[] = moves.map(() => undefined);
  const pats = SPELLS.map((sp) => ({ name: sp.name, keys: quarter(parseAlg(sp.alg)).map(mkey) }));
  for (let i = 0; i < moves.length;) {
    const hit = pats.find((p) => p.keys.every((k, j) => moves[i + j] && mkey(moves[i + j]) === k));
    if (!hit) { i++; continue; }
    hit.keys.forEach((_, j) => { out[i + j] = { name: hit.name, i: j, n: hit.keys.length }; });
    i += hit.keys.length;
  }
  return out;
}
