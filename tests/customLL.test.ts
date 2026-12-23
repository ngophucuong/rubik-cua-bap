import { describe, expect, it } from 'vitest';
import { applyAlg, isSolved, seededRng, type Color } from '../src/core/cube';
import { atHome, baseState, synthPlace } from '../src/core/custom';
import { CORNER_SLOTS, llGoal, llPlan, middlePath, modelProblem, solvedModel, synthLL, type LLModel } from '../src/core/customLL';
import { STAGE_GOAL } from '../src/core/solver';

const perms = (a: number[]): number[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p])));
const P4 = perms([0, 1, 2, 3]);
const par = (p: number[]) => { let n = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) n++; return n % 2; };

describe('Bài tập tuỳ biến: tầng giữa', () => {
  it('mọi chỗ của mọi cạnh tầng giữa: về nhà, giữ mặt dưới và các cạnh khác', () => {
    for (const front of ['R', 'G', 'O', 'B'] as Color[]) {
      const base = baseState('Y', front);
      const ring = [base[22], base[13], base[49], base[40]] as Color[];
      for (let k = 0; k < 4; k++) {
        const cs = [ring[k], ring[(k + 1) % 4]];
        let n = 0;
        for (let f = 0; f < 54; f++) {
          const s = synthPlace(base, cs, f);
          if (!s) continue;
          // chỉ các chỗ không nằm ở mặt dưới (tầng dưới đã xong)
          if ([...Array(9).keys()].some((i) => s[27 + i] !== s[31])) continue;
          const p = middlePath(s, cs);
          const e = applyAlg(s, p);
          expect(atHome(e, cs)).toBe(true);
          expect(STAGE_GOAL[2](e)).toBe(true);
          n++;
        }
        expect(n).toBeGreaterThan(10);
      }
    }
  });
});

describe('Bài tập tuỳ biến: mặt trên (bài 4–7)', () => {
  const base = baseState('Y', 'R');
  const rng = seededRng(3);
  const rand = (n: number) => Math.floor(rng() * n);
  const randomCorners = (wantPar: number) => { let p: number[]; do p = P4[rand(24)]; while (par(p) !== wantPar); const t = [rand(3), rand(3), rand(3)]; t.push((6 - t[0] - t[1] - t[2]) % 3); return { p, t }; };
  it('bài 4: đường chỉ dựa vào cánh nào vàng, đúng với mọi góc thật', () => {
    for (const up of [[true, true, true, true], [false, false, false, false], [false, true, false, true], [true, true, false, false], [false, true, true, false]]) {
      const m: LLModel = { ...solvedModel(), edgeUp: up };
      expect(modelProblem(m)).toBeUndefined();
      const { moves } = llPlan(4, synthLL(base, m));
      for (let r = 0; r < 20; r++) {
        const c = randomCorners(0);
        const real = synthLL(base, { ...m, cornerPiece: c.p, cornerTwist: c.t });
        expect(llGoal(4)(applyAlg(real, moves))).toBe(true);
      }
    }
  });
  it('bài 5: đúng với mọi góc thật', () => {
    for (const ep of P4) {
      const m: LLModel = { ...solvedModel(), edgePiece: ep, cornerPiece: par(ep) ? [1, 0, 2, 3] : [0, 1, 2, 3] };
      expect(modelProblem(m)).toBeUndefined();
      const { moves } = llPlan(5, synthLL(base, m));
      for (let r = 0; r < 10; r++) {
        const c = randomCorners(par(ep));
        expect(llGoal(5)(applyAlg(synthLL(base, { ...m, cornerPiece: c.p, cornerTwist: c.t }), moves))).toBe(true);
      }
    }
  });
  it('bài 6: đúng với mọi hướng vàng của góc', () => {
    for (const cp of P4.filter((p) => par(p) === 0)) {
      const m: LLModel = { ...solvedModel(), cornerPiece: cp };
      const { moves } = llPlan(6, synthLL(base, m));
      for (let r = 0; r < 10; r++) {
        const c = randomCorners(0);
        expect(llGoal(6)(applyAlg(synthLL(base, { ...m, cornerTwist: c.t }), moves))).toBe(true);
      }
    }
  });
  it('bài 7: mọi cách xoay góc đều giải xong', () => {
    for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) for (let c = 0; c < 3; c++) {
      const t = [a, b, c, (6 - a - b - c) % 3];
      const s = synthLL(base, { ...solvedModel(), cornerTwist: t });
      const { moves } = llPlan(7, s);
      expect(isSolved(applyAlg(s, moves))).toBe(true);
    }
    expect(CORNER_SLOTS.length).toBe(4);
  });
});

