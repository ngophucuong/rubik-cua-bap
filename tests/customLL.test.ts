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
