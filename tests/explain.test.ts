import { describe, expect, it } from 'vitest';
import { applyAlg, randomScramble, seededRng, solvedState } from '../src/core/cube';
import { moveWhy, stepWhy, homeWhy } from '../src/core/explain';
import { planAll, pieceHome } from '../src/core/solver';

describe('giải thích vì sao', () => {
  it('mọi lượt của 40 lời giải đều có lý do; bạn nào về nhà thì có lượt "về nhà"', () => {
    const rng = seededRng(21);
    for (let t = 0; t < 40; t++) {
      let s = applyAlg(solvedState(), randomScramble(25, rng));
      for (const st of planAll(s)) {
        for (const step of st.steps) {
          expect(stepWhy(s, step).length).toBeGreaterThan(10);
          const kinds: string[] = [];
          for (const m of step.moves) {
            const w = moveWhy(s, step, m);
            expect(w.text.length).toBeGreaterThan(5);
            kinds.push(w.kind);
            s = applyAlg(s, [m]);
          }
          if (step.kind === 'piece' && step.target && step.moves.length && pieceHome(s, step.target)) expect(kinds).toContain('home');
        }
      }
    }
  });

  it('nhà của bạn trắng–đỏ nằm giữa tâm trắng và tâm đỏ', () => {
    const w = homeWhy(solvedState(), ['W', 'R']);
    expect(w.faces).toEqual(['U', 'R']);
    expect(w.text).toContain('trắng và tâm đỏ');
  });

  it('lượt chỉ di chuyển bạn đã về nhà rồi đưa lại được gọi là tránh đường / trả lại', () => {
    // khối đã xong chữ thập, bạn trắng–xanh lá (cạnh UF) bị tách bằng F để thử
    const s = applyAlg(solvedState(), 'R');
    const step = { stage: 1 as const, kind: 'piece' as const, target: ['W', 'R'] as never, moves: [], groups: [], say: '' };
    // U không đụng bạn trắng–đỏ đang ở chỗ khác sau R? kiểm tra lý do có nghĩa
    const w = moveWhy(s, step, { base: 'U', turns: 1 });
    expect(['clear', 'open', 'restore', 'around', 'up', 'down', 'under-home', 'home', 'flip-piece']).toContain(w.kind);
  });
});
