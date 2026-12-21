/**
 * Bài 3–6 trên Rubik ảo (theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé"): bé tự gạt hàng trên, quay cả khối
 * để cầm đúng chỗ, nhận ra hình, rồi bấm một nút thần chú: cả chuỗi tự xoay trên khối 3D.
 * Gợi ý lấy từ bộ giải (src/core/spellPractice.ts), nên luôn khớp với phần Học.
 */
import { FACELETS, applyMove, parseAlg, type CubeState, type Move } from '../core/cube';
import { ALGS, SPELL_NAME, type StageId } from '../core/solver';
import { GOAL_SPELLS, GOAL_STAGES, goalDone, makeSpellHinter, makeSpellTask, type SpellHint, type SpellKey } from '../core/spellPractice';
import { moveShort, moveSpoken } from '../core/moveText';
import { load } from '../store';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear, svg } from './dom';
import { icon } from './icons';
import { colorToggle, explainOnTap, teacher, topBar } from './components';
import { moveIcon } from './pad';
import { llCasePics, yellowShapes } from './player';
import type { Screen } from './router';

const GOAL_TITLE: Record<number, string> = { 3: 'Hoàn thành tầng giữa', 4: 'Tạo chữ thập vàng', 5: 'Ghép màu các cánh vàng', 6: 'Góc vàng về nhà và quay lên' };
const GOAL_SAY: Record<number, string> = {
  3: 'Con tìm bạn ở hàng trên không có màu vàng. Gạt hàng trên cho bạn ấy thành chữ T, quay cả khối cho chữ T ra trước, rồi chọn thần chú sang trái hay sang phải nhé.',
  4: 'Con nhìn mặt vàng: chấm, chữ L hay đường thẳng? Cầm đúng chỗ rồi bấm Thần chú số 4 nhé.',
  5: 'Con gạt hàng trên cho nhiều cánh vàng khớp màu nhất. Hai cánh kề nhau thì để ở sau và bên phải, rồi bấm Thần chú số 5 nhé.',
  6: 'Con tìm góc vàng đã đúng nhà, quay cả khối cho góc ấy ở trên, bên phải, phía trước, rồi bấm Thần chú số 6. Sau đó dùng Thần chú số 7 để quay màu vàng lên trên.',
};
const SHORT_GOAL: Record<number, string> = {
  3: 'Chữ T ra trước, rồi chọn thần chú',
  4: 'Nhận hình, cầm đúng, Thần chú số 4',
  5: 'Cánh khớp màu ở sau và phải, Thần chú số 5',
  6: 'Góc đúng nhà ở trên-phải-trước',
};

const Y_LEFT: Move = { base: 'y', turns: 1 };
const Y_RIGHT: Move = { base: 'y', turns: -1 };
const U_LEFT: Move = { base: 'U', turns: 1 };
const U_RIGHT: Move = { base: 'U', turns: -1 };

/** Nút "Quay cả khối": cả 9 ô tím, mũi tên dài ngang giữa (khác "Trên ←" chỉ tô hàng trên). */
function cubeTurnIcon(m: Move, size = 58): SVGSVGElement {
  const left = m.turns === 1;
  const cell = 16, gap = 3, o = 6;
  const rects = Array.from({ length: 9 }, (_, i) => `<rect x="${o + (i % 3) * (cell + gap)}" y="${o + Math.floor(i / 3) * (cell + gap)}" width="${cell}" height="${cell}" rx="3.5" fill="#6D3FD1"/>`).join('');
  const y = 33, [x0, x1] = left ? [60, 6] : [6, 60], s = left ? 1 : -1;
  const d = `M${x0} ${y - 14} L${x1} ${y - 14} M${x1 + 9 * s} ${y - 23} L${x1} ${y - 14} L${x1 + 9 * s} ${y - 5} M${x0} ${y + 14} L${x1} ${y + 14} M${x1 + 9 * s} ${y + 5} L${x1} ${y + 14} L${x1 + 9 * s} ${y + 23}`;
  return svg(`<svg viewBox="0 0 66 66" width="${size}" height="${size}" aria-hidden="true">${rects}<path d="${d}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#FF8A00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`, 'mvicon');
}

