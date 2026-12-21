/**
 * Lộ trình "Chỉ một thần chú" (theo video solv3D anh Cường gửi 21/12): sau chữ thập trắng, cả khối chỉ dùng
 * Thần chú số 1 tay phải (Phải lên – Trên sang trái – Phải xuống – Trên sang phải = R U R' U')
 * và bản tay trái soi gương (Mặt trước quay trái – Trên sang phải – Mặt trước quay phải – Trên sang trái = F' U' F U).
 * Cầm: trắng dưới đáy, vàng trên; riêng bước 8 lật ngược (vàng xuống dưới).
 *
 *  3. Góc trắng: góc ở trên-trước-phải, ngay trên nhà → lặp tay phải đến khi vào (tối đa 5 lần).
 *  4. Tầng giữa: tìm "chữ T". Nhà ở trước-phải. T ở mặt trước → Trên sang trái, tay phải, tay trái.
 *     T ở mặt phải → Trên sang phải, quay khối cho T ra trước... (ở đây: Trên sang phải, tay trái, tay phải).
 *  5. Dấu cộng vàng: Mặt trước quay phải, tay phải, Mặt trước quay trái (gọi là "kẹp").
 *  6. Khớp cạnh vàng: cạnh khớp để phía trước; tay phải, Trên × 2, tay phải, Trên sang trái, tay phải.
 *  7. Góc vàng về chỗ: tay phải × 3 rồi tay trái × 3.
 *  8. Lật khối, góc dưới-trước-phải: lặp tay phải đến khi vàng quay xuống; chỉ xoay tầng dưới để đổi góc.
 */
import { applyAlg, findPiece, pieceAt, isSolved, parseAlg, type Color, type CubeState, type Move } from './cube';
import { yellowEdges, yellowCorners, cornerAtHome, cornersPlaced, homePos, middleDone, middleEdges, pieceHome, whiteCorners, whiteFaceDone, yellowCrossDone, yellowEdgesHome, crossDone } from './solver';

export type OneKey = 'rh' | 'lh';
export const ONE_ALGS: Record<OneKey, string> = { rh: "R U R' U'", lh: "F' U' F U" };
export const ONE_NAME: Record<OneKey, string> = { rh: 'Thần chú tay phải', lh: 'Thần chú tay trái' };

export type OneStep = 3 | 4 | 5 | 6 | 7 | 8;
export const ONE_STEPS: { id: OneStep; name: string; short: string }[] = [
  { id: 3, name: 'Góc trắng', short: 'Lặp tay phải đến khi góc vào nhà' },
  { id: 4, name: 'Tầng giữa', short: 'Tìm chữ T, rồi tay phải – tay trái' },
  { id: 5, name: 'Dấu cộng vàng', short: 'Kẹp tay phải giữa Mặt trước quay phải và quay trái' },
  { id: 6, name: 'Khớp cạnh vàng', short: 'Cạnh khớp ra trước: tay phải, Trên ×2, tay phải, Trên, tay phải' },
  { id: 7, name: 'Góc vàng về chỗ', short: 'Tay phải 3 lần, tay trái 3 lần' },
  { id: 8, name: 'Xoay góc vàng', short: 'Lật khối, lặp tay phải đến khi vàng quay xuống' },
];

/** target: các viên đang làm ở bước này (⭐ viên, 🏠 nhà của nó). */
export type OneAction = ({ kind: 'move'; move: Move } | { kind: 'spell'; key: OneKey }) & { step: OneStep; say: string; target?: Color[][] };

/** Mỗi bước xong khi nào (bước 8: cả khối). */
export const ONE_GOAL: Record<OneStep, (s: CubeState) => boolean> = {
  3: whiteFaceDone, 4: middleDone, 5: yellowCrossDone, 6: yellowEdgesHome, 7: cornersPlaced, 8: isSolved,
};
/** Bước đang làm (9 = xong). Giữa bước 8 tầng dưới trông như hỏng: chỉ dùng khi chưa vào bước 8. */
export function oneStepOf(s: CubeState): OneStep | 9 {
  if (isSolved(s)) return 9;
  for (const st of [3, 4, 5, 6, 7] as OneStep[]) if (!ONE_GOAL[st](s)) return st;
  return 8;
}

