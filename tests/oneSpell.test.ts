import { describe, expect, it } from 'vitest';
import { applyAlg, isSolved, seededRng, solvedState } from '../src/core/cube';
import { makeStageStart } from '../src/core/spellPractice';
import { ONE_ALGS, makeOneHinter, makeOneTask, planOneSpell, runAction, type OneStep } from '../src/core/oneSpell';

describe('Chỉ một thần chú (video solv3D)', () => {
  it('làm tay phải 6 lần thì khối về như cũ', () => {
    expect(applyAlg(solvedState(), Array(6).fill(ONE_ALGS.rh).join(' '))).toEqual(solvedState());
    expect(applyAlg(solvedState(), Array(6).fill(ONE_ALGS.lh).join(' '))).toEqual(solvedState());
  });
  it('giải xong 60 khối chỉ bằng 2 thần chú + gạt/quay/lật', () => {
    const rng = seededRng(11);
    for (let i = 0; i < 60; i++) {
      let s = makeStageStart(2, rng);
      const plan = planOneSpell(s);
      for (const a of plan) {
        if (a.kind === 'move') expect(['U', 'D', 'F', 'y', 'z']).toContain(a.move.base);
        if (a.kind === 'move' && a.move.base === 'D') expect(a.step).toBe(8);
        if (a.kind === 'move' && a.move.base === 'F') expect(a.step).toBe(5);
        s = runAction(s, a);
      }
      expect(isSolved(s)).toBe(true);
    }
  });
  it('theo gợi ý từ đầu mỗi bước là giải xong', () => {
    const rng = seededRng(5);
    for (const from of [3, 4, 5, 6, 7, 8] as OneStep[]) {
      let s = makeOneTask(from, () => makeStageStart(2, rng));
      const hint = makeOneHinter();
      for (let n = 0; n < 400 && !isSolved(s); n++) s = runAction(s, hint(s)!);
      expect(isSolved(s)).toBe(true);
    }
  });
});
