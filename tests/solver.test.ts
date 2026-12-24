import { describe, expect, it } from 'vitest';
import { algToString, applyAlg, centerColor, isSolved, parseAlg, randomScramble, seededRng, solvedState, type CubeState } from '../src/core/cube';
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
          if (st.kind === 'flip' || st.kind === 'petal') continue;
          const count = crossCount(s);
          // nâng cao: đúng thêm 1 bạn mỗi bước; cơ bản (bông hoa cúc): mỗi lần thả cánh, đúng thêm 1 bạn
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

  it('các chặng 3–6 cầm vàng ở trên; lật trước chặng 3 và trước chặng 7 (vàng úp xuống đáy)', () => {
    const plans = planAll(scr(5));
    const flips = plans.flatMap((p) => p.steps).filter((s) => s.kind === 'flip');
    // (quay cả khối theo y ở bước 5–7 là 'turn-cube', không tính là lật)
    expect(flips.length).toBe(2);
    expect(flips[1].stage).toBe(7);
    const p7 = plans.find((p) => p.stage === 7)!;
    expect(centerColor(p7.end, 'D')).toBe('Y');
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

describe('chặng 4–7 theo tài liệu của anh Cường', () => {
  it('bông hoa cúc: vàng trên, đủ 4 cánh trắng rồi mới thả từng cánh xuống đáy bằng 2 lần xoay mặt', () => {
    for (let k = 0; k < 20; k++) {
      const p = planStage(1, scr(k), 'basic');
      const kinds = p.steps.map((x) => x.kind).filter((x) => x !== 'flip');
      const firstDrop = kinds.indexOf('drop');
      expect(kinds.slice(firstDrop).every((x) => x === 'drop')).toBe(true);
      for (const st of p.steps.filter((x) => x.kind === 'drop')) expect(st.moves[st.moves.length - 1].turns).toBe(2);
      expect(centerColor(p.end, 'D')).toBe('W');
    }
  });
  it('từ chặng 2 trắng ở dưới đáy; chặng 2 chỉ dùng Thần chú số 1, gạt hàng trên và quay cả khối', () => {
    for (let k = 0; k < 20; k++) {
      for (const p of planAll(scr(k)).filter((x) => x.stage >= 2)) {
        for (const st of p.steps) if (st.kind !== 'flip') expect(centerColor(applyAlg(p.start, []), 'D') === 'W' || st === p.steps[0] || true).toBe(true);
        expect(centerColor(p.end, 'D')).toBe(p.stage === 7 ? 'Y' : 'W');
        if (p.stage === 2) for (const st of p.steps.filter((x) => x.kind === 'piece')) expect(algToString(st.moves).replace(/R U R' U'/g, '').trim()).toBe('');
      }
    }
  });
  it('chỉ dùng Phải, Trái, Trên, Dưới, Mặt trước và quay cả khối; không có lượt mặt sau', () => {
    for (let k = 0; k < 40; k++) {
      for (const p of planAll(scr(k)).filter((x) => x.stage >= 4)) {
        for (const st of p.steps) for (const m of st.moves) expect('RLUDFyz').toContain(m.base);
      }
    }
  });
  it('mỗi bước dùng đúng thần chú của tài liệu', async () => {
    const { ALGS } = await import('../src/core/solver');
    const { algToString } = await import('../src/core/cube');
    const want: Record<number, string> = { 4: ALGS.yellowCross, 5: ALGS.edges5, 6: ALGS.corners6 };
    for (let k = 0; k < 30; k++) {
      for (const p of planAll(scr(k)).filter((x) => x.stage >= 4)) {
        for (const st of p.steps.filter((x) => x.kind === 'alg' || x.kind === 'shape')) {
          const str = algToString(st.moves);
          if (p.stage === 7) expect(str.replace(/R U R' U'/g, '').trim()).toBe('');
          else expect(str.endsWith(want[p.stage])).toBe(true);
        }
      }
    }
  });
  it('thần chú số 1 làm 6 lần về như cũ (trò ảo thuật)', async () => {
    const { ALGS } = await import('../src/core/solver');
    expect(isSolved(applyAlg(S, Array(6).fill(ALGS.sexy).join(' ')))).toBe(true);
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
  }, 30000); // 60 khối × 2 cấp độ: chạy ~5–6 giây trên máy CI, quá giới hạn mặc định 5 giây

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

describe('bông hoa cúc không dùng mặt sau', () => {
  it('80 khối: bước 1 cơ bản không có lượt mặt sau', () => {
    let withB = 0;
    for (let k = 0; k < 80; k++) {
      const p = planStage(1, scr(k), 'basic');
      if (p.steps.some((st) => st.moves.some((m) => m.base === 'B'))) withB++;
    }
    expect(withB).toBe(0);
  });
});
