import { describe, expect, it } from 'vitest';
import { applyAlg, randomScramble, seededRng, solvedState, FACES, centerIndex } from '../src/core/cube';
import { classify } from '../src/core/colors';

const RGB: Record<string, number[]> = { W: [235, 235, 230], Y: [240, 210, 40], R: [200, 30, 40], O: [245, 120, 20], G: [20, 150, 70], B: [20, 90, 200] };

describe('Nhận màu khi chụp lại', () => {
  it('gán đúng màu cho khối xáo trộn khi ánh sáng lệch và có nhiễu', () => {
    const rng = seededRng(42);
    for (let k = 0; k < 20; k++) {
      const s = applyAlg(solvedState(), randomScramble(20, seededRng(k)));
      const tint = [0.85 + rng() * 0.3, 0.85 + rng() * 0.3, 0.85 + rng() * 0.3];
      const samples = s.map((c) => RGB[c].map((v, i) => Math.min(255, v * tint[i] + (rng() - 0.5) * 20)));
      const got = classify(samples, FACES.map((f) => s[centerIndex(f)]));
      expect(got.join('')).toBe(s.join(''));
    }
  });
});
