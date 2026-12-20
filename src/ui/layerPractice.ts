/**
 * Bài tập nền tảng "Đưa ngôi sao lên tầng" (viên cạnh, viên góc): bé bấm lượt xoay trên khối 3D xám,
 * xem một lượt đưa viên ngôi sao đi đâu. 1 lượt: lên tầng đích. 2 lượt: về đúng ô nhà 🏠.
 */
import { FACELETS, solvedState, faceletAt, type Move, type Vec3 } from '../core/cube';
import { PAD_MOVES, layerOf, makeLayerTask, movePos, shortestTo, taskGoal, type Layer, type LayerTask } from '../core/layers';
import { moveShort } from '../core/moveText';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { teacher, topBar } from './components';
import type { Screen } from './router';

const LAYER_NAME: Record<Layer, string> = { 1: 'tầng 1 (trên cùng)', 2: 'tầng 2 (giữa)', 3: 'tầng 3 (dưới cùng)' };
const CENTERS = [4, 13, 22, 31, 40, 49];

function faceletsAt(p: Vec3): number[] {
  const out: number[] = [];
  for (const f of FACELETS) if (f.pos.join() === p.join()) out.push(f.index);
  return out;
}
void faceletAt;

export function layerPracticeScreen(onBack: () => void): Screen {
  const root = h('div', { class: 'screen' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, solvedState());
  view.greyOut = true;
  view.autoTurn = false;
  let kind: 'edge' | 'corner' = 'edge';
  let level: 1 | 2 = 1;
  let task: LayerTask = makeLayerTask(kind, level);
  let pos: Vec3 = task.start;
  let history: Vec3[] = [];
  let busy = false;
  let won = false;
  let hint: Move | undefined;

  const newTask = () => {
    task = makeLayerTask(kind, level);
    pos = task.start;
    history = [];
    won = false;
    hint = undefined;
    render();
    say(level === 1 ? `Con đưa ngôi sao lên ${LAYER_NAME[task.target]} nhé. Chỉ một lượt thôi!` : `Con đưa ngôi sao về nhà nhé. Hai lượt!`);
  };

  const paint = () => {
    view.setState(solvedState());
    view.setMarks({ star: faceletsAt(pos), home: task.home ? faceletsAt(task.home) : [], focus: CENTERS });
    view.setTargetLayer(task.home ? undefined : 2 - task.target);
    view.showArrow(hint);
  };

  async function turn(m: Move) {
    if (busy || won) return;
    busy = true;
    hint = undefined;
    view.showArrow(m);
    await view.animateMove(m, 650);
    history.push(pos);
    pos = movePos(pos, m);
    busy = false;
    if (taskGoal(task)(pos)) {
      won = true;
      const n = history.length;
      say(n <= task.best ? 'Giỏi quá! Đúng đường ngắn nhất!' : `Giỏi quá! Con làm ${n} lượt. Thử lại xem có cách ít lượt hơn không nhé.`, true);
    }
    render();
  }

  function render() {
    clear(root);
    paint();
    const cur = layerOf(pos);
    const goalText = task.home ? 'Đưa ⭐ về 🏠' : `Đưa ⭐ lên ${LAYER_NAME[task.target]}`;
    const legend = h('div', { class: 'legend', 'aria-label': 'Các tầng' },
      ...([1, 2, 3] as Layer[]).map((L) => h('div', { class: 'lrow' + (!task.home && L === task.target ? ' target' : '') + (L === cur ? ' here' : '') }, h('b', {}, `Tầng ${L}`), L === cur ? h('span', {}, '⭐') : null, !task.home && L === task.target ? h('span', {}, '🎯') : null)),
    );
    const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Các lượt xoay' },
      ...PAD_MOVES.map((m) => h('button', { class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''), disabled: won ? true : undefined, on: { click: () => turn(m) } }, moveShort(m))),
    );
    root.append(
      topBar('Lên tầng', () => onBack()),
      h('div', { class: 'row wrap', style: 'gap:6px;justify-content:center' },
        h('button', { class: 'chip' + (kind === 'edge' ? ' on' : ''), on: { click: () => { kind = 'edge'; newTask(); } } }, 'Viên cạnh'),
        h('button', { class: 'chip' + (kind === 'corner' ? ' on' : ''), on: { click: () => { kind = 'corner'; newTask(); } } }, 'Viên góc'),
        h('span', { style: 'width:12px' }),
        h('button', { class: 'chip' + (level === 1 ? ' on' : ''), on: { click: () => { level = 1; newTask(); } } }, '1 lượt'),
        h('button', { class: 'chip' + (level === 2 ? ' on' : ''), on: { click: () => { level = 2; newTask(); } } }, '2 lượt 🏠'),
      ),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d layer3d', 'aria-label': 'Rubik 3D' }, gl, legend),
        h('div', { class: 'col' },
          won
            ? teacher(history.length <= task.best ? '🎉 Giỏi quá! Đúng đường ngắn nhất!' : `🎉 Xong rồi! Con làm ${history.length} lượt.`, history.length <= task.best ? 'Làm bài mới nhé!' : `Đường ngắn nhất chỉ cần ${task.best} lượt. Thử lại nhé!`, false)
            : teacher(goalText, `Ngôi sao đang ở tầng ${cur}. Bấm một lượt xoay để xem ngôi sao đi đâu. (${history.length} lượt)`, false),
          pad,
          h('div', { class: 'row' },
            h('button', { class: 'pill outline grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { pos = history.pop()!; won = false; render(); } } }, icon('undo'), 'Hoàn tác'),
            h('button', { class: 'pill outline grow', disabled: won ? true : undefined, on: { click: () => { hint = shortestTo(pos, taskGoal(task))[0]?.[0]; render(); say('Thử lượt có mũi tên nhé!', true); } } }, '💡 Gợi ý'),
          ),
          h('button', { class: 'big' + (won ? '' : ' outline'), on: { click: newTask } }, icon('shuffle'), 'Bài mới'),
        ),
      ),
    );
  }

  render();
  say(`Con đưa ngôi sao lên ${LAYER_NAME[task.target]} nhé. Chỉ một lượt thôi!`);
  return { el: root, dispose: () => view.dispose() };
}