describe('Bài 6 tô màu góc (ca anh Cường 22/12)', () => {
  it('khối thật của anh: 4 góc sai chỗ, vàng quay ra mặt bên → 2 lần thần chú số 6, giữa là quay cả khối', async () => {
    const { cornersFromPaint } = await import('../src/core/customLL');
    const base = baseState('Y', 'G');
    // thứ tự ô mỗi góc: ô trên rồi theo chiều kim đồng hồ (chỗ trước-phải, sau-phải, sau-trái, trước-trái)
    const paint = [['B', 'Y', 'R'], ['G', 'R', 'Y'], ['O', 'G', 'Y'], ['O', 'Y', 'B']] as Color[][];
    const r = cornersFromPaint(base, paint);
    expect('bad' in r).toBe(false);
    const m = { ...solvedModel(), ...(r as { cornerPiece: number[]; cornerTwist: number[] }) };
    expect(modelProblem(m)).toBeUndefined();
    const s = synthLL(base, m);
    expect(llGoal(6)(applyAlg(s, "U R U' L' U R' U' L y U R U' L' U R' U' L"))).toBe(true);
    expect(llGoal(6)(applyAlg(s, llPlan(6, s).moves))).toBe(true);
    // tô sai (hai màu bên đảo chỗ) thì báo góc đó
    expect(cornersFromPaint(base, [paint[0], paint[1], ['O', 'Y', 'G'], paint[3]])).toEqual({ bad: 2 });
  });
});

describe('Bài 1–2 theo sổ mẹo', () => {
  it('bài 1: mọi chỗ của cạnh, giữ các cạnh khác đã về nhà, đi qua vị trí cánh hoa rồi xoay mặt trước 2 lần', async () => {
    const { edgeMeoPath } = await import('../src/core/customLL');
    for (const up of ['W', 'R'] as Color[]) {
      const base = baseState(up, up === 'W' ? 'G' : 'W');
      const ring = [base[22], base[13], base[49], base[40]] as Color[];
      for (let k = 0; k < 4; k++) {
        const cs = [up, ring[k]];
        const keep = ring.filter((_, j) => j !== k).map((c) => [up, c]);
        for (let f = 0; f < 54; f++) {
          const s = synthPlace(base, cs, f);
          if (!s) continue;
          const kk = keep.filter((x) => atHome(s, x));
          const p = edgeMeoPath(s, cs, kk);
          expect(p).toBeDefined();
          const e = applyAlg(s, p!);
          expect(atHome(e, cs)).toBe(true);
          for (const x of kk) expect(atHome(e, x)).toBe(true);
          if (!atHome(s, cs)) expect(p!.slice(-2).map((m) => m.base + m.turns).join()).toBe('F1,F1');
        }
      }
    }
  });
  it('bài 2: mọi chỗ của góc, giữ chữ thập và các góc khác, chỉ dùng quay khối, gạt hàng trên và thần chú số 1', async () => {
    const { cornerMeoPath, spellTags } = await import('../src/core/customLL');
    const base = baseState('W', 'R');
    const ring = [base[22], base[13], base[49], base[40]] as Color[];
    for (let k = 0; k < 4; k++) {
      const cs = ['W', ring[k], ring[(k + 1) % 4]] as Color[];
      const keep = [...ring.map((c) => ['W', c]), ...ring.map((c, j) => ['W', c, ring[(j + 1) % 4]]).filter((_, j) => j !== k)] as Color[][];
      for (let f = 0; f < 54; f++) {
        const s = synthPlace(base, cs, f);
        if (!s) continue;
        const kk = keep.filter((x) => atHome(s, x));
        const p = cornerMeoPath(s, cs);
        const e = applyAlg(s, p);
        expect(atHome(e, cs)).toBe(true);
        for (const x of kk) expect(atHome(e, x)).toBe(true);
        const tags = spellTags(p);
        p.forEach((m, i) => { if (!['y', 'z', 'U'].includes(m.base)) expect(tags[i]?.name).toBe('Thần chú số 1'); });
      }
    }
  });
});
