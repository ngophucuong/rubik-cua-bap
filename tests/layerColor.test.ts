import { describe, expect, it } from 'vitest';
import { applyAlg, centerColor, findPiece, FACELETS } from '../src/core/cube';
import { colorGoal, hintMove, layerOf, makeColorTask, shortestTo, shortestToLayer, starPos } from '../src/core/layers';
import { homePos } from '../src/core/solver';

function rng(seed: number) {
  let x = seed;
  return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648);
}

describe('bài lên tầng có màu thật', () => {
  for (const kind of ['edge', 'corner'] as const)
    for (const level of [1, 2] as const)
      it(`${kind} ${level} lượt: ngôi sao có màu thật, nhà đúng giữa tâm cùng màu, gợi ý giải được`, () => {
        const r = rng(7 + level);
        for (let k = 0; k < 40; k++) {
          const t = makeColorTask(kind, level, r);
          expect(t.colors.length).toBe(kind === 'edge' ? 2 : 3);
          expect(starPos(t, t.cube).join()).toBe(t.start.join());
          expect(colorGoal(t)(t.cube)).toBe(false);
          if (t.home) {
            // nhà của bài = nhà thật của bạn (giữa các tâm cùng màu)
            expect(homePos(t.cube, t.colors).join()).toBe(t.home.join());
            const at = findPiece(applyAlg(t.cube, shortestTo(t.start, (q) => q.join() === t.home!.join())[0]), t.colors)!;
            for (const [c, i] of at.faceletOf) expect(centerColor(t.cube, FACELETS[i].face)).toBe(c);
          } else {
            expect(layerOf(starPos(t, applyAlg(t.cube, shortestToLayer(t.start, t.target)[0])))).toBe(t.target);
          }
          // đi theo gợi ý tới đích trong đúng số lượt ít nhất
          let s = t.cube;
          let n = 0;
          while (!colorGoal(t)(s) && n < 6) { s = applyAlg(s, [hintMove(t, s)!]); n++; }
          expect(n).toBe(t.best);
        }
      });
});
