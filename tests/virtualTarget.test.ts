import { describe, expect, it } from 'vitest';
import { makeStageStart } from '../src/core/spellPractice';
import { STAGE_GOAL, pieceHome, whiteOf, type StageId } from '../src/core/solver';
import { endOf, easiestHome, stagePieces, targetPath } from '../src/core/virtualTarget';

const rng = (seed: number) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe('Rubik ảo: chọn nhà, tìm ngôi sao (tầng 1–3)', () => {
  for (const stage of [1, 2, 3] as StageId[]) {
    it(`tầng ${stage}: đưa từng viên theo thứ tự ngẫu nhiên, không phá viên đã về nhà`, () => {
      for (let k = 0; k < 12; k++) {
        const r = rng(100 + k * 7 + stage);
        let s = makeStageStart(stage, r);
        const W = whiteOf(s);
        for (let guard = 0; guard < 4 && !STAGE_GOAL[stage](s); guard++) {
          const left = stagePieces(stage, s).filter((p) => !pieceHome(s, p));
          const homeBefore = stagePieces(stage, s).filter((p) => pieceHome(s, p));
          const cs = guard % 2 ? left[Math.floor(r() * left.length)] : easiestHome(stage, s, W)!;
          s = endOf(s, targetPath(stage, s, cs, W));
          expect(pieceHome(s, cs)).toBe(true);
          for (const p of homeBefore) expect(pieceHome(s, p)).toBe(true);
          if (stage > 1) expect(STAGE_GOAL[(stage - 1) as StageId](s)).toBe(true);
        }
        expect(STAGE_GOAL[stage](s)).toBe(true);
      }
    });
  }
});
