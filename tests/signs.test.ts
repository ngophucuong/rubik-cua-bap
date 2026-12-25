import { describe, expect, it } from 'vitest';
import { makeStageStart } from '../src/core/spellPractice';
import { planStage, type StageId } from '../src/core/solver';
import { signNow } from '../src/core/signNow';

const IDS: Record<number, string[]> = { 4: ['dot', 'L', 'line'], 5: ['adj', 'opp', 'none'], 6: ['one', 'none6'], 7: ['flip7'] };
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

describe('Bước 7 mới: vàng úp đáy, thần chú số 1', () => {
  it('vàng nhìn sang phải luôn 2 lần, nhìn ra trước luôn 4 lần; giữa các góc chỉ xoay tầng đáy', async () => {
    const { applyAlg, algToString } = await import('../src/core/cube');
    const { STEP7_SAY } = await import('../src/core/solver');
    for (let k = 0; k < 40; k++) {
      const s0 = makeStageStart(7, rng(300 + k));
      const p = planStage(7, s0, 'basic');
      expect(p.steps[0].kind).toBe('flip');
      let s = s0;
      for (const st of p.steps) {
        if (st.kind === 'alg') {
          const id = signNow(7, s);
          const n = algToString(st.moves).split("R U R' U'").length - 1;
          expect(id === 'right' ? 2 : id === 'front' ? 4 : -1).toBe(n);
          expect(st.say).toBe(id === 'right' ? STEP7_SAY.right : STEP7_SAY.front);
        }
        if (st.kind === 'turn-top') for (const m of st.moves) expect(m.base).toBe('D');
        s = applyAlg(s, st.moves);
      }
    }
  });
});

describe('Con bị lạc: các lời gỡ phải đúng trên khối', () => {
  it('chữ L ở sau-phải: thần chú số 4 vẫn ra chữ L; ở sau-trái thì ra đường ngang', async () => {
    const { applyAlg, solvedState } = await import('../src/core/cube');
    const { ALGS } = await import('../src/core/solver');
    const inv = "F U R U' R' F'";
    const edges = (s: readonly string[]) => [1, 3, 5, 7].map((i) => (s[i] === 'Y' ? 'Y' : '.')).join('');
    const backLeft = applyAlg(applyAlg(applyAlg(solvedState(), 'z2'), inv), inv);
    expect(edges(backLeft)).toBe('YY..');
    expect(edges(applyAlg(backLeft, ALGS.yellowCross))).toBe('.YY.');
    const backRight = applyAlg(backLeft, 'U');
    expect(edges(backRight)).toBe('Y.Y.');
    expect(edges(applyAlg(backRight, ALGS.yellowCross))).toBe('Y.Y.');
  });
});
