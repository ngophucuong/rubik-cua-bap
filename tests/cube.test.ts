import { describe, expect, it } from 'vitest';
import {
  CORNERS,
  EDGES,
  FACELETS,
  applyAlg,
  applyMove,
  centerColor,
  invertAlg,
  isSolved,
  orientCube,
  parseAlg,
  randomScramble,
  seededRng,
  solvedState,
  statesEqual,
  type FaceName,
  type Move,
} from '../src/core/cube';
import { validateState } from '../src/core/validate';

const FACE_MOVES: Move[] = (['U', 'R', 'F', 'D', 'L', 'B'] as FaceName[]).flatMap((b) => [
  { base: b, turns: 1 as const },
  { base: b, turns: -1 as const },
]);

describe('12 phép xoay cơ bản', () => {
  const S = solvedState();
  it.each(FACE_MOVES.map((m) => [m.base + (m.turns === -1 ? "'" : ''), m] as const))('%s xoay 4 lần trở về ban đầu', (_n, m) => {
    let s = S;
    for (let i = 0; i < 4; i++) s = applyMove(s, m);
    expect(statesEqual(s, S)).toBe(true);
    expect(statesEqual(applyMove(S, m), S)).toBe(false);
  });
  it.each(FACE_MOVES.map((m) => [m.base, m] as const))('%s thuận rồi ngược trở về ban đầu', (_n, m) => {
    const sc = applyAlg(S, randomScramble(15, seededRng(7)));
    expect(statesEqual(applyAlg(sc, [m, { ...m, turns: (-m.turns) as 1 | -1 }]), sc)).toBe(true);
  });
  it('mỗi phép xoay mặt di chuyển đúng 20 ô và không chạm tâm', () => {
    const S2 = FACELETS.map((f) => f.index);
    for (const m of FACE_MOVES) {
      // dùng màu giả là chỉ số để đếm số ô đổi chỗ
      const moved = applyMove(S2 as never, m) as unknown as number[];
      const changed = moved.filter((v, i) => v !== i).length;
      expect(changed).toBe(20);
      for (let f = 0; f < 6; f++) expect(moved[f * 9 + 4]).toBe(f * 9 + 4);
    }
  });
});

describe('Chiều xoay khớp với cách cầm thật (nhìn từ trước, trắng trên, xanh lá trước, đỏ phải)', () => {
  const S = solvedState();
  // Mỗi mục: phép xoay, ô (mặt, chỉ số) nhận màu từ mặt nào
  const cases: [string, FaceName, number, FaceName][] = [
    ['R', 'U', 2, 'F'], // R: cột phải mặt trước đi LÊN mặt trên
    ["R'", 'U', 2, 'B'], // R': cột phải đi xuống, mặt trên nhận màu từ mặt sau
    ['L', 'F', 0, 'U'], // L: cột trái mặt trên đi XUỐNG mặt trước
    ["L'", 'F', 0, 'D'],
    ['U', 'F', 0, 'R'], // U: tầng trên quay sang TRÁI (mặt trước nhận màu từ mặt phải)
    ["U'", 'F', 0, 'L'],
    ['D', 'F', 6, 'L'], // D: tầng dưới quay sang PHẢI
    ["D'", 'F', 6, 'R'],
    ['F', 'R', 0, 'U'], // F: mặt trước quay theo kim đồng hồ: hàng dưới mặt trên sang mặt phải
    ["F'", 'L', 2, 'U'],
    ['B', 'L', 0, 'U'], // B: nhìn từ sau theo kim đồng hồ: hàng trên mặt U sang mặt trái
    ["B'", 'R', 2, 'U'],
  ];
  it.each(cases)('%s', (alg, face, idx, fromFace) => {
    const t = applyAlg(S, alg);
    const fi = ['U', 'R', 'F', 'D', 'L', 'B'].indexOf(face) * 9 + idx;
    expect(t[fi]).toBe(centerColor(S, fromFace));
  });
});

describe('Công thức đã biết', () => {
  const S = solvedState();
  it('(R U R\' U\') x6 = đồng nhất', () => {
    expect(isSolved(applyAlg(S, "R U R' U' ".repeat(6)))).toBe(true);
  });
  it('superflip có 12 cạnh lật, vẫn hợp lệ', () => {
    const sf = applyAlg(S, "U R2 F B R B2 R U2 L B2 R U' D' R2 F R' L B2 U2 F2");
    expect(validateState(sf).ok).toBe(true);
    expect(EDGES.every((p) => p.facelets.every((i) => sf[i] !== centerColor(sf, FACELETS[i].face)))).toBe(true);
  });
  it('xáo rồi xoay ngược chuỗi về đã giải', () => {
    for (let k = 0; k < 50; k++) {
      const sc = randomScramble(25, seededRng(k));
      expect(isSolved(applyAlg(applyAlg(S, sc), invertAlg(sc)))).toBe(true);
    }
  });
  it('xoay cả khối không làm thay đổi tính "đã giải"', () => {
    for (const r of ['x', 'y', 'z', "x'", 'y2', 'z2']) expect(isSolved(applyAlg(S, r))).toBe(true);
  });
  it('orientCube đặt đúng tâm trên/trước', () => {
    const t = applyAlg(S, "x y'");
    const o = orientCube(t, 'W', 'R');
    expect(centerColor(o.state, 'U')).toBe('W');
    expect(centerColor(o.state, 'F')).toBe('R');
  });
});

describe('Kiểm tra hợp lệ', () => {
  const S = solvedState();
  it('khối đã giải và khối xáo trộn hợp lệ', () => {
    expect(validateState(S).ok).toBe(true);
    for (let k = 0; k < 100; k++) expect(validateState(applyAlg(S, randomScramble(30, seededRng(100 + k)))).ok).toBe(true);
  });
  it('phát hiện sai số ô màu', () => {
    const t = [...S];
    t[0] = 'R';
    const r = validateState(t);
    expect(r.ok).toBe(false);
    expect(r.issues[0].kind).toBe('input');
  });
  it('phát hiện góc bị xoắn', () => {
    const t = [...S];
    const c = CORNERS[0].facelets;
    [t[c[0]], t[c[1]], t[c[2]]] = [S[c[1]], S[c[2]], S[c[0]]];
    const r = validateState(t);
    expect(r.ok).toBe(false);
    expect(r.issues.some((i) => i.code === 'twist')).toBe(true);
  });
  it('phát hiện cạnh bị lật', () => {
    const t = [...S];
    const e = EDGES[0].facelets;
    [t[e[0]], t[e[1]]] = [S[e[1]], S[e[0]]];
    const r = validateState(t);
    expect(r.issues.some((i) => i.code === 'flip')).toBe(true);
  });
  it('phát hiện chẵn lẻ (đổi chỗ 2 cạnh)', () => {
    const t = [...S];
    const a = EDGES[0].facelets;
    const b = EDGES.find((p) => p.facelets.every((i) => !a.includes(i)) && FACELETS[p.facelets[0]].face === FACELETS[a[0]].face)!.facelets;
    for (let k = 0; k < 2; k++) [t[a[k]], t[b[k]]] = [S[b[k]], S[a[k]]];
    const r = validateState(t);
    expect(r.issues.some((i) => i.code === 'parity')).toBe(true);
  });
  it('phép xoay giữ nguyên tổng hướng góc/cạnh trên nhiều khối ngẫu nhiên (định nghĩa hướng đúng)', () => {
    let s = S;
    for (const m of parseAlg("F B' R L' U D' F2 R B")) {
      s = applyMove(s, m);
      expect(validateState(s).ok).toBe(true);
    }
  });
});