/** Các ô cần nhìn khi tô "Màu cần xem": bài 3 xem tầng trên và tầng giữa, bài 4–6 xem tầng trên. */
function focusOf(goal: number): number[] {
  return FACELETS.filter((f) => (goal === 3 ? f.pos[1] >= 0 : f.pos[1] === 1)).map((f) => f.index);
}

export function spellPracticeScreen(goal: number, onBack: () => void, goalImg: (g: number, size: number) => Element): Screen {
  const root = h('div', { class: 'screen play spellp' });
  const gl = h('div', { class: 'gl' });
  let task = makeSpellTask(goal);
  let cube: CubeState = task.start;
  let hinter = makeSpellHinter(goal);
  const view = new CubeView(gl, cube);
  view.greyOut = load().settings.fullColor !== true;
  view.autoTurn = false;
  view.setFit(2.7);
  let history: CubeState[] = [];
  let busy = false;
  let won = false;
  let spells = 0;
  let shown: SpellHint | undefined; // gợi ý bé đã bấm xem
  let lost = false;

  const newTask = () => {
    task = makeSpellTask(goal);
    cube = task.start;
    hinter = makeSpellHinter(goal);
    history = [];
    won = false;
    spells = 0;
    shown = undefined;
    lost = false;
    render();
    say(GOAL_SAY[goal]);
  };

  const after = () => {
    busy = false;
    shown = undefined;
    lost = false;
    if (goalDone(goal, cube)) {
      won = true;
      say(`Giỏi quá! Con xong bài ${goal} rồi! Con dùng ${spells} lần thần chú.`, true);
    }
    render();
  };

  async function turn(m: Move) {
    if (busy || won) return;
    busy = true;
    view.showArrow(undefined);
    say(moveSpoken(m));
    await view.animateMove(m, 600);
    history.push(cube);
    cube = applyMove(cube, m);
    after();
  }

  async function cast(k: SpellKey) {
    if (busy || won) return;
    busy = true;
    view.showArrow(undefined);
    say(SPELL_NAME[k]);
    render();
    history.push(cube);
    for (const m of parseAlg(ALGS[k])) {
      view.showArrow(m);
      await new Promise((r) => setTimeout(r, 120));
      await view.animateMove(m, 420);
      cube = applyMove(cube, m);
    }
    spells++;
    view.showArrow(undefined);
    after();
  }

  const showHint = () => {
    const hi = hinter(cube);
    if (!hi) {
      lost = true;
      render();
      say('Cô chưa thấy đường từ chỗ này. Con bấm Hoàn tác rồi thử lại nhé.', true);
      return;
    }
    shown = hi;
    render();
    say(hi.kind === 'move' ? `Thử nút có viền cam: ${moveSpoken(hi.move)}. ${hi.say}` : `Bấm ${SPELL_NAME[hi.key]} nhé. ${hi.say}`, true);
  };

  const same = (a?: Move, b?: Move) => !!a && !!b && a.base === b.base && a.turns === b.turns;
  const hintMove = () => (shown?.kind === 'move' ? shown.move : undefined);

  const moveBtn = (m: Move, ic: SVGSVGElement, label: string) =>
    h('button', {
      class: 'padbtn' + (same(hintMove(), m) ? ' hint' : ''),
      'aria-label': label,
      disabled: won || busy ? true : undefined,
      on: { click: () => turn(m) },
    }, ic, h('span', { class: 'padlbl' }, label));

  /** Nút thần chú: tên + chuỗi lượt bằng hình nhỏ. Bấm là cả chuỗi tự xoay. */
  const spellBtn = (k: SpellKey) => {
    const seq = parseAlg(ALGS[k]);
    return h('button', {
      class: 'spellbtn' + (shown?.kind === 'spell' && shown.key === k ? ' hint' : ''),
      'aria-label': `${SPELL_NAME[k]}: ${seq.map(moveShort).join(', ')}`,
      disabled: won || busy ? true : undefined,
      on: { click: () => cast(k) },
    },
      h('b', {}, '✨ ' + SPELL_NAME[k]),
      h('span', { class: 'spellseq', 'aria-hidden': 'true' }, ...seq.map((m) => moveIcon(m, 24))),
    );
  };

  /** Hình nhận dạng: bài 4 là các hình trên mặt vàng; bài 5–6 là hình của tài liệu. */
  const casePics = (hi: SpellHint | undefined): Element | null => {
    if (goal === 4) return explainOnTap(yellowShapes(cube), () => 'Chấm: 1 lần thần chú. Chữ L: để ở sau, bên trái. Đường thẳng: để nằm ngang. Lên chữ thập là xong.');
    if (goal === 3) return null;
    const stage: StageId = hi?.stage ?? GOAL_STAGES[goal][0];
    return llCasePics({ stage, say: hi?.say ?? '' });
  };

  function render() {
    clear(root);
    view.setState(cube);
    view.setMarks({ focus: focusOf(goal) });
    view.showArrow(busy ? undefined : hintMove());
    const hi = won ? undefined : hinter(cube);
    const goalCard = explainOnTap(h('div', { class: 'card goal ov-goal spgoal', role: 'img', 'aria-label': `Mục tiêu: ${GOAL_TITLE[goal]}` }, goalImg(goal, innerWidth <= 640 ? 50 : 84)), () => `Mục tiêu: ${GOAL_TITLE[goal]}. ${GOAL_SAY[goal]}`);
    const msg = won
      ? teacher(`🎉 Xong bài ${goal}!`, `Con dùng ${spells} lần thần chú. Làm bài mới nhé!`, false)
      : lost
        ? teacher('Cô chưa thấy đường từ chỗ này', 'Bấm Hoàn tác rồi thử lại nhé.', false)
        : shown
          ? teacher(shown.kind === 'move' ? `👉 ${moveShort(shown.move)}` : `👉 ${SPELL_NAME[shown.key]}`, shown.say, false)
          : teacher(SHORT_GOAL[goal], `Bấm 💡 nếu cần cô gợi ý. (${spells} lần thần chú)`, false);
    root.append(
      topBar(`🎮 Bài ${goal}: ${GOAL_TITLE[goal]}`, () => onBack()),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d sp3d', 'aria-label': 'Rubik 3D' }, gl, goalCard, colorToggle(view, () => render())),
        h('div', { class: 'col' },
          msg,
          casePics(shown ?? hi),
          h('div', { class: 'pad sppad', role: 'group', 'aria-label': 'Gạt hàng trên và quay cả khối' },
            moveBtn(U_LEFT, moveIcon(U_LEFT), moveShort(U_LEFT)),
            moveBtn(U_RIGHT, moveIcon(U_RIGHT), moveShort(U_RIGHT)),
            moveBtn(Y_LEFT, cubeTurnIcon(Y_LEFT), 'Cả khối ←'),
            moveBtn(Y_RIGHT, cubeTurnIcon(Y_RIGHT), 'Cả khối →'),
          ),
          h('div', { class: 'spells' }, ...GOAL_SPELLS[goal].map(spellBtn)),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; won = false; shown = undefined; lost = false; render(); say('Hoàn tác'); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: won || busy ? true : undefined, on: { click: showHint } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow' + (won ? ' hot' : ''), disabled: busy ? true : undefined, on: { click: newTask } }, icon('shuffle'), h('span', { class: 'padlbl' }, 'Bài mới')),
          ),
        ),
      ),
    );
  }

  render();
  say(GOAL_SAY[goal]);
  return { el: root, dispose: () => view.dispose() };
}
