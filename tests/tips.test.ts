import { describe, expect, it } from 'vitest';
import { applyAlg, findPiece, centerIndex, FACES } from '../src/core/cube';
import { crossEdges, pieceHome } from '../src/core/solver';
import { flippedCase, leaveBackCase, waitingLayerCase, WG } from '../src/core/tips';
import { reviewMoves } from '../src/core/virtual';
import { crossEdgePaths } from '../src/core/solver';

describe('mẹo Rubik: các ca tạo ra đúng ý', () => {
  it('bị lật: đúng chỗ, lật màu; chuỗi sửa đưa về đúng, giữ 3 bạn kia', () => {
    const { state, fix } = flippedCase();
    expect(pieceHome(state, WG)).toBe(false);
    const t = applyAlg(state, fix);
    expect(crossEdges(t).every((e) => pieceHome(t, e))).toBe(true);
    expect(fix.length).toBeLessThanOrEqual(4);
  });
  it('tầng chờ: bạn xuống tầng dưới rồi mới lên nhà, giữ các bạn đã về', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const { state, target, moves } = waitingLayerCase(seed);
      const done = crossEdges(state).filter((e) => pieceHome(state, e));
      const t = applyAlg(state, moves);
      expect(pieceHome(t, target)).toBe(true);
      expect(done.every((e) => pieceHome(t, e))).toBe(true);
      // có lúc bạn ở tầng dưới (tầng chờ)
      let s = state, wasBottom = false;
      for (const m of moves) { s = applyAlg(s, [m]); if (findPiece(s, target)!.piece.pos[1] === -1) wasBottom = true; }
      expect(wasBottom).toBe(true);
    }
  });
  it('rời tạm rồi về: đường có bạn rời tạm và được đưa về', () => {
    for (const seed of [1, 2, 3]) {
      const { state, target, moves } = leaveBackCase(seed);
      const r = reviewMoves(state, moves, target, crossEdges(state), (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? []);
      expect(r.won).toBe(true);
      expect(r.events.some((e) => e.kicked.length > 0)).toBe(true);
      expect(r.events.some((e) => e.back.length > 0)).toBe(true);
    }
  });
  it('tâm không đổi chỗ sau mọi lượt', () => {
    const s = applyAlg(applyAlg([...'WWWWWWWWWRRRRRRRRRGGGGGGGGGYYYYYYYYYOOOOOOOOOBBBBBBBBB'] as never, "R U F' L D B"), '');
    for (const f of FACES) expect(s[centerIndex(f)]).toBe({ U: 'W', R: 'R', F: 'G', D: 'Y', L: 'O', B: 'B' }[f]);
  });
});
