import { describe, expect, it } from 'vitest';
import { FACELETS, applyAlg, findPiece } from '../src/core/cube';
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

import { solvePiece, synthPlace, homeFacelets } from '../src/core/custom';
describe('Bài tập tuỳ biến: giữ các viên đã về nhà', () => {
  const base = baseState('W', 'G');
  const ring = ['G', 'R', 'B', 'O'] as const;
  const cross = ring.map((c) => ['W', c] as any);
  const corners = ring.map((c, k) => ['W', c, ring[(k + 1) % 4]] as any);
  it('cạnh trắng: mọi chỗ, giữ 3 cánh còn lại', () => {
    for (const t of cross) for (const f of FACELETS) {
      if (kindAt(f.index) !== 'edge') continue;
      const s = synthPlace(base, t, f.index)!;
      const keep = cross.filter((e) => e !== t && atHome(s, e));
      const p = solvePiece(s, t, keep);
      const end = applyAlg(s, p);
      expect(atHome(end, t)).toBe(true);
      for (const e of keep) expect(atHome(end, e)).toBe(true);
    }
  }, 120000);
  it('góc trắng: mọi chỗ, giữ chữ thập và 3 góc còn lại', () => {
    for (const t of corners) for (const f of FACELETS) {
      if (kindAt(f.index) !== 'corner') continue;
      const s = synthPlace(base, t, f.index)!;
      const keep = [...cross, ...corners.filter((c) => c !== t)].filter((e) => atHome(s, e));
      const p = solvePiece(s, t, keep);
      const end = applyAlg(s, p);
      expect(atHome(end, t)).toBe(true);
      for (const e of keep) expect(atHome(end, e)).toBe(true);
      expect(findPiece(s, t)!.faceletOf.get('W')).toBe(f.index);
    }
  }, 120000);
});
