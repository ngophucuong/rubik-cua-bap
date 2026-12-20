/**
 * Đọc màu khi chụp: mô phỏng ánh đèn trong nhà (vàng ấm / trắng lạnh), sáng tối khác nhau,
 * nhiễu, và lấy màu gốc từ ẢNH THẬT anh Cường chụp (cam 223,80,4 · đỏ 181,42,33 · xanh lá 60,160,59).
 * Mô phỏng đúng luồng app: chụp mặt trắng trước, đoán từng mặt với các tâm đã biết,
 * cuối cùng cân lại để mỗi màu đủ 9 ô.
 */
import { describe, expect, it } from 'vitest';
import { FACES, applyAlg, centerIndex, randomScramble, seededRng, solvedState, type Color } from '../src/core/cube';
import { balance, classifyAll, classifyFace, type RGB } from '../src/core/colors';

const BASE: Record<Color, RGB> = { W: [215, 215, 208], Y: [222, 200, 34], O: [223, 80, 4], R: [181, 42, 33], G: [60, 160, 59], B: [28, 82, 182] };
const ORDER = ['U', 'F', 'R', 'B', 'L', 'D'] as const;

function simulate(seed: number, light: RGB, exposure: number, noise: number) {
  const rng = seededRng(seed);
  const s = applyAlg(solvedState(), randomScramble(25, seededRng(seed + 7)));
  const shoot = (c: Color) => BASE[c].map((v, i) => Math.max(0, Math.min(255, v * light[i] * exposure * (0.9 + rng() * 0.2) + (rng() - 0.5) * noise)));
  const samples: RGB[] = s.map(shoot);
  const colors: Color[] = new Array(54);
  const known: Partial<Record<Color, RGB>> = {};
  for (const f of ORDER) {
    const fi = FACES.indexOf(f);
    const face = samples.slice(fi * 9, fi * 9 + 9);
    const center = s[centerIndex(f)];
    known[center] = face[4];
    classifyFace(face, center, known).forEach((g, j) => (colors[fi * 9 + j] = j === 4 ? center : g.ranked[0]));
  }
  const perFaceCorrect = colors.filter((c, i) => c === s[i]).length;
  const all = classifyAll(samples, FACES.map((f) => s[centerIndex(f)]));
  balance(colors, all.guesses, (i) => i % 9 === 4);
  const finalCorrect = colors.filter((c, i) => c === s[i]).length;
  return { perFaceCorrect, finalCorrect };
}

describe('Đọc màu khi chụp', () => {
  const lights: [string, RGB][] = [
    ['đèn trắng', [1, 1, 1]],
    ['đèn vàng ấm', [1.12, 0.98, 0.7]],
    ['đèn trắng lạnh', [0.92, 1.0, 1.12]],
  ];
  for (const [name, light] of lights) {
    it(`${name}: đọc đúng hầu hết ô ngay khi chụp, sau khi cân lại gần như đúng hết`, () => {
      let per = 0, fin = 0, exact = 0;
      const N = 40;
      for (let k = 0; k < N; k++) {
        const r = simulate(k * 13 + name.length, light, 0.75 + (k % 5) * 0.1, 18);
        per += r.perFaceCorrect;
        fin += r.finalCorrect;
        if (r.finalCorrect === 54) exact++;
      }
      expect(per / (N * 54)).toBeGreaterThan(0.97);
      expect(fin / (N * 54)).toBeGreaterThan(0.99);
      expect(exact / N).toBeGreaterThan(0.85);
    });
  }
});
