/**
 * Bài tập nền tảng "Đưa ngôi sao lên tầng" (viên cạnh, viên góc): bé bấm lượt xoay trên khối 3D xám,
 * xem một lượt đưa viên ngôi sao đi đâu. 1 lượt: lên tầng đích. 2 lượt: về đúng ô nhà 🏠.
 */
import { FACELETS, applyMove, findPiece, type Color, type CubeState, type Move, type Vec3 } from '../core/cube';
import { layerOf, makeColorTask, starPos, colorGoal, hintMove, type Layer } from '../core/layers';
import { COLOR_NAME } from '../core/validate';
import { load } from '../store';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { colorToggle, explainOnTap, pieceIcon, teacher, topBar } from './components';
import { movePad } from './pad';
import { learnMemo, memoChip } from './memos';
import type { Screen } from './router';

const LAYER_NAME: Record<Layer, string> = { 1: 'tầng 1 (trên cùng)', 2: 'tầng 2 (giữa)', 3: 'tầng 3 (dưới cùng)' };
const CENTERS = [4, 13, 22, 31, 40, 49];

function faceletsAt(p: Vec3): number[] {
  const out: number[] = [];
  for (const f of FACELETS) if (f.pos.join() === p.join()) out.push(f.index);
  return out;
}

const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');

export function layerPracticeScreen(onBack: () => void): Screen {
  const root = h('div', { class: 'screen play' });
  const gl = h('div', { class: 'gl' });
  let kind: 'edge' | 'corner' = 'edge';
  let level: 1 | 2 = 1;
  let task = makeColorTask(kind, level);
  let cube: CubeState = task.cube;
  const view = new CubeView(gl, cube);
  view.greyOut = load().settings.fullColor !== true;
  view.autoTurn = false;
  view.setFit(2.7);
  let history: CubeState[] = [];
  let busy = false;
  let won = false;
  let hint: Move | undefined;

  const goalVoice = () =>
    task.home
      ? `Con đưa bạn ${names(task.colors)} về nhà, nằm giữa tâm ${task.colors.map((c) => COLOR_NAME[c]).join(' và tâm ')}. Hai lượt nhé!`
      : `Con đưa bạn ${names(task.colors)} lên ${LAYER_NAME[task.target]} nhé. Chỉ một lượt thôi!`;

  const newTask = () => {
    task = makeColorTask(kind, level);
    cube = task.cube;
    history = [];
    won = false;
    hint = undefined;
    render();
    say(goalVoice());
  };

  const paint = () => {
    view.setState(cube);
    // ngôi sao giữ màu thật (CubeView không làm xám ô ngôi sao); tâm luôn có màu để biết nhà ở đâu
    view.setMarks({ star: [...findPiece(cube, task.colors)!.faceletOf.values()], home: task.home ? faceletsAt(task.home) : [], focus: CENTERS });
    view.setTargetLayer(task.home ? undefined : 2 - task.target);
    view.showArrow(hint);
  };

  /** Thẻ mục tiêu bằng hình: ⭐ [màu bạn] ➜ 🏠 [màu các tâm] (hoặc ➜ Tầng N) */
  const goalCard = () =>
    explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': task.home ? `Đưa bạn ${names(task.colors)} về nhà giữa tâm ${task.colors.map((c) => COLOR_NAME[c]).join(' và tâm ')}` : `Đưa bạn ${names(task.colors)} lên tầng ${task.target}` },
      h('span', { class: 'gpart' }, icon('star'), pieceIcon(task.colors, 48)),
      h('span', { class: 'eq', 'aria-hidden': 'true' }, '➜'),
      task.home
        ? h('span', { class: 'gpart' }, pieceIcon(task.colors, 48, 'home'))
        : h('b', { class: 'tier' }, `Tầng ${task.target}`),
    ), () => goalVoice());

  async function turn(m: Move) {
    if (busy || won) return;
    busy = true;
    hint = undefined;
    view.showArrow(m);
    await view.animateMove(m, 650);
    history.push(cube);
    cube = applyMove(cube, m);
    busy = false;
    if (colorGoal(task)(cube)) {
      won = true;
      learnMemo('lentang');
      const n = history.length;
      say(n <= task.best ? 'Giỏi quá! Đúng đường ngắn nhất!' : `Giỏi quá! Con làm ${n} lượt. Thử lại xem có cách ít lượt hơn không nhé.`, true);
    }
    render();
  }

  function render() {
    clear(root);
    paint();
    const pos = starPos(task, cube);
    const cur = layerOf(pos);
    // đúng ô nhà nhưng màu chưa khớp tâm (bị lật)
    const flipped = !!task.home && !won && pos.join() === task.home.join();
    const goalText = task.home ? 'Đưa ⭐ về 🏠' : `Đưa ⭐ lên ${LAYER_NAME[task.target]}`;
    const legend = h('div', { class: 'legend', 'aria-label': 'Các tầng' },
      ...([1, 2, 3] as Layer[]).map((L) => h('div', { class: 'lrow' + (!task.home && L === task.target ? ' target' : '') + (L === cur ? ' here' : '') }, h('b', {}, `Tầng ${L}`), L === cur ? h('span', {}, '⭐') : null, !task.home && L === task.target ? h('span', {}, '🎯') : null)),
    );
    const pad = movePad({ hint, disabled: won, onTurn: turn });
    root.append(
      topBar('Lên tầng', () => onBack()),
      h('div', { class: 'row wrap lchips', style: 'gap:6px;justify-content:center' },
        h('button', { class: 'chip' + (kind === 'edge' ? ' on' : ''), on: { click: () => { kind = 'edge'; newTask(); } } }, 'Viên cạnh'),
        h('button', { class: 'chip' + (kind === 'corner' ? ' on' : ''), on: { click: () => { kind = 'corner'; newTask(); } } }, 'Viên góc'),
        h('span', { class: 'lsep' }),
        h('button', { class: 'chip' + (level === 1 ? ' on' : ''), on: { click: () => { level = 1; newTask(); } } }, '1 lượt'),
        h('button', { class: 'chip' + (level === 2 ? ' on' : ''), on: { click: () => { level = 2; newTask(); } } }, '2 lượt 🏠'),
      ),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d layer3d', 'aria-label': 'Rubik 3D' }, gl, legend, goalCard(), memoChip('lentang'), colorToggle(view)),
        h('div', { class: 'col' },
          won
            ? teacher(history.length <= task.best ? '🎉 Giỏi quá! Đúng đường ngắn nhất!' : `🎉 Xong rồi! Con làm ${history.length} lượt.`, history.length <= task.best ? 'Làm bài mới nhé!' : `Đường ngắn nhất chỉ cần ${task.best} lượt. Thử lại nhé!`, false)
            : flipped
              ? teacher('Đúng ô nhà, nhưng bạn bị lật!', 'Màu của bạn chưa nằm cạnh tâm cùng màu. Hoàn tác rồi thử đường khác nhé.', false)
              : teacher(goalText, `Ngôi sao đang ở tầng ${cur}. Bấm một lượt xoay để xem ngôi sao đi đâu. (${history.length} lượt)`, false),
          pad,
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; won = false; hint = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: won ? true : undefined, on: { click: () => { hint = hintMove(task, cube); render(); say('Thử lượt có mũi tên nhé!', true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow' + (won ? ' hot' : ''), on: { click: newTask } }, icon('shuffle'), h('span', { class: 'padlbl' }, 'Bài mới')),
          ),
        ),
      ),
    );
  }

  render();
  say(goalVoice());
  return { el: root, dispose: () => view.dispose() };
}
