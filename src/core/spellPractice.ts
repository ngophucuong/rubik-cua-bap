/**
 * Bài tập trên Rubik ảo cho bước 1 (bông hoa cúc) và bước 3–7 (theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé" của anh Cường):
 * bé tự gạt hàng trên, quay cả khối, rồi chọn đúng thần chú. Thần chú là một nút: bấm là cả chuỗi tự xoay.
 * Gợi ý lấy từ bộ giải (planStage), nên luôn khớp với phần Học.
 */
import { applyAlg, parseAlg, randomScramble, solvedState, type CubeState, type Move } from './cube';
import { ALGS, STAGE_GOAL, currentStage, planStage, type StageId, type StepKind } from './solver';

export type SpellKey = keyof typeof ALGS;

/** Bài tập số g (3..6) dùng các chặng nào. Bài 6 gộp chặng 6 và 7. */
export const GOAL_STAGES: Record<number, StageId[]> = { 1: [1], 3: [3], 4: [4], 5: [5], 6: [6, 7] };
/** Các nút thần chú của từng bài. */
export const GOAL_SPELLS: Record<number, SpellKey[]> = { 1: [], 3: ['middleLeft', 'middleRight'], 4: ['yellowCross'], 5: ['edges5'], 6: ['corners6', 'twist7'] };

export interface SpellTask { goal: number; start: CubeState }

/** Tạo khối đang ở đúng đầu bài g: xáo ngẫu nhiên rồi cho bộ giải làm sẵn các chặng trước. */
export function makeSpellTask(goal: number, rng: () => number = Math.random): SpellTask {
  const first = GOAL_STAGES[goal][0];
  for (let k = 0; k < 50; k++) {
    let s = applyAlg(solvedState(), randomScramble(25, rng));
    for (let guard = 0; guard < 8; guard++) {
      const cur = currentStage(s);
      if (cur === 8 || cur >= first) break;
      const p = planStage(cur as StageId, s);
      s = p.end;
    }
    if (currentStage(s) === first) {
      // bông hoa cúc (bài 1): cầm vàng trên ngay từ đầu, như tài liệu; bước 3–7 đã vàng trên sẵn
      if (goal === 1) s = applyAlg(s, 'z2');
      return { goal, start: s };
    }
  }
  throw new Error('không tạo được bài');
}

/** Khối đang ở đúng đầu chặng `stage` (để bố mẹ xem thử chặng bất kỳ trên Rubik ảo). */
export function makeStageStart(stage: StageId, rng: () => number = Math.random): CubeState {
  for (let k = 0; k < 50; k++) {
    let s = applyAlg(solvedState(), randomScramble(25, rng));
    for (let guard = 0; guard < 8; guard++) {
      const cur = currentStage(s);
      if (cur === 8 || cur >= stage) break;
      s = planStage(cur as StageId, s).end;
    }
    if (currentStage(s) === stage) return s;
  }
  throw new Error('không tạo được khối cho chặng ' + stage);
}

export function goalDone(goal: number, s: CubeState): boolean {
  const st = GOAL_STAGES[goal];
  return STAGE_GOAL[st[st.length - 1]](s);
}

export type SpellHint = ({ kind: 'move'; move: Move } | { kind: 'spell'; key: SpellKey }) & { say: string; stage: StageId; step: StepKind };

const sameMoves = (a: Move[], b: Move[]) => a.length === b.length && a.every((m, i) => m.base === b[i].base && m.turns === b[i].turns);
const endsWith = (ms: Move[], tail: Move[]) => ms.length >= tail.length && sameMoves(ms.slice(ms.length - tail.length), tail);

/** Tách các bước của bộ giải thành việc bé làm: từng lượt (gạt hàng trên, quay khối) hoặc một thần chú. */
function actionsOf(goal: number, s0: CubeState): { hint: SpellHint; before: string }[] {
  const out: { hint: SpellHint; before: string }[] = [];
  let s = s0;
  const push = (h: SpellHint) => {
    // lượt vừa rồi và lượt này ngược nhau (vd. cuối bước cánh hoa và đầu bước thả cánh): bỏ cả hai
    const last = out[out.length - 1];
    if (h.kind === 'move' && last?.hint.kind === 'move' && last.hint.move.base === h.move.base && last.hint.move.turns === -h.move.turns) {
      out.pop();
      s = last.before.split('') as CubeState;
      return;
    }
    out.push({ hint: h, before: s.join('') });
    s = h.kind === 'move' ? applyAlg(s, [h.move]) : applyAlg(s, ALGS[h.key]);
  };
  for (const st of GOAL_STAGES[goal]) {
    if (STAGE_GOAL[st](s)) continue;
    const plan = planStage(st, s);
    for (const step of plan.steps) {
      let ms = step.moves;
      // tách các thần chú ở cuối (bước 7 lặp nhiều lần)
      const tail: SpellKey[] = [];
      for (let guard = 0; guard < 8; guard++) {
        const key = GOAL_SPELLS[goal].find((k) => endsWith(ms, parseAlg(ALGS[k])));
        if (!key) break;
        tail.unshift(key);
        ms = ms.slice(0, ms.length - parseAlg(ALGS[key]).length);
      }
      // bàn xoay chỉ có 1/4 vòng: lượt 2 lần tách thành 2 lượt
      for (const m of ms) for (const q of m.turns === 2 ? [{ base: m.base, turns: 1 } as Move, { base: m.base, turns: 1 } as Move] : [m]) push({ kind: 'move', move: q, say: step.say, stage: st, step: step.kind });
      for (const k of tail) push({ kind: 'spell', key: k, say: step.say, stage: st, step: step.kind });
    }
  }
  return out;
}

/**
 * Gợi ý cho bài g. Giữ kế hoạch đã tính: ở bước 7, giữa chừng hai tầng dưới trông như hỏng nên không tính lại được.
 * Bé làm khác kế hoạch thì tính lại từ khối hiện tại; không tính được thì trả undefined (nên Hoàn tác).
 */
export function makeSpellHinter(goal: number) {
  let plan: { hint: SpellHint; before: string }[] = [];
  return (s: CubeState): SpellHint | undefined => {
    if (goalDone(goal, s)) return undefined;
    const key = s.join('');
    // lấy chỗ xa nhất trong kế hoạch có cùng khối (không quay vòng)
    let i = -1;
    plan.forEach((a, k) => { if (a.before === key) i = k; });
    if (i >= 0) return plan[i].hint;
    const cur = currentStage(s);
    if (cur === 8 || !GOAL_STAGES[goal].includes(cur as StageId)) return undefined;
    try { plan = actionsOf(goal, s); } catch { return undefined; }
    return plan[0]?.hint;
  };
}

/** Gợi ý một lần (không nhớ kế hoạch). */
export function spellHint(goal: number, s: CubeState): SpellHint | undefined {
  return makeSpellHinter(goal)(s);
}
