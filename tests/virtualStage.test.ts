import { describe, expect, it } from 'vitest';
import { applyMove, seededRng } from '../src/core/cube';
import { planStage, type StageId } from '../src/core/solver';
import { makeStageStart } from '../src/core/spellPractice';
import { checkStage } from '../src/core/virtualCheck';

describe('Rubik ảo 7 tầng', () => {
  it('mỗi tầng: khối đầu bài chưa xong tầng đó, đi theo đường cô thì xong; Kiểm tra đếm đúng', () => {
    const rng = seededRng(7);
    for (let st = 1 as StageId; st <= 7; st = (st + 1) as StageId) {
      for (let r = 0; r < 8; r++) {
        let s = makeStageStart(st, rng);
        const c0 = checkStage(st, s);
        expect(c0.finished).toBe(false);
        expect(c0.prevOk).toBe(true);
        expect(c0.total).toBe(4);
        for (const step of planStage(st, s, 'basic').steps) for (const m of step.moves) s = applyMove(s, m);
        const c1 = checkStage(st, s);
        expect(c1.finished).toBe(true);
        expect(c1.home.length).toBe(4);
      }
    }
  });
});
