import { describe, expect, it } from 'vitest';
import { applyAlg, applyMove, parseAlg, solvedState, type Color, type CubeState, type Move } from '../src/core/cube';
import { cornerPath, crossEdgePaths, crossEdges, pieceHome, planCrossWhiteUp, whiteCorners } from '../src/core/solver';
import { makeHinter, type PathFor } from '../src/core/virtual';

function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}
const ALL = parseAlg("U U' D D' R R' L L' F F' B B'");

/** mô phỏng bé: bấm vài lượt lung tung rồi luôn bấm lượt gợi ý */
function play(start: CubeState, target: Color[], group: Color[][], pathFor: PathFor, wrong: Move[]) {
  const hz = makeHinter(start, target, group, pathFor);
  expect(hz.best).toBeGreaterThan(0);
  let s = start;
  const hist: Move[] = [];
  for (const m of wrong) { s = applyMove(s, m); hist.push(m); }
  for (let n = 0; n < 80; n++) {
    if (hz.won(s)) return n;
    const m = hz.hint(s, hist);
    if (!m) return -1;
    s = applyMove(s, m);
    hist.push(m);
  }
  return -1;
}

describe('Rubik ảo: đi theo gợi ý luôn đưa bạn về nhà và giữ các bạn đã về', () => {
  it('chữ thập trắng', () => {
    const r = rng(3);
    for (let k = 0; k < 50; k++) {
      const s = applyAlg(solvedState(), Array.from({ length: 12 }, () => ALL[Math.floor(r() * ALL.length)]));
      const edges = crossEdges(s);
      for (const e of edges.filter((p) => !pieceHome(s, p))) {
        const pf: PathFor = (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? [];
        expect(play(s, e, edges, pf, [])).toBeGreaterThanOrEqual(0);
        expect(play(s, e, edges, pf, Array.from({ length: 3 }, () => ALL[Math.floor(r() * ALL.length)]))).toBeGreaterThanOrEqual(0);
      }
    }
  });
  it('mặt trắng (góc)', () => {
    const r = rng(5);
    for (let k = 0; k < 40; k++) {
      let s = applyAlg(solvedState(), Array.from({ length: 12 }, () => ALL[Math.floor(r() * ALL.length)]));
      for (const st of planCrossWhiteUp(s).steps) s = applyAlg(s, st.moves);
      const cs = whiteCorners(s);
      for (const c of cs.filter((p) => !pieceHome(s, p))) {
        const g = [...cs, ...crossEdges(s)];
        expect(play(s, c, g, cornerPath, [])).toBeGreaterThanOrEqual(0);
        expect(play(s, c, g, cornerPath, Array.from({ length: 3 }, () => ALL[Math.floor(r() * ALL.length)]))).toBeGreaterThanOrEqual(0);
      }
    }
  });
});

it('gợi ý chỉ dùng lượt có trên bàn xoay (1/4 vòng mặt)', () => {
  const s = applyAlg(solvedState(), "F2 B2 D");
  const edges = crossEdges(s);
  const t = edges.find((p) => !pieceHome(s, p))!;
  const hz = makeHinter(s, t, edges, (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? []);
  let st = s;
  const hist: Move[] = [];
  for (let n = 0; n < 30 && !hz.won(st); n++) {
    const m = hz.hint(st, hist)!;
    expect(Math.abs(m.turns)).toBe(1);
    expect('URFDLB').toContain(m.base);
    st = applyMove(st, m);
    hist.push(m);
  }
  expect(hz.won(st)).toBe(true);
});

describe('cô xem lại các lượt', () => {
  it('chỉ ra lượt đẩy bạn ra, bạn ⭐ chưa về, còn mấy lượt', async () => {
    const { reviewMoves } = await import('../src/core/virtual');
    const s = applyAlg(solvedState(), 'F2 B2 D');
    const edges = crossEdges(s);
    const t = edges.find((p) => !pieceHome(s, p))!;
    const pf: PathFor = (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? [];
    const kickMove = parseAlg('U');
    const r = reviewMoves(s, kickMove, t, edges, pf);
    expect(r.won).toBe(false);
    expect(r.kicked.length).toBeGreaterThan(0);
    expect(r.kicked.every((k) => k.at === 1)).toBe(true);
    expect(r.events[0].kicked.length).toBe(r.kicked.length);
    expect(r.remaining).toBeGreaterThan(0);
    // đi theo gợi ý tới đích thì cô báo xong
    const hz = makeHinter(s, t, edges, pf);
    let st = s;
    const hist: Move[] = [];
    while (!hz.won(st)) { const m = hz.hint(st, hist)!; st = applyMove(st, m); hist.push(m); }
    const r2 = reviewMoves(s, hist, t, edges, pf);
    expect(r2.won).toBe(true);
    expect(r2.events.some((e) => e.starHome)).toBe(true);
  });
});
