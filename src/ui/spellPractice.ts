/**
 * Bài 3–6 trên Rubik ảo (theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé"): bé tự gạt hàng trên, quay cả khối
 * để cầm đúng chỗ, nhận ra hình, rồi bấm một nút thần chú: cả chuỗi tự xoay trên khối 3D.
 * Gợi ý lấy từ bộ giải (src/core/spellPractice.ts), nên luôn khớp với phần Học.
 */
import { FACELETS, applyMove, findPiece, parseAlg, type CubeState, type Move } from '../core/cube';
import { ALGS, SPELL_NAME, crossEdges, pieceHome, type StageId } from '../core/solver';
import { PAD_MOVES } from '../core/layers';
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

const GOAL_TITLE: Record<number, string> = { 1: 'Bông hoa cúc', 3: 'Hoàn thành tầng giữa', 4: 'Tạo chữ thập vàng', 5: 'Ghép màu các cánh vàng', 6: 'Góc vàng về nhà và quay lên' };
const GOAL_SAY: Record<number, string> = {
  1: 'Cầm màu vàng ở trên. Con đưa 4 bạn trắng lên quanh tâm vàng, màu trắng nhìn lên trời, thành bông hoa cúc. Rồi gạt hàng trên cho mỗi cánh đứng trên tâm cùng màu, xoay mặt đó 2 lần để cánh chui xuống đáy.',
  3: 'Con tìm bạn ở hàng trên không có màu vàng. Gạt hàng trên cho bạn ấy thành chữ T, quay cả khối cho chữ T ra trước, rồi chọn thần chú sang trái hay sang phải nhé.',
  4: 'Con nhìn mặt vàng: chấm, chữ L hay đường thẳng? Cầm đúng chỗ rồi bấm Thần chú số 4 nhé.',
  5: 'Con gạt hàng trên cho nhiều cánh vàng khớp màu nhất. Hai cánh kề nhau thì để ở sau và bên phải, rồi bấm Thần chú số 5 nhé.',
  6: 'Con tìm góc vàng đã đúng nhà, quay cả khối cho góc ấy ở trên, bên phải, phía trước, rồi bấm Thần chú số 6. Sau đó lật cả khối cho vàng úp xuống đáy, giữ nguyên mặt trước, dùng Thần chú số 1 ở góc dưới, trước, phải: vàng nhìn sang phải thì 2 lần, nhìn ra trước thì 4 lần.',
};
const SHORT_GOAL: Record<number, string> = {
  1: 'Làm bông hoa cúc, rồi thả từng cánh xuống đáy',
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
export function cubeTurnIcon(m: Move, size = 58): SVGSVGElement {
  const left = m.turns === 1;
  const cell = 16, gap = 3, o = 6;
  const rects = Array.from({ length: 9 }, (_, i) => `<rect x="${o + (i % 3) * (cell + gap)}" y="${o + Math.floor(i / 3) * (cell + gap)}" width="${cell}" height="${cell}" rx="3.5" fill="#6D3FD1"/>`).join('');
  const y = 33, [x0, x1] = left ? [60, 6] : [6, 60], s = left ? 1 : -1;
  const d = `M${x0} ${y - 14} L${x1} ${y - 14} M${x1 + 9 * s} ${y - 23} L${x1} ${y - 14} L${x1 + 9 * s} ${y - 5} M${x0} ${y + 14} L${x1} ${y + 14} M${x1 + 9 * s} ${y + 5} L${x1} ${y + 14} L${x1 + 9 * s} ${y + 23}`;
  return svg(`<svg viewBox="0 0 66 66" width="${size}" height="${size}" aria-hidden="true">${rects}<path d="${d}" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="#FF8A00" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`, 'mvicon');
}

/** Mặt nhìn từ trên (hoặc từ dưới): tâm màu `mid`, 4 cánh màu `petal` (ô đã có thì đậm, chưa có thì nhạt). */
function crossPic(mid: string, petal: string, have: boolean[], size = 60): SVGSVGElement {
  const sz = 16;
  const at = [1, 3, 5, 7];
  const cells = Array.from({ length: 9 }, (_, i) => {
    const k = at.indexOf(i);
    const fill = i === 4 ? mid : k >= 0 ? (have[k] ? petal : '#B9C1CF') : '#7D879B';
    const dash = k >= 0 && !have[k] ? ' stroke-dasharray="3 2"' : '';
    return `<rect x="${(i % 3) * (sz + 2) + 2}" y="${Math.floor(i / 3) * (sz + 2) + 2}" width="${sz}" height="${sz}" rx="3" fill="${fill}" stroke="#1B1F2A" stroke-width="1.5"${dash}/>`;
  }).join('');
  return svg(`<svg viewBox="0 0 58 58" width="${size}" height="${size}" aria-hidden="true">${cells}</svg>`, 'xpic');
}

/** Các ô cần nhìn khi tô "Màu cần xem": bài 3 xem tầng trên và tầng giữa, bài 4–6 xem tầng trên. */
function focusOf(goal: number, s: CubeState): number[] {
  if (goal === 1) return [4, 13, 22, 31, 40, 49, ...crossEdges(s).flatMap((e) => [...findPiece(s, e)!.faceletOf.values()])];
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
  if (goal === 1) view.dimHex = 0x7d879b;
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
      say(goal === 1 ? `Giỏi quá! Chữ thập trắng xong rồi! Con làm ${history.length} lượt.` : `Giỏi quá! Con xong bài ${goal} rồi! Con dùng ${spells} lần thần chú.`, true);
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
    if (goal === 1) {
      // trên: cánh trắng quanh tâm vàng; dưới: chữ thập trắng (cánh đã về nhà)
      const edges = crossEdges(cube);
      const petals = edges.map((e) => { const f = findPiece(cube, e)!; return FACELETS[f.faceletOf.get(e[0])!].face === 'U'; });
      const homes = edges.map((e) => pieceHome(cube, e));
      const np = petals.filter(Boolean).length, nh = homes.filter(Boolean).length;
      const daisy = !won && (hi?.step === 'petal' || (!hi && nh === 0));
      const text = `Bông hoa cúc: ${np} trên 4 cánh trắng ở trên. Chữ thập trắng dưới đáy: ${nh} trên 4 cánh về nhà.`;
      return explainOnTap(h('div', { class: 'card shapes', role: 'img', 'aria-label': text },
        h('div', { class: 'shape' + (daisy ? ' now' : '') }, crossPic('#F7C531', '#FFFFFF', petals), h('small', {}, `🌼 Hoa cúc ${np}/4`)),
        h('span', { class: 'arrowsm', 'aria-hidden': 'true' }, '➜'),
        h('div', { class: 'shape' + (!daisy && !won ? ' now' : won ? ' done' : '') }, crossPic('#FFFFFF', '#FFFFFF', homes), h('small', {}, `⬇️ Đáy ${nh}/4`)),
      ), () => text);
    }
    if (goal === 4) return explainOnTap(yellowShapes(cube), () => 'Chấm: 1 lần thần chú. Chữ L: để ở sau, bên trái. Đường thẳng: để nằm ngang. Lên chữ thập là xong.');
    if (goal === 3) return null;
    const stage: StageId = hi?.stage ?? GOAL_STAGES[goal][0];
    return llCasePics({ stage, say: hi?.say ?? '' });
  };

  function render() {
    clear(root);
    view.setState(cube);
    view.setMarks({ focus: focusOf(goal, cube) });
    view.showArrow(busy ? undefined : hintMove());
    const hi = won ? undefined : hinter(cube);
    const goalCard = explainOnTap(h('div', { class: 'card goal ov-goal spgoal', role: 'img', 'aria-label': `Mục tiêu: ${GOAL_TITLE[goal]}` }, goal === 1 ? h('span', { class: 'row', style: 'gap:4px;align-items:center' }, crossPic('#FFFFFF', '#FFFFFF', [true, true, true, true], innerWidth <= 640 ? 40 : 60), h('b', {}, '⬇️')) : goalImg(goal, innerWidth <= 640 ? 50 : 84)), () => goal === 1 ? `Mục tiêu: chữ thập trắng dưới đáy. ${GOAL_SAY[goal]}` : `Mục tiêu: ${GOAL_TITLE[goal]}. ${GOAL_SAY[goal]}`);
    const msg = won
      ? teacher(goal === 1 ? '🎉 Chữ thập trắng xong!' : `🎉 Xong bài ${goal}!`, goal === 1 ? `Con làm ${history.length} lượt. Làm bài mới nhé!` : `Con dùng ${spells} lần thần chú. Làm bài mới nhé!`, false)
      : lost
        ? teacher('Cô chưa thấy đường từ chỗ này', 'Bấm Hoàn tác rồi thử lại nhé.', false)
        : shown
          ? teacher(shown.kind === 'move' ? `👉 ${moveShort(shown.move)}` : `👉 ${SPELL_NAME[shown.key]}`, shown.say, false)
          : teacher(SHORT_GOAL[goal], goal === 1 ? `Bấm 💡 nếu cần cô gợi ý. (${history.length} lượt)` : `Bấm 💡 nếu cần cô gợi ý. (${spells} lần thần chú)`, false);
    root.append(
      topBar(goal === 1 ? '🌼 Bài 1: Bông hoa cúc' : `🎮 Bài ${goal}: ${GOAL_TITLE[goal]}`, () => onBack()),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d sp3d', 'aria-label': 'Rubik 3D' }, gl, goalCard, colorToggle(view, () => render())),
        h('div', { class: 'col' },
          msg,
          casePics(shown ?? hi),
          h('div', { class: 'pad sppad' + (goal === 1 ? ' pad12' : ''), role: 'group', 'aria-label': 'Gạt hàng trên và quay cả khối' },
            ...(goal === 1 ? PAD_MOVES.filter((m) => m.base !== 'B') : [U_LEFT, U_RIGHT]).map((m) => moveBtn(m, moveIcon(m), moveShort(m))),
            moveBtn(Y_LEFT, cubeTurnIcon(Y_LEFT), 'Cả khối ←'),
            moveBtn(Y_RIGHT, cubeTurnIcon(Y_RIGHT), 'Cả khối →'),
          ),
          GOAL_SPELLS[goal].length ? h('div', { class: 'spells' }, ...GOAL_SPELLS[goal].map(spellBtn)) : null,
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
