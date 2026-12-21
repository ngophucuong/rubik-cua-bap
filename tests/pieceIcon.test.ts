import { describe, expect, it } from 'vitest';
import { pieceFaces } from '../src/core/pieceFaces';

describe('viên 3D nhỏ: đúng chiều màu như khi nằm ở nhà', () => {
  it('cạnh: trắng/vàng ở trên', () => {
    expect(pieceFaces(['G', 'W'])).toEqual(['W', 'G', undefined]);
  });
  it('góc: đúng chiều trên-trước-phải', () => {
    expect(pieceFaces(['W', 'R', 'G'])).toEqual(['W', 'G', 'R']); // góc trên-trước-phải
    expect(pieceFaces(['O', 'W', 'B'])).toEqual(['W', 'B', 'O']); // góc trên-sau-trái, xoay ra trước
    expect(pieceFaces(['Y', 'G', 'R'])).toEqual(['Y', 'R', 'G']); // góc dưới, lật vàng lên
  });
});
