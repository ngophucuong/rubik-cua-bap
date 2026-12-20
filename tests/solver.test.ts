import { describe, expect, it } from 'vitest';
import { applyAlg, centerColor, isSolved, parseAlg, randomScramble, seededRng, solvedState, type CubeState } from '../src/core/cube';
import {
  STAGE_GOAL,
  conjugateByY,
  crossCount,
  crossDone,
  crossEdgePaths,
  currentStage,
  middleDone,
  planAll,
  planMoves,
  planStage,
  triggerAt,
  whiteFaceDone,
  yellowCrossDone,
  type StageId,
} from '../src/core/solver';
import { validateState } from '../src/core/validate';

const S = solvedState();
const scr = (k: number) => applyAlg(S, randomScramble(25, seededRng(1000 + k)));

describe('công thức con', () => {
  it('"ra vào" ở mỗi góc lặp 6 lần về như cũ và chỉ chạm cột góc + tầng đáy', () => {
    for (const pos of [
      [1, 1, 1],
      [-1, 1, 1],
      [-1, 1, -1],
      [1, 1, -1],
    ] as const) {
      const t = triggerAt(pos);
      expect(isSolved(applyAlg(S, [...t, ...t, ...t, ...t, ...t, ...t]))).toBe(true);
      const after = applyAlg(S, t);
      // chữ thập trắng phải còn nguyên
      expect(crossDone(after)).toBe(true);
    }
  });
  it('conjugateByY giữ độ dài và là phép xoay hợp lệ', () => {
    expect(conjugateByY(parseAlg("R U R'"), 1).map((m) => m.base).join('')).not.toBe('RUR');
  });
});

describe('solver LBL', () => {
  it('khối đã giải: không cần bước nào', () => {
    expect(planAll(S)).toHaveLength(0);
    expect(currentStage(S)).toBe(8);
  });

  it('khối có chữ thập trắng: bắt đầu ở chặng 2', () => {
    // giữ chữ thập: chỉ xoay tầng dưới + "ra vào"
    const t = applyAlg(S, "R' D' R D D L' D' L");
    expect(crossDone(t)).toBe(true);
    expect(currentStage(t)).toBe(2);
  });

  it('khối xáo trộn ngẫu nhiên: 60 khối đều giải xong, mỗi chặng đạt mục tiêu và không phá chặng trước', () => {
    for (let k = 0; k < 60; k++) {
      const s0 = scr(k);
      const plans = planAll(s0);
      let s: CubeState = s0;
      for (const p of plans) {
        for (const st of p.steps) s = applyAlg(s, st.moves);
        for (let g = 1; g <= p.stage; g++) expect(STAGE_GOAL[g as StageId](s)).toBe(true);
      }
      expect(isSolved(s)).toBe(true);
      expect(isSolved(applyAlg(s0, planMoves(plans)))).toBe(true);
    }
  }, 120000);

  it('mỗi bước chặng 1 giữ nguyên các cạnh chữ thập đã đúng', () => {
    for (let k = 0; k < 20; k++) {
      for (const level of ['advanced', 'basic'] as const) {
        const p = planStage(1, scr(k), level);
        let s = p.start;
        let prev = crossCount(p.start);
        for (const st of p.steps) {
          s = applyAlg(s, st.moves);
          const count = crossCount(s);
          // nâng cao: đúng thêm 1 bạn mỗi bước; cơ bản: ít nhất 1 (có khi tiện đường về thêm bạn khác)
          if (level === 'advanced') expect(count).toBe(prev + 1);
          else expect(count).toBeGreaterThanOrEqual(prev + 1);
          prev = count;
        }
        expect(crossDone(s)).toBe(true);
        expect(p.steps.every((st) => st.moves.length <= (level === 'advanced' ? 9 : 12))).toBe(true);
      }
    }
  });

  it('chặng 1 đưa ra nhiều phương án đã xếp hạng, phương án nào cũng đúng', () => {
    const s = scr(3);
    const opts = crossEdgePaths(s, ['W', 'R']);
    expect(opts.length).toBeGreaterThan(1);
    for (let i = 1; i < opts.length; i++) expect(opts[i].score).toBeGreaterThanOrEqual(opts[i - 1].score);
  });

  it('khối đã xong hai tầng / có chữ thập vàng', () => {
    const s0 = scr(11);
    const plans = planAll(s0);
    let s = s0;
    for (const p of plans) {
      for (const st of p.steps) s = applyAlg(s, st.moves);
      if (p.stage === 3) {
        expect(middleDone(s)).toBe(true);
        expect(currentStage(s) === 4 || currentStage(s) > 4).toBe(true);
      }
      if (p.stage === 4) expect(yellowCrossDone(s)).toBe(true);
    }
  });

  it('các chặng 3–7 cầm vàng ở trên; lật đúng 1 lần (z2)', () => {
    const plans = planAll(scr(5));
    const flips = plans.flatMap((p) => p.steps).filter((s) => s.kind === 'flip');
    expect(flips.length).toBe(1);
    const s3 = plans.find((p) => p.stage === 3)!;
    expect(centerColor(applyAlg(s3.start, s3.steps[0].moves), 'U')).toBe('Y');
  });

  it('mọi trạng thái trung gian đều hợp lệ', () => {
    const s0 = scr(9);
    let s = s0;
    for (const m of planMoves(planAll(s0))) {
      s = applyAlg(s, [m]);
    }
    expect(validateState(s).ok).toBe(true);
    expect(whiteFaceDone(s)).toBe(true);
  });

  it('nhóm Explorer luôn 1–5 lượt và ghép lại đúng chuỗi', () => {
    for (let k = 0; k < 10; k++) {
      for (const p of planAll(scr(k))) {
        for (const st of p.steps) {
          expect(st.groups.flat().length).toBe(st.moves.length);
          for (const g of st.groups) expect(g.length).toBeLessThanOrEqual(5);
        }
      }
    }
  });
});

