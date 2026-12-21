import type { Color } from './cube';

const N: Record<Color, [number, number, number]> = { W: [0, 1, 0], Y: [0, -1, 0], R: [1, 0, 0], O: [-1, 0, 0], G: [0, 0, 1], B: [0, 0, -1] };
const triple = (a: number[], b: number[], c: number[]) => (a[1] * b[2] - a[2] * b[1]) * c[0] + (a[2] * b[0] - a[0] * b[2]) * c[1] + (a[0] * b[1] - a[1] * b[0]) * c[2];

/** Thứ tự (trên, trước-trái, phải) như khi viên nằm đúng nhà, mặt trắng/vàng ở trên. */
export function pieceFaces(colors: Color[]): (Color | undefined)[] {
  const top = colors.find((c) => c === 'W' || c === 'Y') ?? colors[0];
  const rest = colors.filter((c) => c !== top);
  if (rest.length === 1) return [top, rest[0], undefined];
  // góc: chọn thứ tự đúng chiều như góc trên-trước-phải (U, F, R)
  return triple(N[top], N[rest[0]], N[rest[1]]) > 0 ? [top, rest[0], rest[1]] : [top, rest[1], rest[0]];
}

