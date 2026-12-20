/**
 * Lõi trạng thái Rubik 3x3 — mô hình 54 ô màu (facelet).
 *
 * MỌI phép xoay được sinh ra từ HÌNH HỌC 3D (vị trí + pháp tuyến của từng ô
 * quay quanh trục), không gõ tay bảng hoán vị. Mô hình 3D, animation và mũi tên
 * dùng CHUNG định nghĩa trục/góc này (xem moveAxisAngle), nên logic và hình
 * ảnh không thể lệch nhau.
 *
 * Hệ tọa độ (nhìn Rubik từ phía trước):
 *   +x = bên phải (R), +y = trên (U), +z = về phía người nhìn (F).
 *
 * Ký hiệu xoay chuẩn: R L U D F B, thêm ' = ngược chiều, 2 = hai lần.
 * Chiều "thuận" = theo chiều kim đồng hồ khi nhìn thẳng vào mặt đó từ bên ngoài.
 * Xoay cả khối: x (như R), y (như U), z (như F).
 */

export type Vec3 = readonly [number, number, number];
export type FaceName = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';
export const FACES: FaceName[] = ['U', 'R', 'F', 'D', 'L', 'B'];

/** Màu: W trắng, Y vàng, R đỏ, O cam, G xanh lá, B xanh dương. */
export type Color = 'W' | 'Y' | 'R' | 'O' | 'G' | 'B';
export const COLORS: Color[] = ['W', 'Y', 'R', 'O', 'G', 'B'];

interface FaceFrame {
  n: Vec3; // pháp tuyến hướng ra ngoài
  r: Vec3; // hướng "sang phải" khi nhìn mặt đó (ô cột 0 → cột 2)
  d: Vec3; // hướng "xuống" khi nhìn mặt đó (hàng 0 → hàng 2)
}

/**
 * Cách đánh số ô (giống Kociemba): mỗi mặt 9 ô, đọc từ trái sang phải,
 * từ trên xuống dưới khi nhìn thẳng vào mặt.
 *  U: nhìn từ trên, mặt F ở dưới.   D: nhìn từ dưới, mặt F ở trên.
 *  F, R, B, L: nhìn ngang, mặt U ở trên.
 * Chỉ số = faceIndex*9 + hàng*3 + cột, faceIndex theo FACES (U R F D L B).
 */
export const FACE_FRAMES: Record<FaceName, FaceFrame> = {
  U: { n: [0, 1, 0], r: [1, 0, 0], d: [0, 0, 1] },
  R: { n: [1, 0, 0], r: [0, 0, -1], d: [0, -1, 0] },
  F: { n: [0, 0, 1], r: [1, 0, 0], d: [0, -1, 0] },
  D: { n: [0, -1, 0], r: [1, 0, 0], d: [0, 0, -1] },
  L: { n: [-1, 0, 0], r: [0, 0, 1], d: [0, -1, 0] },
  B: { n: [0, 0, -1], r: [-1, 0, 0], d: [0, -1, 0] },
};

export interface Facelet {
  index: number;
  face: FaceName;
  row: number;
  col: number;
  pos: Vec3; // vị trí viên nhỏ (cubie) chứa ô này, mỗi thành phần ∈ {-1,0,1}
  normal: Vec3; // hướng ô màu nhìn ra
}

const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a: Vec3, k: number): Vec3 => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const eq = (a: Vec3, b: Vec3) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
const key = (p: Vec3, n: Vec3) => `${p.join(',')}|${n.join(',')}`;

export const FACELETS: Facelet[] = [];
for (let f = 0; f < 6; f++) {
  const face = FACES[f];
  const { n, r, d } = FACE_FRAMES[face];
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const pos = add(add(n, mul(r, col - 1)), mul(d, row - 1));
      FACELETS.push({ index: f * 9 + row * 3 + col, face, row, col, pos, normal: n });
    }
  }
}
const FACELET_BY_KEY = new Map<string, number>();
for (const fl of FACELETS) FACELET_BY_KEY.set(key(fl.pos, fl.normal), fl.index);
export function faceletAt(pos: Vec3, normal: Vec3): number {
  const i = FACELET_BY_KEY.get(key(pos, normal));
  if (i === undefined) throw new Error(`Không có ô tại ${key(pos, normal)}`);
  return i;
}
export const centerIndex = (face: FaceName) => FACES.indexOf(face) * 9 + 4;

