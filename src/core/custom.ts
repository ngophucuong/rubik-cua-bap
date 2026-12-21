/**
 * Bài tập tuỳ biến (bố mẹ đặt nhanh): chọn màu tâm trên, màu tâm hướng vào mình, viên nguồn và chỗ nó đang nằm.
 * App chỉ biết các tâm và viên đó, nên lời giải chỉ lo cho viên đó về nhà (các viên khác có thể xê dịch).
 */
import { FACELETS, PIECES, applyAlg, applyMove, centerColor, faceletAt, findPiece, orientCube, parseMove, solvedState, type Color, type CubeState, type FaceName, type Move, type Vec3 } from './cube';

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

export { applyAlg };
