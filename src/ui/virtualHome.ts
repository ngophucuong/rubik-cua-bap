/**
 * Rubik ảo: bé tự bấm lượt xoay để đưa bạn ⭐ về nhà 🏠, không cần cầm Rubik thật.
 * Các bạn đã về nhà giữ màu thật: nếu lượt xoay đẩy bạn ấy ra, bé thấy ngay và phải đưa về lại.
 */
import { applyMove, findPiece, type Color, type CubeState, type Move } from '../core/cube';
import { PAD_MOVES } from '../core/layers';
import { moveShort } from '../core/moveText';
import { homeFacelets, pieceHome } from '../core/solver';
import { COLOR_NAME } from '../core/validate';
import { makeHinter, type PathFor } from '../core/virtual';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { swatch, teacher, topBar } from './components';
import type { Screen } from './router';

const CENTERS = [4, 13, 22, 31, 40, 49];
const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');

export interface VirtualOpts {
  title: string;
  start: CubeState;
  target: Color[];
  /** các bạn cùng chặng (chữ thập / góc trắng) */
  group: Color[][];
  /** đường cô biết để đưa một bạn về nhà từ trạng thái bất kỳ (dùng cho gợi ý) */
  pathFor: PathFor;
  onBack: () => void;
  /** làm trên Rubik thật theo đường cô (từ trạng thái ban đầu) */
  onReal: () => void;
}

export function virtualHomeScreen(o: VirtualOpts): Screen {
  const root = h('div', { class: 'screen' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, o.start);
  view.greyOut = true;
  view.autoTurn = false;
  const doneAtStart = o.group.filter((p) => p.join() !== o.target.join() && pieceHome(o.start, p));
  const hz = makeHinter(o.start, o.target, o.group, o.pathFor);
  const best = hz.best;
  let cube = o.start;
  let history: CubeState[] = [];
  let moves: Move[] = [];
  let busy = false;
  let hint: Move | undefined;

  const out = hz.out;
  const won = hz.won;

  const paint = () => {
    view.setState(cube);
    const keep = doneAtStart.flatMap((p) => [...findPiece(cube, p)!.faceletOf.values()]);
    view.setMarks({ star: [...findPiece(cube, o.target)!.faceletOf.values()], home: [...homeFacelets(cube, o.target).values()], focus: [...CENTERS, ...keep] });
    view.showArrow(hint);
  };

  async function turn(m: Move) {
    if (busy || won(cube)) return;
    busy = true;
    hint = undefined;
    view.showArrow(m);
    await view.animateMove(m, 600);
    history.push(cube);
    moves.push(m);
    cube = applyMove(cube, m);
    busy = false;
    const n = history.length;
    if (won(cube)) say(n <= best ? 'Giỏi quá! Con tìm đúng đường ngắn nhất!' : `Giỏi quá! Bạn về nhà rồi. Con làm ${n} lượt, đường của cô ${best} lượt.`, true);
    else if (pieceHome(cube, o.target) && out(cube).length) say('Bạn ngôi sao về nhà rồi, nhưng có bạn bị đẩy ra khỏi nhà. Đưa bạn ấy về lại nhé!', true);
    render();
  }

  function render() {
    clear(root);
    paint();
    const n = history.length;
    const w = won(cube);
    const kicked = out(cube);
    const pad = h('div', { class: 'pad', role: 'group', 'aria-label': 'Các lượt xoay' },
      ...PAD_MOVES.map((m) => h('button', { class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''), disabled: w ? true : undefined, on: { click: () => turn(m) } }, moveShort(m))),
    );
    const goal = h('div', { class: 'card goal', role: 'img', 'aria-label': `Đưa bạn ${names(o.target)} về nhà giữa tâm ${o.target.map((c) => COLOR_NAME[c]).join(' và tâm ')}` },
      h('span', { class: 'gpart' }, icon('star'), ...o.target.map((c) => swatch(c, true))),
      h('span', { class: 'eq', 'aria-hidden': 'true' }, '➜'),
      h('span', { class: 'gpart' }, icon('home'), h('span', { class: 'gcap' }, 'giữa tâm'), ...o.target.map((c) => swatch(c, true))),
    );
    const kickedRow = kicked.length
      ? h('div', { class: 'card kicked', role: 'img', 'aria-label': 'Bạn bị đẩy ra khỏi nhà' },
          h('span', { class: 'flabel' }, '⚠️', h('span', {}, 'Bị đẩy ra:')),
          ...kicked.map((p) => h('span', { class: 'row', style: 'gap:3px' }, ...p.map((c) => swatch(c, true)))))
      : null;
    root.append(
      topBar(o.title, () => o.onBack()),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik ảo' }, gl),
        h('div', { class: 'col scroll' },
          w
            ? teacher(n <= best ? '🎉 Đúng đường ngắn nhất!' : `🎉 Bạn về nhà rồi! (${n} lượt)`, n <= best ? 'Giờ làm trên Rubik thật nhé!' : `Đường của cô chỉ ${best} lượt. Thử lại xem!`, false)
            : teacher('Con tự xoay Rubik ảo nhé!', `Đưa ⭐ về 🏠, giữ các bạn đã về nhà. (${n} lượt, cô làm ${best} lượt)`, false),
          goal,
          kickedRow,
          pad,
          h('div', { class: 'row' },
            h('button', { class: 'pill outline grow', disabled: n && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; moves.pop(); hint = undefined; render(); } } }, icon('undo'), 'Hoàn tác'),
            h('button', { class: 'pill outline grow', disabled: w || busy ? true : undefined, on: { click: () => { hint = hz.hint(cube, moves); render(); say('Thử lượt có mũi tên nhé!', true); } } }, '💡 Gợi ý'),
            h('button', { class: 'pill outline grow', disabled: n && !busy ? undefined : true, on: { click: () => { cube = o.start; history = []; moves = []; hint = undefined; render(); } } }, icon('replay'), 'Làm lại'),
          ),
          w ? h('button', { class: 'big green', on: { click: () => o.onReal() } }, icon('route'), 'Làm trên Rubik thật') : null,
        ),
      ),
    );
  }

  render();
  say(`Con tự xoay Rubik ảo, đưa bạn ${names(o.target)} về nhà nhé!`);
  return { el: root, dispose: () => view.dispose() };
}