const M = (a: string): Move => parseAlg(a)[0];
const yq = (j: number): Move[] => (j === 0 ? [] : j === 1 ? [M('y')] : j === 2 ? [M('y'), M('y')] : [M("y'")]);
const uq = (k: number): Move[] => (k === 0 ? [] : k === 1 ? [M('U')] : k === 2 ? [M('U'), M('U')] : [M("U'")]);
const dq = (k: number): Move[] => (k === 0 ? [] : k === 1 ? [M('D')] : k === 2 ? [M('D'), M('D')] : [M("D'")]);
const same = (a: readonly number[], b: readonly number[]) => a[0] === b[0] && a[1] === b[1] && a[2] === b[2];

type Act = ({ kind: 'move'; move: Move } | { kind: 'spell'; key: OneKey }) & { target?: Color[][] };
let lastTarget: Color[][] | undefined;
const mv = (ms: Move[]): Act[] => ms.map((move) => ({ kind: 'move', move }));
const sp = (key: OneKey, n = 1): Act[] => Array.from({ length: n }, () => ({ kind: 'spell', key }));
const KEP: Act[] = [...mv([M('F')]), ...sp('rh'), ...mv([M("F'")])];
function run(s: CubeState, acts: Act[]): CubeState {
  let t = s;
  for (const a of acts) t = a.kind === 'move' ? applyAlg(t, [a.move]) : applyAlg(t, ONE_ALGS[a.key]);
  return t;
}
const cost = (acts: Act[]) => acts.length;

/** Bước 3: một góc trắng. */
function cornerRoutine(s: CubeState): Act[] | undefined {
  const done = whiteCorners(s).filter((c) => pieceHome(s, c));
  const keep = (t: CubeState) => crossDone(t) && done.every((c) => pieceHome(t, c));
  let best: Act[] | undefined;
  for (const c of whiteCorners(s).filter((c) => !pieceHome(s, c))) {
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) {
      const pre = [...mv(yq(j)), ...mv(uq(k))];
      const t = run(s, pre);
      if (!same(findPiece(t, c)!.piece.pos, [1, 1, 1]) || !same(homePos(t, c), [1, -1, 1])) continue;
      let u = t;
      for (let n = 1; n <= 5; n++) {
        u = run(u, sp('rh'));
        if (pieceHome(u, c) && keep(u)) {
          const acts = [...pre, ...sp('rh', n)];
          if (!best || cost(acts) < cost(best)) { best = acts; lastTarget = [c]; }
          break;
        }
      }
    }
  }
  if (best) return best;
  // không góc trắng nào ở tầng trên: góc kẹt dưới sai chỗ → đưa ra trước-phải, tay phải 1 lần để nhấc lên
  for (const c of whiteCorners(s).filter((c) => !pieceHome(s, c))) {
    for (let j = 0; j < 4; j++) {
      const t = run(s, mv(yq(j)));
      if (same(findPiece(t, c)!.piece.pos, [1, -1, 1])) { lastTarget = [c]; return [...mv(yq(j)), ...sp('rh')]; }
    }
  }
  return undefined;
}

const RIGHT_IN: Act[] = [...mv([M('U')]), ...sp('rh'), ...sp('lh')]; // T ở mặt trước
const LEFT_IN: Act[] = [...mv([M("U'")]), ...sp('lh'), ...sp('rh')]; // T ở mặt phải

/** Bước 4: một cạnh tầng giữa. */
function middleRoutine(s: CubeState): Act[] | undefined {
  const done = middleEdges(s).filter((e) => pieceHome(s, e));
  const keep = (t: CubeState) => whiteFaceDone(t) && done.every((e) => pieceHome(t, e));
  let best: Act[] | undefined;
  for (const e of middleEdges(s).filter((e) => !pieceHome(s, e))) {
    for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) for (const ins of [RIGHT_IN, LEFT_IN]) {
      const pre = [...mv(yq(j)), ...mv(uq(k))];
      const t = run(s, pre);
      if (!same(homePos(t, e), [1, 0, 1])) continue;
      const pos = findPiece(t, e)!.piece.pos;
      if (!(ins === RIGHT_IN ? same(pos, [0, 1, 1]) : same(pos, [1, 1, 0]))) continue;
      const u = run(t, ins);
      if (pieceHome(u, e) && keep(u)) {
        const acts = [...pre, ...ins];
        if (!best || cost(acts) < cost(best)) { best = acts; lastTarget = [e]; }
      }
    }
  }
  if (best) return best;
  // cạnh kẹt ở tầng giữa sai chỗ/bị lật: đưa ra trước-phải, làm một lần để nhấc lên
  for (const e of middleEdges(s).filter((e) => !pieceHome(s, e))) {
    for (let j = 0; j < 4; j++) {
      const t = run(s, mv(yq(j)));
      if (same(findPiece(t, e)!.piece.pos, [1, 0, 1])) { lastTarget = [e]; return [...mv(yq(j)), ...RIGHT_IN]; }
    }
  }
  return undefined;
}

