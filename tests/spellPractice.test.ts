import { describe, expect, it } from 'vitest';
import { applyAlg, applyMove, seededRng } from '../src/core/cube';
import { ALGS } from '../src/core/solver';
import { goalDone, makeSpellHinter, makeSpellTask, makeStageStart } from '../src/core/spellPractice';
import { currentStage } from '../src/core/solver';

describe('Bài tập thần chú trên Rubik ảo (bước 3–7)', () => {
  for (const goal of [3, 4, 5, 6]) {
    it(`bài ${goal}: đi theo gợi ý luôn xong bài; gợi ý chỉ là gạt hàng trên, quay khối hoặc thần chú`, () => {
      const r = seededRng(100 + goal);
      for (let k = 0; k < 15; k++) {
        const t = makeSpellTask(goal, r);
        let s = t.start;
        expect(goalDone(goal, s)).toBe(false);
        const hint = makeSpellHinter(goal);
        let n = 0;
        for (; n < 60 && !goalDone(goal, s); n++) {
          const h = hint(s)!;
          expect(h).toBeDefined();
          if (h.kind === 'move') { expect(goal === 6 ? ['U', 'y', 'z', 'D'] : ['U', 'y']).toContain(h.move.base); expect(Math.abs(h.move.turns)).toBe(1); s = applyMove(s, h.move); }
          else s = applyAlg(s, ALGS[h.key]);
        }
        expect(goalDone(goal, s)).toBe(true);
      }
    }, 60000);
  }
});

describe('Bông hoa cúc trên Rubik ảo (bài 1, cấp Cơ bản)', () => {
  it('bắt đầu vàng trên; đi theo gợi ý (từng 1/4 lượt, không dùng mặt sau) luôn ra chữ thập trắng dưới đáy', () => {
    const r = seededRng(7);
    for (let k = 0; k < 25; k++) {
      const t = makeSpellTask(1, r);
      let s = t.start;
      expect(s[4]).toBe('Y');
      const hint = makeSpellHinter(1);
      let n = 0;
      for (; n < 60 && !goalDone(1, s); n++) {
        const h = hint(s)!;
        expect(h.kind).toBe('move');
        if (h.kind !== 'move') break;
        expect(h.move.base).not.toBe('B');
        expect(['x', 'z']).not.toContain(h.move.base);
        expect(Math.abs(h.move.turns)).toBe(1);
        expect(['petal', 'drop']).toContain(h.step);
        s = applyMove(s, h.move);
      }
      expect(goalDone(1, s)).toBe(true);
      expect(s[4]).toBe('Y');
    }
  }, 60000);
});

describe('Xem thử chặng bất kỳ trên Rubik ảo', () => {
  it('khối bắt đầu đúng chặng 1–7', () => {
    const r = seededRng(3);
    for (const st of [1, 2, 3, 4, 5, 6, 7] as const) for (let k = 0; k < 5; k++) expect(currentStage(makeStageStart(st, r))).toBe(st);
  });
});
