import { describe, expect, it } from 'vitest';
import { applyAlg, randomScramble, seededRng, solvedState, FACES, type Color } from '../src/core/cube';
import { validateState } from '../src/core/validate';
import { fixFaceRotations, rotateFaces } from '../src/core/orient';

describe('sửa hướng mặt khi chụp', () => {
  it('khối anh Cường chụp (mặt trắng, xanh lá, vàng bị xoay) được sửa đúng', () => {
    const faces: Record<string, string> = { U: 'RYBYWRGYR', R: 'YOGGRGBBW', F: 'OWYBGWWOR', D: 'OOOWYYORG', L: 'YGBGOWWRW', B: 'YBROBRGBB' };
    const s = FACES.flatMap((f) => faces[f].split('')) as Color[];
    expect(validateState(s).ok).toBe(false);
    const fix = fixFaceRotations(s)!;
    expect(fix.rots).toEqual([3, 0, 1, 2, 0, 0]);
    expect(fix.options).toBe(1);
    expect(validateState(fix.state).ok).toBe(true);
  });

  it('khối hợp lệ thì không xoay mặt nào', () => {
    const s = applyAlg(solvedState(), "R U F' L2 D B'");
    expect(fixFaceRotations(s)!.rots).toEqual([0, 0, 0, 0, 0, 0]);
  });

  it('xoay lệch ngẫu nhiên các mặt của khối đã xáo thì khôi phục đúng', () => {
    const rng = seededRng(7);
    for (let t = 0; t < 15; t++) {
      const s = applyAlg(solvedState(), randomScramble(20, rng));
      const q = FACES.map(() => Math.floor(rng() * 4));
      const bad = rotateFaces(s, q);
      const fix = fixFaceRotations(bad)!;
      expect(fix.state.join('')).toBe(s.join(''));
    }
  });

  it('sai màu thật thì không bịa ra khối hợp lệ', () => {
    const s = [...applyAlg(solvedState(), "R U F' L2 D B'")];
    s[0] = s[0] === 'W' ? 'Y' : 'W';
    expect(fixFaceRotations(s)).toBeNull();
  });
});