const STEP6: Act[] = [...sp('rh'), ...mv([M('U'), M('U')]), ...sp('rh'), ...mv([M('U')]), ...sp('rh')];
const STEP7: Act[] = [...sp('rh', 3), ...sp('lh', 3)];

/** Bước 8: lật khối (vàng xuống), từng góc dưới-trước-phải lặp tay phải đến khi vàng ở mặt dưới; chỉ xoay tầng dưới. */
export const FLIP: Move = { base: 'z', turns: 2 };
const flipped = (s: CubeState) => s[4] === 'W';
function twistAll(s0: CubeState): Act[] {
  const acts: Act[] = [];
  let s = s0;
  if (!flipped(s)) { acts.push(...mv([FLIP])); s = run(s, mv([FLIP])); }
  const Y = s[31]; // tâm dưới lúc này là vàng
  // mặt D (chỉ số 27..35) giờ là vàng; góc dưới-trước-phải là ô D hàng 0 cột 2 (F ở trên khi nhìn D)
  const DFR = 27 + 2;
  for (let n = 0; n < 4; n++) {
    // tìm góc chưa vàng xuống, gạt tầng dưới cho nó ra trước-phải
    let k = 0;
    for (; k < 4; k++) if (run(s, mv(dq(k)))[DFR] !== Y) break;
    if (k === 4) break;
    const t0 = run(s, mv(dq(k)));
    const tg = [pieceAt([1, -1, 1]).facelets.map((i) => t0[i])];
    acts.push(...mv(dq(k)).map((a) => ({ ...a, target: tg })));
    s = t0;
    let r = 0;
    while (s[DFR] !== Y && r < 6) { acts.push(...sp('rh').map((a) => ({ ...a, target: tg }))); s = run(s, sp('rh')); r++; }
  }
  for (let k = 0; k < 4; k++) if (isSolved(run(s, mv(dq(k))))) { acts.push(...mv(dq(k))); return acts; }
  throw new Error('bước 8 không giải xong');
}

const SAY: Record<OneStep, string> = {
  3: 'Đưa góc trắng ra trên-trước-phải, ngay trên nhà của nó, rồi lặp thần chú tay phải đến khi góc vào nhà.',
  4: 'Tìm chữ T: cạnh không có màu vàng, màu bên trùng tâm bên dưới. Nhà ở trước-phải. T ở mặt trước thì Trên sang trái, tay phải, tay trái. T ở mặt phải thì Trên sang phải, tay trái, tay phải.',
  5: 'Kẹp thần chú: Mặt trước quay phải, tay phải, Mặt trước quay trái. Làm đến khi có dấu cộng vàng.',
  6: 'Gạt mặt trên cho đúng một cạnh khớp màu, quay khối cho cạnh đó ra phía trước. Tay phải, Trên sang trái hai lần, tay phải, Trên sang trái, tay phải. Chưa xong thì làm lại.',
  7: 'Góc đã đúng chỗ để ở trước-phải. Tay phải 3 lần, rồi tay trái 3 lần.',
  8: 'Lật ngược khối cho vàng xuống dưới. Góc dưới-trước-phải: lặp tay phải đến khi vàng quay xuống. Chỉ xoay tầng dưới để đổi góc.',
};

