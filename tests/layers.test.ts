import { describe, expect, it } from 'vitest';
import { seededRng } from '../src/core/cube';
import { layerOf, makeLayerTask, movePos, shortestTo, shortestToLayer, taskGoal } from '../src/core/layers';

describe('bài tập đưa ngôi sao lên tầng', () => {
  it('R đưa viên cạnh trước–phải tầng giữa lên tầng 1; R\' đưa xuống tầng 3', () => {
    expect(layerOf(movePos([1, 0, 1], { base: 'R', turns: 1 }))).toBe(1);
    expect(layerOf(movePos([1, 0, 1], { base: 'R', turns: -1 }))).toBe(3);
  });
  it('viên góc dưới–trước–phải: một lượt R hoặc F đưa lên tầng 1', () => {
    const ways = shortestToLayer([1, -1, 1], 1).map((p) => p.map((m) => m.base + (m.turns === -1 ? "'" : '')).join(' '));
    expect(ways.length).toBeGreaterThan(0);
    expect(ways.every((w) => w.split(' ').length === 1)).toBe(true);
  });
  it('đề tạo ra đúng số lượt ít nhất, đường gợi ý thật sự tới tầng đích', () => {
    const rng = seededRng(4);
    for (const kind of ['edge', 'corner'] as const)
      for (const n of [1, 2] as const)
        for (let t = 0; t < 30; t++) {
          const task = makeLayerTask(kind, n, rng);
          if (kind === 'corner') expect(task.target).not.toBe(2);
          const path = shortestTo(task.start, taskGoal(task))[0];
          expect(task.best).toBe(n);
          expect(path.length).toBe(n);
          const end = path.reduce((p, m) => movePos(p, m), task.start);
          expect(layerOf(end)).toBe(task.target);
          if (n === 2) expect(end.join()).toBe(task.home!.join());
        }
  });
});
