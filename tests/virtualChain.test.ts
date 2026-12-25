import { describe, expect, it } from 'vitest';
import { applyAlg } from '../src/core/cube';
import { currentStage, planStage, type StageId } from '../src/core/solver';
import { checkStage } from '../src/core/virtualCheck';
import { makeStageStart } from '../src/core/spellPractice';

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const TURNS = ['', 'y', "y'", 'y2', 'x2', 'z2', 'x2 y'];

describe('Rubik ảo chơi nối 7 bài trên cùng một khối (anh Cường 25/12)', () => {
  it('xong bài nào thì bài sau đi tiếp được trên đúng khối đó, kể cả khi bé cầm lại khối giữa chừng', () => {
    const r = rng(7);
    for (let n = 0; n < 40; n++) {
      let s = makeStageStart(1, r);
      for (let st = 1 as StageId; st <= 7; st = (st + 1) as StageId) {
        expect(checkStage(st, s).prevOk).toBe(true);
        s = planStage(st, s).end;
        expect(checkStage(st, s).finished).toBe(true);
        if (st < 7) {
          s = applyAlg(s, TURNS[Math.floor(r() * TURNS.length)]) as typeof s;
          expect(currentStage(s)).toBeGreaterThan(st);
        }
      }
      expect(currentStage(s)).toBe(8);
    }
  });
});
