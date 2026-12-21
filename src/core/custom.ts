/**
 * Bài tập tuỳ biến (bố mẹ đặt nhanh): chọn màu tâm trên, màu tâm hướng vào mình, viên nguồn và chỗ nó đang nằm.
 * App chỉ biết các tâm và viên đó, nên lời giải chỉ lo cho viên đó về nhà (các viên khác có thể xê dịch).
 */
import { FACELETS, PIECES, applyAlg, applyMove, centerColor, faceletAt, findPiece, movePerm, orientCube, parseMove, solvedState, type Color, type CubeState, type FaceName, type Move, type Vec3 } from './cube';

/** Khối chuẩn có tâm trên/trước theo màu đã chọn. */
export function baseState(up: Color, front: Color): CubeState {
  return orientCube(solvedState(), up, front).state;
}

/** Ô thuộc loại viên nào: tâm, cạnh hay góc. */
export function kindAt(facelet: number): 'center' | 'edge' | 'corner' {
  const n = FACELETS[facelet].pos.filter((v) => v !== 0).length;
  return n === 1 ? 'center' : n === 2 ? 'edge' : 'corner';
}

const ALL: Move[] = ['R', "R'", 'L', "L'", 'U', "U'", 'D', "D'", 'F', "F'", 'B', "B'"].map(parseMove);
/** Lượt dùng trong lời giải: theo tài liệu, không dùng mặt sau. */
const SOLVE: Move[] = ALL.filter((m) => m.base !== 'B');

const pieceKey = (s: CubeState, colors: Color[]) => {
  const f = findPiece(s, colors)!;
  return colors.map((c) => f.faceletOf.get(c)).join(',');
};

/** Khối có viên `colors` nằm sao cho màu đầu tiên ở ô `facelet`. undefined nếu ô không hợp (tâm, hoặc sai loại viên). */
export function placePiece(base: CubeState, colors: Color[], facelet: number): CubeState | undefined {
  if (kindAt(facelet) !== (colors.length === 2 ? 'edge' : 'corner')) return undefined;
  const ok = (s: CubeState) => findPiece(s, colors)!.faceletOf.get(colors[0]) === facelet;
  let frontier: CubeState[] = [base];
  const seen = new Set([pieceKey(base, colors)]);
  if (ok(base)) return base;
  for (let d = 0; d < 6; d++) {
    const next: CubeState[] = [];
    for (const s of frontier) for (const m of ALL) {
      const t = applyMove(s, m);
      const k = pieceKey(t, colors);
      if (seen.has(k)) continue;
      seen.add(k);
      if (ok(t)) return t;
      next.push(t);
    }
    frontier = next;
  }
  return undefined;
}

/** Ô nhà của viên: mỗi màu nằm cạnh tâm cùng màu. */
export function homeFacelets(s: CubeState, colors: Color[]): Map<Color, number> {
  const faces: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  const normal = (c: Color): Vec3 => FACELETS.find((f) => f.face === faces.find((fc) => centerColor(s, fc) === c) && f.row === 1 && f.col === 1)!.normal;
  const pos = colors.map(normal).reduce((a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]] as Vec3);
  return new Map(colors.map((c) => [c, faceletAt(pos, normal(c))]));
}

export function atHome(s: CubeState, colors: Color[]): boolean {
  const f = findPiece(s, colors)!;
  const hf = homeFacelets(s, colors);
  return colors.every((c) => f.faceletOf.get(c) === hf.get(c));
}

/** Đường ngắn nhất (từng 1/4 vòng, không dùng mặt sau) đưa viên về đúng nhà. */
export function piecePath(s0: CubeState, colors: Color[]): Move[] {
  if (atHome(s0, colors)) return [];
  let frontier: { s: CubeState; path: Move[] }[] = [{ s: s0, path: [] }];
  const seen = new Set([pieceKey(s0, colors)]);
  for (let d = 0; d < 9; d++) {
    const next: typeof frontier = [];
    for (const { s, path } of frontier) for (const m of SOLVE) {
      const t = applyMove(s, m);
      const k = pieceKey(t, colors);
      if (seen.has(k)) continue;
      seen.add(k);
      const p = [...path, m];
      if (atHome(t, colors)) return p;
      next.push({ s: t, path: p });
    }
    frontier = next;
  }
  throw new Error('không tìm được đường');
}

/** 20 viên (8 góc, 12 cạnh) theo màu, với khối có tâm đã chọn. Màu đầu là màu trắng/vàng nếu có. */
export function allPieces(base: CubeState): Color[][] {
  const order: Color[] = ['W', 'Y', 'R', 'O', 'G', 'B'];
  return PIECES.map((p) => p.facelets.map((i) => base[i]).sort((a, b) => order.indexOf(a) - order.indexOf(b)))
    .sort((a, b) => b.length - a.length || a.join().localeCompare(b.join()));
}


/**
 * Đặt viên vào ô đã chạm bằng cách dán thẳng màu (không cần xoay): các viên khác giữ nguyên ở nhà,
 * viên đang nằm ở chỗ đó đổi sang nhà của viên này. Các ô khác vẽ xám nên khối không cần "giải được".
 */