/** Quay vector nguyên quanh trục toạ độ (axis = 0 x,1 y,2 z) một số lần 90° (dương = ngược chiều kim đồng hồ theo quy tắc bàn tay phải). */
export function rotateVec(v: Vec3, axis: 0 | 1 | 2, quarter: number): Vec3 {
  let q = ((quarter % 4) + 4) % 4;
  let [x, y, z] = v;
  while (q-- > 0) {
    if (axis === 0) [y, z] = [-z, y];
    else if (axis === 1) [z, x] = [-x, z];
    else [x, y] = [-y, x];
  }
  return [x + 0, y + 0, z + 0];
}

// ---------------------------------------------------------------------------
// Phép xoay
// ---------------------------------------------------------------------------

export type MoveBase = FaceName | 'x' | 'y' | 'z';
export interface Move {
  base: MoveBase;
  /** 1 = thuận, -1 = ngược ('), 2 = hai lần */
  turns: 1 | -1 | 2;
}

/**
 * Trục quay, tầng bị ảnh hưởng và góc quay (radian, theo quy tắc bàn tay phải)
 * của một phép xoay. ĐÂY LÀ NGUỒN DUY NHẤT về chiều quay: logic, 3D,
 * animation và mũi tên đều đọc từ đây.
 */
export interface MoveGeometry {
  axis: 0 | 1 | 2;
  axisVec: Vec3; // vector đơn vị trục quay (theo hướng pháp tuyến của mặt)
  /** Các toạ độ (dọc trục axisVec) của tầng bị quay; khối = [-1,0,1] */
  layers: number[];
  /** số lần 90° quanh axisVec theo quy tắc bàn tay phải (dương = ngược kim đồng hồ khi nhìn từ đầu mũi trục) */
  quarter: number;
  angle: number;
}

const BASE_AXIS: Record<MoveBase, { axis: 0 | 1 | 2; sign: 1 | -1; layers: number[] }> = {
  R: { axis: 0, sign: 1, layers: [1] },
  L: { axis: 0, sign: -1, layers: [1] },
  U: { axis: 1, sign: 1, layers: [1] },
  D: { axis: 1, sign: -1, layers: [1] },
  F: { axis: 2, sign: 1, layers: [1] },
  B: { axis: 2, sign: -1, layers: [1] },
  x: { axis: 0, sign: 1, layers: [-1, 0, 1] },
  y: { axis: 1, sign: 1, layers: [-1, 0, 1] },
  z: { axis: 2, sign: 1, layers: [-1, 0, 1] },
};

export function moveGeometry(m: Move): MoveGeometry {
  const b = BASE_AXIS[m.base];
  const axisVec: Vec3 = [0, 0, 0].map((_, i) => (i === b.axis ? b.sign : 0)) as unknown as Vec3;
  // Thuận chiều kim đồng hồ nhìn từ ngoài mặt = quay -90° quanh pháp tuyến hướng ra.
  const quarter = m.turns === 2 ? -2 : -m.turns;
  return { axis: b.axis, axisVec, layers: b.layers, quarter, angle: (quarter * Math.PI) / 2 };
}

/** Quay quanh axisVec (có dấu) = quay quanh trục toạ độ với số lần nhân dấu. */
export function rotateAboutMoveAxis(v: Vec3, g: MoveGeometry): Vec3 {
  const sign = g.axisVec[g.axis];
  return rotateVec(v, g.axis, g.quarter * sign);
}

export function inLayer(pos: Vec3, g: MoveGeometry): boolean {
  return g.layers.includes(dot(pos, g.axisVec));
}

/** perm[src] = dest: ô màu ở vị trí src sau phép xoay nằm ở dest. */
function buildPerm(m: Move): Int8Array {
  const g = moveGeometry(m);
  const perm = new Int8Array(54);
  for (const fl of FACELETS) {
    if (inLayer(fl.pos, g)) {
      perm[fl.index] = faceletAt(rotateAboutMoveAxis(fl.pos, g), rotateAboutMoveAxis(fl.normal, g));
    } else perm[fl.index] = fl.index;
  }
  return perm;
}