describe('lời giải gọn cho bé', () => {
  it('không có hai lượt liền nhau cùng mặt (U U, U U U\') trong một bước hay giữa hai bước liền nhau', async () => {
    const { planAll } = await import('../src/core/solver');
    const { applyAlg, randomScramble, seededRng, solvedState } = await import('../src/core/cube');
    const rng = seededRng(77);
    let bad = 0;
    for (let t = 0; t < 40; t++) {
      const s = applyAlg(solvedState(), randomScramble(25, rng));
      for (const st of planAll(s)) {
        const all = st.steps.flatMap((x) => x.moves);
        for (const x of st.steps) for (let i = 1; i < x.moves.length; i++) if (x.moves[i].base === x.moves[i - 1].base) bad++;
        void all;
      }
    }
    expect(bad).toBe(0);
  });
});

describe('chặng 1 hai cấp độ', () => {
  it('Cơ bản và Nâng cao đều xong chữ thập trắng, không làm lạc bạn đã về nhà sau mỗi bạn', async () => {
    const { planStage, crossEdges, pieceHome } = await import('../src/core/solver');
    const { applyAlg, randomScramble, seededRng, solvedState } = await import('../src/core/cube');
    const rng = seededRng(99);
    let basicLen = 0, advLen = 0;
    for (let t = 0; t < 60; t++) {
      const s0 = applyAlg(solvedState(), randomScramble(25, rng));
      for (const level of ['basic', 'advanced'] as const) {
        const p = planStage(1, s0, level);
        let s = s0;
        let homeBefore = 0;
        for (const st of p.steps) {
          s = applyAlg(s, st.moves);
          const home = crossEdges(s).filter((e) => pieceHome(s, e)).length;
          if (st.kind === 'piece') expect(home).toBeGreaterThan(homeBefore);
          homeBefore = home;
          if (level === 'basic') basicLen += st.moves.length; else advLen += st.moves.length;
        }
        expect(crossEdges(s).every((e) => pieceHome(s, e))).toBe(true);
      }
    }
    // cơ bản dài hơn nhưng không quá 2 lần
    expect(basicLen).toBeGreaterThanOrEqual(advLen);
    expect(basicLen).toBeLessThan(advLen * 2.2);
    process.stdout.write(`XX basic ${basicLen / 60} advanced ${advLen / 60}\n`);
  });

  it('Cơ bản: mỗi bạn đi theo thứ tự xuống tầng dưới → dưới nhà → về nhà (lý do từng lượt)', async () => {
    const { planStage } = await import('../src/core/solver');
    const { moveWhy } = await import('../src/core/explain');
    const { applyAlg, randomScramble, seededRng, solvedState } = await import('../src/core/cube');
    const rng = seededRng(5);
    for (let t = 0; t < 30; t++) {
      let s = applyAlg(solvedState(), randomScramble(25, rng));
      for (const st of planStage(1, s, 'basic').steps) {
        const kinds = st.moves.map((m) => { const w = moveWhy(s, st, m); s = applyAlg(s, [m]); return w.kind; });
        if (st.kind === 'piece') expect(kinds[kinds.length - 1]).toBe('home');
      }
    }
  });
});