/** Kế hoạch từ khối s (trắng dưới, vàng trên, chữ thập trắng đã xong) tới khi giải xong. */
export function planOneSpell(s0: CubeState): OneAction[] {
  const out: OneAction[] = [];
  let s = s0;
  const add = (st: OneStep, acts: Act[], target?: Color[][]) => { for (const a of acts) out.push({ ...a, step: st, say: SAY[st], target: a.target ?? target }); s = run(s, acts); };
  if (flipped(s)) { if (!isSolved(s)) add(8, twistAll(s)); return out; }
  for (let guard = 0; guard < 8 && !whiteFaceDone(s); guard++) { const a = cornerRoutine(s); if (!a) throw new Error('bước 3'); add(3, a, lastTarget); }
  for (let guard = 0; guard < 10 && !middleDone(s); guard++) { const a = middleRoutine(s); if (!a) throw new Error('bước 4'); add(4, a, lastTarget); }
  if (!yellowCrossDone(s)) {
    // chấm: làm luôn; chữ L: hai cánh ở sau và trái; đường thẳng: nằm ngang
    for (let guard = 0; guard < 4 && !yellowCrossDone(s); guard++) {
      const Y = s[4];
      const bits = (t: CubeState) => [1, 3, 5, 7].map((i) => t[i] === Y);
      let pre: Act[] = [];
      for (let k = 0; k < 4; k++) {
        const [b, l, r, f] = bits(run(s, mv(uq(k))));
        const n = [b, l, r, f].filter(Boolean).length;
        if (n === 2 && ((b && l) || (l && r))) { pre = mv(uq(k)); break; }
      }
      add(5, [...pre, ...KEP], yellowEdges(s));
    }
    if (!yellowCrossDone(s)) throw new Error('bước 5');
  }
  if (!yellowEdgesHome(s)) {
    // đúng cách dạy: gạt mặt trên cho đúng 1 cạnh khớp, quay khối cho cạnh đó ra trước, làm; chưa xong thì lặp
    for (let guard = 0; guard < 4 && !yellowEdgesHome(s); guard++) {
      const k = [0, 1, 2, 3].find((k) => yellowEdgesHome(run(s, mv(uq(k)))));
      if (k !== undefined) { add(6, mv(uq(k)), yellowEdges(s)); break; }
      let pre: Act[] = [];
      for (let k = 0; k < 4 && !pre.length; k++) {
        const t = run(s, mv(uq(k)));
        const ok = yellowEdges(t).filter((e) => pieceHome(t, e));
        if (ok.length !== 1) continue;
        for (let j = 0; j < 4; j++) if (same(findPiece(run(t, mv(yq(j))), ok[0])!.piece.pos, [0, 1, 1])) { pre = [...mv(uq(k)), ...mv(yq(j))]; break; }
      }
      add(6, [...pre, ...STEP6], yellowEdges(s));
    }
    if (!yellowEdgesHome(s)) { const k = [0, 1, 2, 3].find((k) => yellowEdgesHome(run(s, mv(uq(k))))); if (k === undefined) throw new Error('bước 6'); add(6, mv(uq(k)), yellowEdges(s)); }
  }
  if (!cornersPlaced(s)) {
    // góc đã đúng chỗ (chưa cần đúng hướng) để ở trên-trước-phải; không có góc nào đúng thì làm ở đâu cũng được
    for (let guard = 0; guard < 5 && !cornersPlaced(s); guard++) {
      let pre: Act[] = [];
      const ok = yellowCorners(s).find((c) => cornerAtHome(s, c));
      if (ok) for (let j = 0; j < 4; j++) if (same(findPiece(run(s, mv(yq(j))), ok)!.piece.pos, [1, 1, 1])) { pre = mv(yq(j)); break; }
      add(7, [...pre, ...STEP7], yellowCorners(s));
    }
    if (!cornersPlaced(s)) throw new Error('bước 7');
  }
  if (!isSolved(s)) add(8, twistAll(s));
  return out;
}

export const runAction = (s: CubeState, a: OneAction | Act): CubeState => (a.kind === 'move' ? applyAlg(s, [a.move]) : applyAlg(s, ONE_ALGS[a.key]));

/** Gợi ý từng việc. Giữ kế hoạch (giữa bước 8 khối trông như hỏng); bé làm khác thì tính lại, không được thì undefined. */
export function makeOneHinter() {
  let plan: { a: OneAction; before: string }[] = [];
  return (s: CubeState): OneAction | undefined => {
    if (isSolved(s)) return undefined;
    const key = s.join('');
    let i = -1;
    plan.forEach((x, k) => { if (x.before === key) i = k; });
    if (i >= 0) return plan[i].a;
    try {
      const acts = planOneSpell(s);
      let t = s;
      plan = acts.map((a) => { const x = { a, before: t.join('') }; t = runAction(t, a); return x; });
      return isSolved(t) ? plan[0]?.a : undefined;
    } catch { plan = []; return undefined; }
  };
}

/** Khối cho bài luyện: chữ thập trắng đã xong (vàng trên), rồi làm sẵn tới đầu bước `from`. */
export function makeOneTask(from: OneStep, startCross: () => CubeState): CubeState {
  for (let k = 0; k < 30; k++) {
    let s = startCross();
    const acts = planOneSpell(s);
    const i = acts.findIndex((a) => a.step === from);
    if (i < 0) continue;
    for (const a of acts.slice(0, i)) s = runAction(s, a);
    return s;
  }
  throw new Error('không tạo được bài');
}

export type { Color };
