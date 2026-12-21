import { describe, expect, it } from 'vitest';
import { FACELETS, applyAlg } from '../src/core/cube';
import { allPieces, atHome, baseState, kindAt, piecePath, placePiece } from '../src/core/custom';

describe('Bài tập tuỳ biến', () => {
  it('đặt được mọi viên vào mọi ô hợp lệ, và đường đi luôn đưa viên về đúng nhà', () => {
    for (const [up, front] of [['W', 'R'], ['Y', 'G'], ['R', 'B']] as const) {
      const base = baseState(up, front);
      expect(base[4]).toBe(up);
      expect(base[22]).toBe(front);
      for (const colors of allPieces(base)) {
        for (const f of FACELETS) {
          const s = placePiece(base, colors, f.index);
          if (kindAt(f.index) !== (colors.length === 2 ? 'edge' : 'corner')) { expect(s).toBeUndefined(); continue; }
          expect(s).toBeDefined();
          const path = piecePath(s!, colors);
          expect(path.every((m) => m.base !== 'B' && Math.abs(m.turns) === 1)).toBe(true);
          expect(atHome(applyAlg(s!, path), colors)).toBe(true);
        }
      }
    }
  }, 120000);
});
