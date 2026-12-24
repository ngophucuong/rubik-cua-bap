import { describe, expect, it } from 'vitest';
import { makeStageStart } from '../src/core/spellPractice';
import { planStage, type StageId } from '../src/core/solver';
import { signNow } from '../src/core/signNow';

const IDS: Record<number, string[]> = { 4: ['dot', 'L', 'line'], 5: ['adj', 'opp', 'none'], 6: ['one', 'none6'], 7: ['twist', 'next'] };
const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('Dấu hiệu nhận biết', () => {
  it('dấu hiệu đang thấy khớp lời cô của bộ giải (bước 4–7)', () => {
    for (const st of [4, 5, 6, 7] as StageId[]) for (let k = 0; k < 15; k++) {
      const s = makeStageStart(st, rng(7 + k * 13 + st));
      const id = signNow(st, s)!;
      expect(IDS[st]).toContain(id);
      
      const say = planStage(st, s, 'basic').steps.map((x) => x.say).join(' ');
      if (st === 4) expect(say).toContain(id === 'dot' ? 'chấm vàng' : id === 'L' ? 'góc vuông' : 'đường thẳng');
      if (st === 6) expect(say).toContain(id === 'one' ? 'Giữ góc đúng nhà' : 'Chưa có góc nào');
    }
  });
});