export function synthPlace(base: CubeState, colors: Color[], facelet: number): CubeState | undefined {
  if (kindAt(facelet) !== (colors.length === 2 ? 'edge' : 'corner')) return undefined;
  const slotOf = (i: number) => PIECES.find((p) => p.facelets.includes(i))!;
  const dst = slotOf(facelet);
  const home = findPiece(base, colors)!.piece; // ở khối chuẩn, viên nằm đúng nhà
  const out = [...base];
  const rot = <T,>(arr: T[], k: number): T[] => arr.map((_, j) => arr[(j + k) % arr.length]);
  // màu theo thứ tự ô của nhà (góc: theo chiều kim đồng hồ), bắt đầu từ màu đầu (trắng)
  const hf = home.facelets, hcols = hf.map((i) => base[i]);
  const start = hcols.indexOf(colors[0]);
  const ordered = rot(hcols, start);
  const df = dst.facelets, at = df.indexOf(facelet);
  const dslots = rot(df, at);
  // viên đang ở chỗ đích chuyển về nhà của viên này (giữ thứ tự)
  const displaced = df.map((i) => base[i]);
  if (dst !== home) hf.forEach((i, j) => { out[i] = displaced[j]; });
  dslots.forEach((i, j) => { out[i] = ordered[j]; });
  return out;
}

// --- giữ các viên đã về nhà -------------------------------------------------
const Y: Move = parseMove('y'), YI: Move = parseMove("y'");
const fwd = (m: Move) => movePerm(m);

/** Đường cho viên CẠNH, giữ nguyên các viên trong `keep` (đã ở nhà). Tìm trên vị trí của riêng các viên đó. */
function edgeKeepPath(s0: CubeState, colors: Color[], keep: Color[][]): Move[] | undefined {
  const tracked = [colors, ...keep];
  const pos0 = tracked.flatMap((cs) => { const f = findPiece(s0, cs)!; return cs.map((c) => f.faceletOf.get(c)!); });
  const goalState = (() => { const g: number[] = []; for (const cs of tracked) { const hf = homeFacelets(s0, cs); for (const c of cs) g.push(hf.get(c)!); } return g.join(','); })();
  if (pos0.join(',') === goalState) return [];
  let frontier: { pos: number[]; path: Move[] }[] = [{ pos: pos0, path: [] }];
  const seen = new Set([pos0.join(',')]);
  for (let d = 0; d < 9; d++) {
    const next: typeof frontier = [];
    for (const { pos, path } of frontier) for (const m of SOLVE) {
      const pm = fwd(m);
      const np = pos.map((p) => pm[p]);
      const k = np.join(',');
      if (seen.has(k)) continue;
      seen.add(k);
      const pp = [...path, m];
      if (k === goalState) return pp;
      next.push({ pos: np, path: pp });
    }
    frontier = next;
    if (seen.size > 400000) return undefined;
  }
  return undefined;
}

/** Số lần quay cả khối (y) để chỗ (x,_,z) ra phía trước bên phải. */
function yTo(pos: readonly number[]): number {
  for (let q = 0; q < 4; q++) {
    let x = pos[0], z = pos[2];
    for (let i = 0; i < q; i++) [x, z] = [-z, x];
    if (x === 1 && z === 1) return q;
  }
  return 0;
}
const RDRD = ["R'", "D'", 'R', 'D'].map(parseMove);

/**
 * Viên GÓC trắng (trắng ở trên), giữ cả mặt trên: đưa góc xuống tầng dưới, gạt hàng dưới cho góc nằm ngay dưới nhà,
 * quay cả khối cho nhà ở trên-phải-trước, rồi lặp Phải xuống – Dưới sang trái – Phải lên – Dưới sang phải.
 */
function cornerKeepPath(s0: CubeState, colors: Color[]): Move[] {
  const out: Move[] = [];
  let s = s0;
  const push = (ms: Move[]) => { for (const m of ms) { out.push(m); s = applyMove(s, m); } };
  const ys = (q: number) => Array.from({ length: q }, () => Y);
  for (let guard = 0; guard < 4 && !atHome(s, colors); guard++) {
    const p = findPiece(s, colors)!.piece.pos;
    if (p[1] === 1) { push(ys(yTo(p))); push(RDRD); continue; } // lấy góc ra xuống tầng dưới
    // góc ở tầng dưới: gạt hàng dưới cho góc nằm ngay dưới nhà
    const hp = (() => { const hf = homeFacelets(s, colors); return FACELETS[hf.get(colors[0])!].pos; })();
    for (let k = 0; k < 4; k++) {
      const q = findPiece(s, colors)!.piece.pos;
      if (q[0] === hp[0] && q[2] === hp[2]) break;
      push([parseMove('D')]);
    }
    const hp2 = FACELETS[homeFacelets(s, colors).get(colors[0])!].pos;
    push(ys(yTo(hp2)));
    for (let k = 0; k < 6 && !atHome(s, colors); k++) push(RDRD);
  }
  // gọn: D D D → D', y y y → y'
  const tidy: Move[] = [];
  for (const m of out) {
    const last = tidy[tidy.length - 1], last2 = tidy[tidy.length - 2];
    if (last && last2 && last.base === m.base && last2.base === m.base && m.turns === 1 && last.turns === 1 && last2.turns === 1 && (m.base === 'D' || m.base === 'y')) {
      tidy.splice(-2, 2, { base: m.base, turns: -1 } as Move);
    } else tidy.push(m);
  }
  return tidy;
}

/** Đường cho viên, giữ các viên `keep` đang ở nhà. Không giữ được thì dùng đường ngắn nhất. */
export function solvePiece(s: CubeState, colors: Color[], keep: Color[][] = []): Move[] {
  const k = keep.filter((cs) => cs.join() !== colors.join() && atHome(s, cs));
  if (!k.length || atHome(s, colors)) return piecePath(s, colors);
  if (colors.length === 3 && colors.includes(s[4])) {
    const p = cornerKeepPath(s, colors);
    const end = applyAlg(s, p);
    if (atHome(end, colors) && k.every((cs) => atHome(end, cs))) return p;
  }
  if (colors.length === 2) {
    const p = edgeKeepPath(s, colors, k);
    if (p) return p;
  }
  return piecePath(s, colors);
}

export { applyAlg, YI };