const PERM_CACHE = new Map<string, Int8Array>();
export function movePerm(m: Move): Int8Array {
  const k = moveToString(m);
  let p = PERM_CACHE.get(k);
  if (!p) PERM_CACHE.set(k, (p = buildPerm(m)));
  return p;
}

export function moveToString(m: Move): string {
  return m.base + (m.turns === -1 ? "'" : m.turns === 2 ? '2' : '');
}

export function parseMove(s: string): Move {
  const t = s.trim();
  const base = t[0] as MoveBase;
  if (!(base in BASE_AXIS)) throw new Error(`Phép xoay không hợp lệ: ${s}`);
  const suf = t.slice(1);
  const turns = suf === '' ? 1 : suf === "'" || suf === '’' ? -1 : suf === '2' || suf === "2'" ? 2 : NaN;
  if (Number.isNaN(turns)) throw new Error(`Phép xoay không hợp lệ: ${s}`);
  return { base, turns: turns as 1 | -1 | 2 };
}

export function parseAlg(s: string): Move[] {
  return s
    .replace(/[()]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map(parseMove);
}
export const algToString = (ms: Move[]) => ms.map(moveToString).join(' ');
export const invertMove = (m: Move): Move => ({ base: m.base, turns: m.turns === 2 ? 2 : (-m.turns as 1 | -1) });
export const invertAlg = (ms: Move[]) => ms.slice().reverse().map(invertMove);

// ---------------------------------------------------------------------------
// Trạng thái
// ---------------------------------------------------------------------------

/** Trạng thái = 54 màu theo thứ tự FACELETS. Bất biến (mỗi phép xoay tạo mảng mới). */
export type CubeState = readonly Color[];

export const SOLVED_SCHEME: Record<FaceName, Color> = { U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' };

export function solvedState(scheme: Record<FaceName, Color> = SOLVED_SCHEME): CubeState {
  return FACELETS.map((f) => scheme[f.face]);
}

export function applyMove(s: CubeState, m: Move): CubeState {
  const perm = movePerm(m);
  const out = new Array<Color>(54);
  for (let i = 0; i < 54; i++) out[perm[i]] = s[i];
  return out;
}

export function applyAlg(s: CubeState, ms: Move[] | string): CubeState {
  const list = typeof ms === 'string' ? parseAlg(ms) : ms;
  return list.reduce(applyMove, s);
}

export const stateKey = (s: CubeState) => s.join('');
export const statesEqual = (a: CubeState, b: CubeState) => stateKey(a) === stateKey(b);

export function centerColor(s: CubeState, face: FaceName): Color {
  return s[centerIndex(face)];
}

export function isSolved(s: CubeState): boolean {
  for (let f = 0; f < 6; f++) {
    const c = s[f * 9 + 4];
    for (let i = 0; i < 9; i++) if (s[f * 9 + i] !== c) return false;
  }
  return true;
}

/** Mặt đang có tâm màu c. */
export function faceOfCenter(s: CubeState, c: Color): FaceName | undefined {
  return FACES.find((f) => centerColor(s, f) === c);
}

/**
 * Xoay cả khối để tâm `up` ở trên và tâm `front` ở trước.
 * Trả về chuỗi xoay cả khối đã dùng và trạng thái mới.
 */
export function orientCube(s: CubeState, up: Color, front: Color): { state: CubeState; rotation: Move[] } {
  const rots = ['', 'x', 'x2', "x'", 'z', "z'"]; // đưa màu up lên trên
  const ys = ['', 'y', 'y2', "y'"];
  for (const r of rots) {
    for (const y of ys) {
      const alg = parseAlg(`${r} ${y}`);
      const t = applyAlg(s, alg);
      if (centerColor(t, 'U') === up && centerColor(t, 'F') === front) return { state: t, rotation: alg };
    }
  }
  throw new Error('Không thể đặt hướng: màu trên và màu trước không kề nhau');
}

// ---------------------------------------------------------------------------
// Viên cạnh / viên góc
// ---------------------------------------------------------------------------

export interface Piece {
  kind: 'edge' | 'corner';
  pos: Vec3;
  /** chỉ số các ô của viên; với góc theo thứ tự theo chiều kim đồng hồ, bắt đầu từ ô mặt U/D */
  facelets: number[];
}

function cw(pos: Vec3, normals: Vec3[]): Vec3[] {
  // normals[0] là mặt U/D. Nhìn từ ngoài vào góc (dọc theo pos), thứ tự n0→n1→n2
  // theo chiều kim đồng hồ ⇔ (n0 × n1)·pos < 0 (quy tắc bàn tay phải).
  const [a, b, c] = normals;
  const cross: Vec3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  return dot(cross, pos) < 0 ? [a, b, c] : [a, c, b];
}

export const PIECES: Piece[] = (() => {
  const out: Piece[] = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const pos: Vec3 = [x, y, z];
        const nz = [x, y, z].filter((v) => v !== 0).length;
        if (nz < 2) continue;
        const normals: Vec3[] = [];
        if (y) normals.push([0, y, 0]);
        if (x) normals.push([x, 0, 0]);
        if (z) normals.push([0, 0, z]);
        if (nz === 3) {
          const ord = cw(pos, normals);
          out.push({ kind: 'corner', pos, facelets: ord.map((n) => faceletAt(pos, n)) });
        } else {
          // cạnh: ô "chính" là ô thuộc mặt U/D; với cạnh tầng giữa là ô thuộc F/B
          const ord = y ? normals : z ? [normals.find((n) => n[2] !== 0)!, normals.find((n) => n[0] !== 0)!] : normals;
          out.push({ kind: 'edge', pos, facelets: ord.map((n) => faceletAt(pos, n)) });
        }
      }
  return out;
})();
export const EDGES = PIECES.filter((p) => p.kind === 'edge');
export const CORNERS = PIECES.filter((p) => p.kind === 'corner');

export function pieceAt(pos: Vec3): Piece {
  const p = PIECES.find((q) => eq(q.pos, pos));
  if (!p) throw new Error('Không có viên tại ' + pos.join(','));
  return p;
}

/** Tìm viên (cạnh/góc) mang đúng tập màu. Trả về vị trí và các ô tương ứng với từng màu. */
export function findPiece(s: CubeState, colors: Color[]): { piece: Piece; faceletOf: Map<Color, number> } | undefined {
  const want = [...colors].sort().join('');
  for (const p of colors.length === 2 ? EDGES : CORNERS) {
    const cs = p.facelets.map((i) => s[i]);
    if ([...cs].sort().join('') === want) {
      const m = new Map<Color, number>();
      p.facelets.forEach((i) => m.set(s[i], i));
      return { piece: p, faceletOf: m };
    }
  }
  return undefined;
}

/** Màu tâm của các mặt mà viên tại vị trí này chạm vào (theo thứ tự facelets của viên). */
export function homeColors(s: CubeState, p: Piece): Color[] {
  return p.facelets.map((i) => s[centerIndex(FACELETS[i].face)]);
}

/** Viên tại vị trí p đã đúng chỗ và đúng hướng (so với các tâm hiện tại). */
export function pieceSolved(s: CubeState, p: Piece): boolean {
  return p.facelets.every((i) => s[i] === s[centerIndex(FACELETS[i].face)]);
}

// ---------------------------------------------------------------------------
// Xáo trộn
// ---------------------------------------------------------------------------

export function randomScramble(len = 20, rng: () => number = Math.random): Move[] {
  const out: Move[] = [];
  const axisOf: Record<string, number> = { R: 0, L: 0, U: 1, D: 1, F: 2, B: 2 };
  while (out.length < len) {
    const base = FACES[Math.floor(rng() * 6)];
    const last = out[out.length - 1];
    const prev = out[out.length - 2];
    if (last && last.base === base) continue;
    if (last && prev && axisOf[last.base] === axisOf[base] && axisOf[prev.base] === axisOf[base]) continue;
    const turns = ([1, -1, 2] as const)[Math.floor(rng() * 3)];
    out.push({ base, turns });
  }
  return out;
}

/** Bộ sinh số ngẫu nhiên có hạt giống (dùng cho kiểm thử lặp lại được). */
export function seededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
