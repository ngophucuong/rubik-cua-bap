/**
 * Bài tập tuỳ biến (bố mẹ đặt nhanh, theo ý anh Cường 21/12): chỉ cần màu tâm trên, màu tâm hướng vào mình,
 * viên nguồn và ô nó đang nằm. App dẫn đường ngắn nhất đưa viên đó về nhà; bé xoay theo trên Rubik thật,
 * hoặc tự bấm trên Rubik ảo. Chỉ biết viên này nên các viên khác vẽ xám và có thể bị xê dịch.
 */
import { FACELETS, PIECES, applyMove, faceletAt, findPiece, type Color, type CubeState, type FaceName, type Move, type Vec3 } from '../core/cube';
import { meoCard, meoFor, type Meo } from './meo';
import { CORNER_SLOTS, EDGE_SLOTS, cornerFacelets, cornerMeoPath, edgeMeoPath, spellTags, SPELLS, cornerPaint, cornersFromPaint, llGoal, llPlan, middlePath, modelProblem, solvedModel, synthLL, type LLModel } from '../core/customLL';
import { allPieces, atHome, baseState, homeFacelets, kindAt, placePiece, solvePiece, synthPlace } from '../core/custom';
import { centerColor } from '../core/cube';
import { cubeTurnIcon } from './spellPractice';
import { moveCode, moveShort, moveSpoken } from '../core/moveText';
import { PAD_MOVES } from '../core/layers';
import { COLOR_NAME } from '../core/validate';
import { CubeView, COLOR_CSS } from '../three/CubeView';
import { say } from '../voice';
import { load, save } from '../store';
import { h, clear } from './dom';
import { icon } from './icons';
import { signList, signNow } from './signs';
import { explainOnTap, holdBadge, pieceIcon, teacher, topBar, muteButton } from './components';
import { isoCube } from './iso';
import { moveIcon } from './pad';
import { show, type Screen } from './router';

const ORDER: Color[] = ['W', 'Y', 'R', 'O', 'G', 'B'];
const OPP: Record<Color, Color> = { W: 'Y', Y: 'W', R: 'O', O: 'R', G: 'B', B: 'G' };
const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');
const FACE_NAME: Record<FaceName, string> = { U: 'Trên', F: 'Trước', R: 'Phải', B: 'Sau', L: 'Trái', D: 'Dưới' };
const CENTERS = [4, 13, 22, 31, 40, 49];

/** task: 1 chữ thập, 2 kín mặt (mặt đầu tiên ở trên); 3 tầng giữa, 4–7 mặt trên (mặt trắng đã xong ở dưới, vàng ở trên). */
export interface CustomSetup { up: Color; front: Color; colors?: Color[]; facelet?: number; kind?: 'edge' | 'corner'; keep?: Color[][]; task?: number; ll?: LLModel; paint?: Color[][]; touched?: boolean }

/** Tên 7 bài tuỳ biến, theo 7 bước của tài liệu. */
export const TASK_NAME = (t: number, upName: string): string =>
  t === 1 ? `Chữ thập ${upName}` : t === 2 ? `Kín mặt ${upName}` : t === 3 ? 'Tầng giữa' : t === 4 ? 'Chữ thập vàng' : t === 5 ? 'Cạnh vàng khớp màu' : t === 6 ? 'Góc vàng về chỗ' : 'Xoay góc vàng'


/** Màn đặt bài: 4 bước, mỗi bước chạm một lần. */
export function customSetupScreen(onBack: () => void, open: (s: CustomSetup) => void, init: CustomSetup = { up: 'W', front: 'R' }): Screen {
  const st: CustomSetup = { ...init };
  const root = h('div', { class: 'screen' });
  const sw = (c: Color, on: boolean, click: () => void, label: string) =>
    h('button', { class: 'cswatch' + (on ? ' on' : ''), style: `background:${COLOR_CSS[c]}`, 'aria-label': label, 'aria-pressed': String(on), on: { click } });

  function render() {
    clear(root);
    const base = baseState(st.up, st.front);
    const placed = st.colors && st.facelet !== undefined ? placePiece(base, st.colors, st.facelet) : undefined;
    // lưới mặt trải phẳng: tâm có màu, ô của viên đã đặt có màu, ô khác xám
    const pieceCells = placed && st.colors ? new Map([...findPiece(placed, st.colors)!.faceletOf].map(([c, i]) => [i, c])) : new Map<number, Color>();
    const face = (f: FaceName) => h('div', { class: 'cface' },
      ...FACELETS.filter((x) => x.face === f).map((x) => {
        const isC = CENTERS.includes(x.index);
        const col = isC ? base[x.index] : pieceCells.get(x.index);
        const can = !!st.colors && !isC && kindAt(x.index) === (st.colors.length === 2 ? 'edge' : 'corner');
        return h('button', {
          class: 'ccell' + (isC ? ' center' : '') + (can ? ' can' : '') + (!isC && col ? ' set' : ''),
          style: col ? `background:${COLOR_CSS[col]}` : '',
          disabled: can ? undefined : true,
          'aria-label': `Mặt ${FACE_NAME[f]}, hàng ${x.row + 1}, cột ${x.col + 1}`,
          on: { click: () => { st.facelet = x.index; render(); say(`Màu ${COLOR_NAME[st.colors![0]]} của viên ở mặt ${FACE_NAME[f].toLowerCase()}`, true); } },
        });
      }),
      h('small', {}, FACE_NAME[f]),
    );
    const net = h('div', { class: 'cnet' },
      h('span'), face('U'), h('span'), h('span'),
      face('L'), face('F'), face('R'), face('B'),
      h('span'), face('D'), h('span'), h('span'),
    );
    root.append(
      topBar('Bài tập tuỳ biến', onBack),
      h('div', { class: 'col scroll csetup' },
        h('div', { class: 'card' },
          h('b', {}, '1. Màu tâm ở trên'),
          h('div', { class: 'row wrap' }, ...ORDER.map((c) => sw(c, st.up === c, () => {
            st.up = c;
            if (st.front === c || st.front === OPP[c]) st.front = ORDER.find((x) => x !== c && x !== OPP[c])!;
            st.colors = undefined; st.facelet = undefined; render();
          }, `Tâm trên màu ${COLOR_NAME[c]}`))),
          h('b', {}, '2. Màu tâm hướng vào mình'),
          h('div', { class: 'row wrap' }, ...ORDER.filter((c) => c !== st.up && c !== OPP[st.up]).map((c) => sw(c, st.front === c, () => { st.front = c; st.facelet = undefined; render(); }, `Tâm trước màu ${COLOR_NAME[c]}`))),
        ),
        h('div', { class: 'card' },
          h('b', {}, '3. Viên cần đưa về nhà'),
          h('div', { class: 'cpieces' }, ...allPieces(base).map((cs) => h('button', {
            class: 'cpiece' + (st.colors && st.colors.join() === cs.join() ? ' on' : ''),
            'aria-label': `Viên ${names(cs)}`,
            on: { click: () => { st.colors = cs; st.facelet = undefined; render(); say(`Viên ${names(cs)}. Giờ chạm ô đang có màu ${COLOR_NAME[cs[0]]} của viên.`, true); } },
          }, pieceIcon(cs, 40), h('small', {}, names(cs))))),
        ),
        st.colors
          ? h('div', { class: 'card' },
              h('b', {}, `4. Chạm ô đang có màu ${COLOR_NAME[st.colors[0]]} của viên ${names(st.colors)}`),
              h('div', { class: 'hint' }, 'Mặt trải phẳng: Trước là mặt hướng vào mình. Chỉ chạm được ô hợp loại viên (cạnh hoặc góc).'),
              net,
            )
          : null,
        h('button', {
          class: 'big', disabled: placed ? undefined : true,
          on: { click: () => open(st) },
        }, icon('play'), placed ? (atHome(placed, st.colors!) ? 'Viên đã ở nhà rồi' : 'Bắt đầu') : 'Chọn đủ 4 bước'),
      ),
    );
  }
  render();
  say('Bố mẹ chọn màu tâm trên, màu tâm hướng vào mình, viên cần đưa về nhà, rồi chạm chỗ viên đang nằm.', true);
  return { el: root };
}

/** Màn chơi: đường ngắn nhất cho viên đó, xem mẫu từng lượt hoặc bé tự bấm. */
export function customPlayScreen(setup: CustomSetup, onBack: () => void, onNext?: () => void): Screen {
  const colors = setup.colors!;
  const keep = setup.keep ?? [];
  const start = (setup.kind ? synthPlace : placePiece)(baseState(setup.up, setup.front), colors, setup.facelet!)!;
  let cube: CubeState = start;
  let history: CubeState[] = [];
  let made: Move[] = [];
  let busy = false;
  let hint: Move | undefined;
  const root = h('div', { class: 'screen play customp' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, cube);
  view.greyOut = true; // app chỉ biết tâm và viên này: các ô khác luôn xám
  view.dimHex = 0x9aa3b5;
  view.autoTurn = false;
  view.setFit(2.7);
  const mid = setup.task === 3;
  // bài 1–2 (đặt nhanh) theo sổ mẹo: lật mặt đầu xuống dưới, đưa về vị trí chuẩn rồi làm công thức
  const meoTask = setup.kind ? (setup.task ?? (setup.kind === 'corner' ? 2 : 1)) : 0;
  const solve = (s: CubeState) => (mid ? middlePath(s, colors)
    : meoTask === 1 ? edgeMeoPath(s, colors, keep) ?? solvePiece(s, colors, keep)
    : meoTask === 2 ? cornerMeoPath(s, colors)
    : solvePiece(s, colors, keep));
  let meoOpen = false;
  let lastSpell = '';
  const plan0 = solve(start);
  const keepText = mid ? ' Mặt dưới vẫn giữ nguyên. Các ô xám là chỗ cô chưa biết màu.' : keep.length ? ` Cô giữ nguyên ${keep.length} bạn đã về nhà.` : ' Cô chỉ lo viên này, các viên khác có thể xê dịch.';
  // bài 3: app chỉ biết tầng dưới (đã xong) và viên đang đưa. Các cạnh tầng giữa khác bé chưa khai báo: để xám.
  const midKnown = mid ? PIECES.map((p) => p.facelets.map((i) => start[i])).filter((cs) => cs.length > 1 && cs.includes(start[31])) : [];
  const homeText = `nhà giữa tâm ${colors.map((c) => COLOR_NAME[c]).join(' và tâm ')}`;

  // Giữ kế hoạch đã tính: giữa chừng thần chú, các bạn đã về nhà tạm rời nhà nên không tính lại từ đầu được.
  let plan: { keys: string[]; moves: Move[] } = { keys: [], moves: [] };
  const pathNow = (): Move[] => {
    const k = cube.join('');
    const i = plan.keys.lastIndexOf(k);
    if (i >= 0) return plan.moves.slice(i);
    const d = mid ? detour(plan.keys, history, made) : undefined;
    const moves = d ? [...d.back, ...plan.moves.slice(d.j)] : solve(cube);
    const keys: string[] = [];
    let t = cube;
    for (const m of moves) { keys.push(t.join('')); t = applyMove(t, m); }
    plan = { keys, moves };
    return moves;
  };

  async function turn(m: Move) {
    if (busy) return;
    busy = true;
    hint = undefined;
    say(moveSpoken(m));
    view.showArrow(m);
    await view.animateMove(m, 650);
    history.push(cube);
    made.push(m);
    cube = applyMove(cube, m);
    busy = false;
    if (atHome(cube, colors)) say(`Giỏi quá! Viên ${names(colors)} về nhà rồi!`, true);
    render();
  }

  function render() {
    clear(root);
    const done = atHome(cube, colors);
    const path = done ? [] : pathNow();
    const idx = plan.moves.length - path.length;
    const tags: SpellTag[] = path.length ? spellTags(plan.moves).slice(idx) : [];
    const un = done ? undefined : unitNow(plan.moves, idx, cube);
    const spKey = tags[0] && tags[0].i === 0 ? `${tags[0].name}@${idx}@${plan.keys[0]}` : '';
    if (spKey && spKey !== lastSpell) { lastSpell = spKey; say(SPELL_SAY[tags[0]!.name]); }
    view.setState(cube);
    view.setMarks({ star: [...findPiece(cube, colors)!.faceletOf.values()], home: [...homeFacelets(cube, colors).values()], focus: [...CENTERS, ...[...keep, ...midKnown].filter((cs) => mid || atHome(cube, cs)).flatMap((cs) => [...findPiece(cube, cs)!.faceletOf.values()])] });
    view.showArrow(busy ? undefined : hint ?? (isPractice() ? undefined : path[0]));
    const goal = explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Đưa viên ${names(colors)} về ${homeText}` },
      h('span', { class: 'gpart' }, icon('star'), pieceIcon(colors, 40)), h('span', { class: 'eq' }, '➜'), h('span', { class: 'gpart' }, pieceIcon(colors, 40, 'home'))),
    () => `Đưa viên ${names(colors)} về ${homeText}. Các ô xám là chỗ cô không biết màu.`);
    root.append(
      topBar('Bài tập tuỳ biến', onBack, ...restartBtn(() => show(customPlayScreen(setup, onBack, onNext)))),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik 3D' }, gl, goal, h('div', { class: 'holdmini' }, holdBadge(centerColor(cube, 'U'), centerColor(cube, 'F'), centerColor(cube, 'R'), 'Cầm')), ...(meoTask || mid ? stageExtras(tags[0], () => meoFor(mid ? 3 : meoTask, cube, colors), meoOpen, () => { meoOpen = !meoOpen; render(); }, () => signList(mid ? 3 : meoTask)) : []),
          path[0] && path[0].base === 'z' ? h('button', { 'data-move': 'z2', class: 'flipbtn' + (hint && hint.base === 'z' ? ' hint' : ''), disabled: busy ? true : undefined, on: { click: () => turn(path[0]) } }, '🔄 Lật cả khối') : null),
        h('div', { class: 'col' },
          done
            ? teacher('🎉 Về nhà rồi!', `Viên ${names(colors)} đã nằm đúng ${homeText}. (${history.length} lượt)`, false)
            : teacher(un?.title ?? '', `Cầm Rubik: tâm ${COLOR_NAME[centerColor(cube, 'U')]} ở trên, tâm ${COLOR_NAME[centerColor(cube, 'F')]} hướng vào con.${keepText}`, false),
          done ? h('div', { class: 'unitrow' }) : unitRow(un, cube, (st) => { const kk = [colors, ...keep, ...midKnown]; return isoCube(st, { size: 62, keep: (i2) => kk.some((cs) => { const f = findPiece(st, cs); return !!f && [...f.faceletOf.values()].includes(i2); }) }); }, render),
          h('div', { class: 'pad cpad', role: 'group', 'aria-label': 'Các lượt xoay' },
            ...[...PAD_MOVES.filter((m) => m.base !== 'B'), { base: 'y', turns: 1 } as Move, { base: 'y', turns: -1 } as Move].map((m) => h('button', {
              'data-move': m.base + (m.turns < 0 ? "'" : m.turns === 2 ? '2' : ''), class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''),
              'aria-label': moveShort(m), disabled: done || busy ? true : undefined, on: { click: () => turn(m) },
            }, m.base === 'y' ? cubeTurnIcon(m) : moveIcon(m), h('span', { class: 'padlbl' }, m.base === 'y' ? (m.turns === 1 ? 'Cả khối ←' : 'Cả khối →') : moveShort(m)), h('b', { class: 'padcode' }, moveCode(m))))),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; made.pop(); hint = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: done || busy ? true : undefined, on: { click: () => { hint = path[0]; render(); say(`Thử nút có viền cam: ${moveSpoken(path[0])}`, true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow' + (done ? ' hot' : ''), disabled: busy ? true : undefined, on: { click: () => { if (done) (onNext ?? onBack)(); else turn(path[0]); } } }, icon('play'), h('span', { class: 'padlbl' }, done ? (onNext ? `Bài tiếp: ${(setup.task ?? 1) + 1}` : (setup.task ?? 1) <= 3 ? 'Viên khác' : 'Bài khác') : 'Cô làm mẫu')),
          ),
        ),
      ),
    );
  }
  render();
  say(`Đưa viên ${names(colors)} về ${homeText}. Có ${plan0.length} lượt.${keepText}`, true);
  return { el: root, dispose: () => view.dispose() };
}


/**
 * Màn chơi bài 4–7: khối dựng từ hình bé chạm (mặt trắng xong ở dưới, vàng trên). Đường đi theo đúng tài liệu
 * (thần chú số 4, 5, 6, 7), cô nói từng bước. Ô app không biết màu vẽ xám và đi theo viên khi xoay.
 */
export function customLLPlayScreen(setup: CustomSetup, onBack: () => void, goalPic?: () => Node, onNext?: () => void): Screen {
  const task = setup.task!;
  const start = synthLL(baseState(setup.up, setup.front), setup.ll!);
  const goal = llGoal(task);
  let cube: CubeState = start;
  // ô nào app biết màu: đánh dấu rồi cho đi theo lượt xoay
  const KNOWN = 'W' as Color, UNKNOWN = 'Y' as Color;
  const known0 = new Set(knownOf(task, start));
  let known: CubeState = start.map((_, i) => (known0.has(i) ? KNOWN : UNKNOWN));
  let history: { cube: CubeState; known: CubeState }[] = [];
  let made: Move[] = [];
  let busy = false;
  let hint: Move | undefined;
  const root = h('div', { class: 'screen play customp' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, cube);
  view.greyOut = true;
  view.dimHex = 0x9aa3b5;
  view.autoTurn = false;
  view.setFit(2.7);
  let plan: { keys: string[]; moves: Move[]; says: string[] } = { keys: [], moves: [], says: [] };
  const pathNow = (): { moves: Move[]; says: string[] } => {
    const k = cube.join('');
    const i = plan.keys.lastIndexOf(k);
    if (i >= 0) return { moves: plan.moves.slice(i), says: plan.says.slice(i) };
    const d = detour(plan.keys, history.map((x) => x.cube), made);
    const p = d
      ? { moves: [...d.back, ...plan.moves.slice(d.j)], says: [...d.back.map(() => OFF_SAY), ...plan.says.slice(d.j)] }
      : safePlan(task, cube);
    const keys: string[] = [];
    let t = cube;
    for (const m of p.moves) { keys.push(t.join('')); t = applyMove(t, m); }
    plan = { keys, ...p };
    return p;
  };
  const name = TASK_NAME(task, 'trắng');
  let lastSay: string | undefined;
  let meoOpen = false;

  async function turn(m: Move) {
    if (busy) return;
    busy = true;
    hint = undefined;
    say(moveSpoken(m));
    view.showArrow(m);
    await view.animateMove(m, 650);
    history.push({ cube, known });
    made.push(m);
    cube = applyMove(cube, m);
    known = applyMove(known, m);
    busy = false;
    if (goal(cube)) say('Giỏi quá! Xong bài rồi!', true);
    else { const next = pathNow().says[0]; if (next && next !== lastSay) { lastSay = next; say(next); } }
    render();
  }

  function render() {
    clear(root);
    const done = goal(cube);
    const { moves: path, says } = done ? { moves: [], says: [] } : pathNow();
    const idx = plan.moves.length - path.length;
    const tags: SpellTag[] = path.length ? spellTags(plan.moves).slice(idx) : [];
    const un = done ? undefined : unitNow(plan.moves, idx, cube);
    view.setState(cube);
    view.setMarks({ focus: known.map((c, i) => (c === KNOWN ? i : -1)).filter((i) => i >= 0) });
    view.showArrow(busy ? undefined : hint ?? (isPractice() ? undefined : path[0]));
    const g = explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Mục tiêu: ${name}` }, goalPic ? goalPic() : h('b', {}, name)),
      () => `Mục tiêu: ${name.toLowerCase()}. Các ô xám là chỗ chưa cần nhìn.`);
    root.append(
      topBar('Bài tập tuỳ biến', onBack, ...restartBtn(() => show(customLLPlayScreen(setup, onBack, goalPic, onNext)))),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik 3D' }, gl, g, h('div', { class: 'holdmini' }, holdBadge(centerColor(cube, 'U'), centerColor(cube, 'F'), centerColor(cube, 'R'), 'Cầm')), ...stageExtras(tags[0], () => meoFor(task, start, undefined, setup.ll), meoOpen, () => { meoOpen = !meoOpen; render(); }, () => signList(task, signNow(task, cube))),
          path[0] && path[0].base === 'z' ? h('button', { 'data-move': 'z2', class: 'flipbtn' + (hint && hint.base === 'z' ? ' hint' : ''), disabled: busy ? true : undefined, on: { click: () => turn(path[0]) } }, '🔄 Lật cả khối') : null),
        h('div', { class: 'col' },
          done
            ? teacher('🎉 Xong bài!', `${name}: xong rồi. (${history.length} lượt)`, false)
            : !path.length ? teacher('Con bấm Hoàn tác nhé', 'Khối đang khác đường cô tính. Bấm Hoàn tác để quay lại.', false)
            : teacher(un?.title ?? '', `${says[0] ?? ''} Cầm Rubik: tâm ${COLOR_NAME[centerColor(cube, 'U')]} ở trên, tâm ${COLOR_NAME[centerColor(cube, 'F')]} hướng vào con.`, false),
          done ? h('div', { class: 'unitrow' }) : unitRow(un, cube, (s) => { let k = known; for (const m of un!.u.spell ? plan.moves.slice(idx, un!.u.end) : un!.rest) k = applyMove(k, m); return isoCube(s, { size: 62, keep: (i) => k[i] === KNOWN }); }, render),
          h('div', { class: 'pad cpad', role: 'group', 'aria-label': 'Các lượt xoay' },
            ...[...PAD_MOVES.filter((m) => m.base !== 'B'), { base: 'y', turns: 1 } as Move, { base: 'y', turns: -1 } as Move].map((m) => h('button', {
              'data-move': m.base + (m.turns < 0 ? "'" : m.turns === 2 ? '2' : ''), class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''),
              'aria-label': moveShort(m), disabled: done || busy ? true : undefined, on: { click: () => turn(m) },
            }, m.base === 'y' ? cubeTurnIcon(m) : moveIcon(m), h('span', { class: 'padlbl' }, m.base === 'y' ? (m.turns === 1 ? 'Cả khối ←' : 'Cả khối →') : moveShort(m)), h('b', { class: 'padcode' }, moveCode(m))))),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { const p = history.pop()!; made.pop(); cube = p.cube; known = p.known; hint = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: done || busy || !path.length ? true : undefined, on: { click: () => { hint = path[0]; render(); say(`Thử nút có viền cam: ${moveSpoken(path[0])}`, true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow' + (done ? ' hot' : ''), disabled: busy || (!done && !path.length) ? true : undefined, on: { click: () => { if (done) (onNext ?? onBack)(); else turn(path[0]); } } }, icon('play'), h('span', { class: 'padlbl' }, done ? (onNext ? `Bài tiếp: ${(setup.task ?? 1) + 1}` : (setup.task ?? 1) <= 3 ? 'Viên khác' : 'Bài khác') : 'Cô làm mẫu')),
          ),
        ),
      ),
    );
  }
  render();
  const first = pathNow().says[0];
  lastSay = first;
  say(TASK_SAY[task], true);
  if (first) say(first);
  return { el: root, dispose: () => view.dispose() };
}

/** Hàng đường đi: lượt thuộc thần chú có nền tím (anh Cường 23/12: "chỗ nào dùng thần chú thì đánh dấu"). */
export function pathRow(path: Move[], tags: SpellTag[], max: number) {
  return h('div', { class: 'cpath', 'aria-label': `Đường đi: ${path.length} lượt` }, ...path.slice(0, max).map((m, k) =>
    h('span', { class: 'cstep' + (k === 0 ? ' now' : '') + (tags[k] ? ' sp' : '') + (tags[k] && tags[k]!.i === 0 ? ' sp0' : '') }, m.base === 'y' || m.base === 'z' ? cubeTurnIcon(m, 34) : moveIcon(m, 34), h('b', { class: 'mcode' }, moveCode(m)), h('small', {}, moveShort(m)))),
  path.length > max ? h('span', { class: 'cmore' }, `+${path.length - max}`) : null);
}
/** Trên khối 3D: nhãn thần chú đang làm, và nút 💡 Mẹo mở thẻ mẹo của tầng. */
export function stageExtras(tag: SpellTag, meo: () => Meo, open: boolean, toggle: () => void, signs?: () => Node): (Node | null)[] {
  return [
    tag ? h('div', { class: 'spellnow', 'aria-live': 'polite' }, `✨ ${tag.name} · lượt ${tag.i + 1}/${tag.n}${phaseOf(tag)}`, isPractice() ? null : h('code', {}, SPELL_CODE[tag.name] ?? '')) : null,
    h('button', { class: 'meobtn' + (open ? ' on' : ''), 'aria-label': 'Mẹo của tầng này', on: { click: toggle } }, open ? '✕' : '💡 Mẹo'),
    open ? h('div', { class: 'meopop' }, meoCard(meo(), true), signs ? signs() : null) : null,
  ];
}
/** "2 ra, 2 về": thần chú 4 lượt là 2 lượt đưa ra, 2 lượt đưa về; thần chú tầng giữa hai tay gồm gạt trên, 2 ra 2 về, quay khối, 2 ra 2 về. */
export function phaseOf(tag: { name: string; i: number; n: number }): string {
  if (tag.n === 4 && (tag.name === 'Thần chú số 1' || tag.name === 'Thần chú tay trái')) return tag.i < 2 ? ' · 2 ra' : ' · 2 về';
  if (tag.n === 10) return [' · gạt trên', ' · 2 ra', ' · 2 ra', ' · 2 về', ' · 2 về', ' · quay khối', ' · 2 ra', ' · 2 ra', ' · 2 về', ' · 2 về'][tag.i] ?? '';
  return '';
}
const SPELL_CODE: Record<string, string> = Object.fromEntries(SPELLS.map((sp) => [sp.name, sp.alg]));
export const SPELL_SAY: Record<string, string> = {
  'Thần chú số 1': 'Bắt đầu thần chú số 1.', 'Thần chú tay trái': 'Bắt đầu thần chú tay trái.', 'Thần chú sang phải': 'Bắt đầu thần chú sang phải.',
  'Thần chú sang trái': 'Bắt đầu thần chú sang trái.', 'Thần chú số 4': 'Bắt đầu thần chú số 4.', 'Thần chú số 5': 'Bắt đầu thần chú số 5.',
  'Thần chú số 6': 'Bắt đầu thần chú số 6.', 'Thần chú số 7': 'Bắt đầu thần chú số 7.',
};
export type SpellTag = { name: string; i: number; n: number } | undefined;

const inv = (m: Move): Move => ({ ...m, turns: m.turns === 2 ? 2 : -m.turns } as Move);
/**
 * Bé xoay lệch khỏi đường cô tính: quay ngược các lượt lệch về trạng thái gần nhất còn trên đường, rồi đi tiếp đường cũ.
 * (Giữa chừng thần chú, tầng dưới đang tạm rời nhà, tính lại từ đầu sẽ không đúng tài liệu.)
 */
export function detour(keys: string[], states: CubeState[], made: Move[]): { back: Move[]; j: number } | undefined {
  for (let i = states.length - 1; i >= 0; i--) {
    const j = keys.lastIndexOf(states[i].join(''));
    if (j >= 0) return { back: made.slice(i).reverse().map(inv), j };
  }
  return undefined;
}
export const OFF_SAY = 'Con xoay lệch đường rồi. Làm theo cô để quay lại nhé.';

/** Đường theo tài liệu; nếu khối không còn đúng dạng (không tính được) thì trả đường rỗng. */
function safePlan(task: number, s: CubeState): { moves: Move[]; says: string[] } {
  try { return llPlan(task, s); } catch { return { moves: [], says: [] }; }
}

/** Ô app biết màu lúc bắt đầu (theo những gì bé đã chạm). */
function knownOf(task: number, s: CubeState): number[] {
  const lower = FACELETS.filter((f) => f.pos[1] < 1).map((f) => f.index);
  const top = FACELETS.filter((f) => f.pos[1] === 1);
  const edge = top.filter((f) => kindAt(f.index) === 'edge').map((f) => f.index);
  const corner = top.filter((f) => kindAt(f.index) === 'corner').map((f) => f.index);
  const centers = top.filter((f) => kindAt(f.index) === 'center').map((f) => f.index);
  if (task === 4) return [...lower, ...centers, ...edge.filter((i) => s[i] === s[4])];
  if (task === 5) return [...lower, ...centers, ...edge];
  if (task === 6) return [...lower, ...centers, ...edge, ...corner]; // bé tô đủ 3 ô của mỗi góc
  return [...lower, ...centers, ...edge, ...corner];
}


/** Mặt trải phẳng: tâm có màu, ô của viên đã đặt có màu; chỉ chạm được ô đúng loại viên. */
function netOf(base: CubeState, colors: Color[] | undefined, placed: CubeState | undefined, onPick: (i: number) => void, allow: (i: number) => boolean = () => true, shown: (i: number) => Color | undefined = () => undefined) {
  const pieceCells = placed && colors ? new Map([...findPiece(placed, colors)!.faceletOf].map(([c, i]) => [i, c])) : new Map<number, Color>();
  const face = (f: FaceName) => h('div', { class: 'cface' },
    ...FACELETS.filter((x) => x.face === f).map((x) => {
      const isC = CENTERS.includes(x.index);
      const col = isC ? base[x.index] : pieceCells.get(x.index) ?? shown(x.index);
      const can = !!colors && !isC && kindAt(x.index) === (colors.length === 2 ? 'edge' : 'corner') && allow(x.index);
      return h('button', {
        class: 'ccell' + (can ? ' can' : '') + (pieceCells.has(x.index) ? ' set' : ''),
        style: col ? `background:${COLOR_CSS[col]}` : '',
        disabled: can ? undefined : true,
        'aria-label': `Mặt ${FACE_NAME[f]}, hàng ${x.row + 1}, cột ${x.col + 1}`,
        on: { click: () => onPick(x.index) },
      });
    }),
    h('small', {}, FACE_NAME[f]),
  );
  return h('div', { class: 'cnet' },
    h('span'), face('U'), h('span'), h('span'),
    face('L'), face('F'), face('R'), face('B'),
    h('span'), face('D'), h('span'), h('span'),
  );
}

/**
 * Hình nhà nhìn từ TRÊN xuống (mặt trên, mặc định trắng), tâm hướng vào con ở phía dưới hình:
 * ô nhà có viền cam và ngôi nhà; thanh màu bên cạnh là màu tâm bên (nhà cạnh: 1 thanh, nhà góc: 2 thanh).
 */
function homePic(kind: 'edge' | 'corner', k: number, ring: Color[], size = 64, up: Color = 'W'): SVGSVGElement {
  const cell = 15, g = 2, o = 12;
  const EDGE_CELL = [[2, 1], [1, 2], [0, 1], [1, 0]]; // trước, phải, sau, trái
  const CORNER_CELL = [[2, 2], [0, 2], [0, 0], [2, 0]]; // trước-phải, phải-sau, sau-trái, trái-trước
  const [hr, hc] = (kind === 'edge' ? EDGE_CELL : CORNER_CELL)[k];
  let out = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = o + c * (cell + g), y = o + r * (cell + g);
    const home = r === hr && c === hc;
    const fill = r === 1 && c === 1 ? COLOR_CSS[up] : home ? '#FFF1E6' : '#D5DAE3';
    out += `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="3" fill="${fill}" stroke="${home ? '#D35400' : '#1B1F2A'}" stroke-width="${home ? 3 : 1.5}"${home ? ' stroke-dasharray="3 2"' : ''}/>`;
    if (home) out += `<path d="M${x + 7.5} ${y + 3} L${x + 13} ${y + 8} L${x + 11} ${y + 8} L${x + 11} ${y + 12.5} L${x + 4} ${y + 12.5} L${x + 4} ${y + 8} L${x + 2} ${y + 8} Z" fill="#D35400"/>`;
  }
  const W = 3 * cell + 2 * g; // 49
  const bar = (side: number) => {
    const col = COLOR_CSS[ring[side]];
    const [x, y, w, hh] = [[o + 6, o + W + 3, W - 12, 7], [o + W + 3, o + 6, 7, W - 12], [o + 6, o - 10, W - 12, 7], [o - 10, o + 6, 7, W - 12]][side];
    return `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="3" fill="${col}" stroke="#1B1F2A" stroke-width="1.2"/>`;
  };
  out += kind === 'edge' ? bar(k) : bar(k) + bar((k + 1) % 4);
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 73 73');
  el.setAttribute('width', String(size));
  el.setAttribute('height', String(size));
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = out;
  return el;
}

/**
 * Cách đặt bài cho bé (anh Cường 21/12): quy ước mặt trên là TRẮNG. Bé chọn bài (chữ thập: viên cạnh; kín mặt: viên góc),
 * chọn tâm trên (mặc định trắng), tâm hướng vào mình, chạm ô chưa đúng ở mặt trên (= nhà), rồi chạm chỗ viên đó đang nằm.
 */
export function customQuickScreen(onBack: () => void, open: (s: CustomSetup) => void, onFull: () => void, init: CustomSetup = { up: 'W', front: 'R', kind: 'edge' }, taskPic?: (t: number) => Node): Screen {
  const st: CustomSetup = { ...init, kind: init.kind ?? 'edge' };
  st.task = init.task ?? (st.kind === 'corner' ? 2 : 1);
  const root = h('div', { class: 'screen' });
  const sidesOf = (up: Color): Color[] => ORDER.filter((c) => c !== up && c !== OPP[up]);
  const fixUp = () => {
    if ((st.task ?? 1) >= 3) st.up = 'Y';
    if (!sidesOf(st.up).includes(st.front)) st.front = sidesOf(st.up)[0];
  };
  fixUp();
  const freshLL = (t: number): LLModel => (t === 4 ? { ...solvedModel(), edgeUp: [false, false, false, false] } : solvedModel());
  if ((st.task ?? 1) >= 4 && !st.ll) st.ll = freshLL(st.task!);
  const reset = () => { st.colors = undefined; st.facelet = undefined; st.keep = undefined; st.paint = undefined; st.touched = false; st.ll = st.task! >= 4 ? freshLL(st.task!) : undefined; };
  function render() {
    // giữ chỗ cuộn: vẽ lại màn không được nhảy lên đầu trang
    const keepScroll = root.querySelector('.scroll')?.scrollTop ?? 0;
    clear(root);
    const task = st.task!;
    const U = st.up;
    const UN = COLOR_NAME[U];
    const base = baseState(U, st.front);
    // các tâm bên theo thứ tự trước, phải, sau, trái của khối này
    const ring = [base[22], base[13], base[49], base[40]] as Color[];
    let n = 0;
    const num = () => `${++n}. `;
    const big = (on: boolean, click: () => void, label: string, ...kids: (Node | string)[]) =>
      h('button', { class: 'qbtn' + (on ? ' on' : ''), 'aria-label': label, 'aria-pressed': String(on), on: { click } }, ...kids);
    // bài 1–2 luôn mang màu MẶT ĐẦU TIÊN (đang chọn bài 3–7 thì mặt đầu là trắng, ở dưới), không lẫn với "chữ thập vàng" của mặt cuối
    const firstC: Color = task <= 2 ? U : 'W';
    const pic = (t: number) => (t <= 2 || !taskPic ? homePic(t === 1 ? 'edge' : 'corner', 0, ring, 52, firstC) : taskPic(t));
    const tname = (t: number) => TASK_NAME(t, COLOR_NAME[firstC]);
    const group = (label: string) => h('div', { class: 'qgroup' }, label);
    const taskCard = h('div', { class: 'card' },
      h('b', {}, num() + 'Bài nào?'),
      h('div', { class: 'qtasks' }, ...[1, 2, 3, 4, 5, 6, 7].flatMap((t) => [t === 1 ? group(`Mặt đầu tiên (${COLOR_NAME[firstC]})`) : t === 3 ? group('Tầng giữa') : t === 4 ? group('Mặt cuối (vàng, ở trên)') : null, big(task === t, () => {
        const wasLower = task <= 2;
        st.task = t;
        st.kind = t === 2 ? 'corner' : 'edge';
        if (t <= 2 && !wasLower) st.up = 'W';
        fixUp(); reset(); render();
        say(TASK_SAY[t] ?? TASK_NAME(t, COLOR_NAME[st.up]), true);
      }, `Bài ${t}: ${tname(t)}`, h('span', { class: 'qnum' }, String(t)), pic(t), h('small', {}, tname(t)))].filter((x) => !!x) as Node[])),
    );
    const frontRow = () => h('div', { class: 'qrow' }, ...sidesOf(U).map((c) => h('button', {
      class: 'cswatch big' + (st.front === c ? ' on' : ''), style: `background:${COLOR_CSS[c]}`, 'aria-label': `Tâm ${COLOR_NAME[c]} hướng vào con`,
      on: { click: () => { st.front = c; reset(); render(); say(`Tâm ${COLOR_NAME[c]} hướng vào con`, true); } },
    })));
    const holdCard = task <= 2
      ? h('div', { class: 'card' },
          h('b', {}, num() + 'Tâm nào ở trên cùng?'),
          h('div', { class: 'qrow' }, ...ORDER.map((c) => h('button', {
            class: 'cswatch big' + (U === c ? ' on' : ''), style: `background:${COLOR_CSS[c]}`, 'aria-label': `Tâm ${COLOR_NAME[c]} ở trên`,
            on: { click: () => { st.up = c; fixUp(); reset(); render(); say(`Tâm ${COLOR_NAME[c]} ở trên`, true); } },
          }))),
          h('b', {}, num() + 'Tâm nào hướng vào con?'),
          frontRow(),
        )
      : h('div', { class: 'card' },
          h('b', {}, num() + 'Cầm Rubik: mặt trắng đã xong ở dưới, vàng ở trên'),
          h('div', { class: 'hint' }, task === 3 ? 'Giống tài liệu: từ bước 2 đến hết, mặt trắng luôn ở dưới đáy. Tâm nào hướng vào con?' : 'Bài này cho khối đã xong mặt trắng và tầng giữa (2 tầng dưới). Tâm nào hướng vào con?'),
          frontRow(),
        );
    const parts: (Node | null)[] = [taskCard, holdCard];
    let ready = false;
    let startLabel = 'Chạm đủ các bước';
    let carry: (() => void) | undefined;
    if (task <= 2) {
      const homes: Color[][] = task === 1 ? ring.map((c) => [U, c]) : ring.map((c, k) => [U, c, ring[(k + 1) % 4]]);
      const placed = st.colors && st.facelet !== undefined ? synthPlace(base, st.colors, st.facelet) : undefined;
      // nhà khác có thể đánh dấu "đã có bạn": bài cạnh → 3 cánh còn lại; bài góc → 4 cánh chữ thập + 3 góc còn lại
      const others: { cs: Color[]; kind: 'edge' | 'corner'; k: number }[] = st.colors
        ? [...ring.map((c, k) => ({ cs: [U, c] as Color[], kind: 'edge' as const, k })), ...(task === 2 ? ring.map((c, k) => ({ cs: [U, c, ring[(k + 1) % 4]] as Color[], kind: 'corner' as const, k })) : [])]
            .filter((o) => o.cs.join() !== st.colors!.join())
        : [];
      if (st.keep === undefined && st.colors) st.keep = task === 2 ? others.filter((o) => o.kind === 'edge').map((o) => o.cs) : [];
      const kept = (cs: Color[]) => !!st.keep?.some((x) => x.join() === cs.join());
      parts.push(
        h('div', { class: 'card' },
          h('b', {}, num() + `Trên mặt ${UN}, ô nào chưa đúng? Chạm vào ô đó`),
          h('div', { class: 'hint' }, `Hình nhìn từ trên xuống mặt ${UN}. Thanh màu quanh hình là tâm các mặt bên; tâm hướng vào con ở phía dưới.`),
          topPick(st.kind!, ring, st.colors ? homes.findIndex((cs) => cs.join() === st.colors!.join()) : -1, (k) => {
            st.colors = homes[k]; st.facelet = undefined; st.keep = undefined; render();
            sayHome(st.kind!, homes[k]);
          }, U),
          st.colors ? h('div', { class: 'why' }, homeWhy(st.kind!, st.colors)) : null,
        ),
        st.colors
          ? h('div', { class: 'card' },
              h('b', {}, num() + `Viên ${names(st.colors)} ⭐ đang nằm ở đâu? Chạm vào ô màu ${UN} của nó`),
              h('div', { class: 'hint' }, `Cả khối chỉ có 1 viên này. Tìm ô ${UN} dính với ${names(st.colors.slice(1))}.`),
              netOf(base, st.colors, placed, (i) => { st.facelet = i; render(); const p = synthPlace(base, st.colors!, i); if (p) say(whereWhy(base, p, st.colors!, i)[1], true); }),
              placed ? h('div', { class: 'why' }, whereWhy(base, placed, st.colors, st.facelet!).join(' ')) : null,
            )
          : null,
        st.colors && st.facelet !== undefined
          ? h('div', { class: 'card' },
              h('b', {}, num() + 'Nhà nào đã có bạn rồi? Cô sẽ giữ nguyên'),
              h('div', { class: 'qrow' }, ...others.map((o) => big(kept(o.cs), () => {
                st.keep = kept(o.cs) ? st.keep!.filter((x) => x.join() !== o.cs.join()) : [...(st.keep ?? []), o.cs];
                render();
                say(kept(o.cs) ? `Nhà ${names(o.cs.slice(1))} đã có bạn, cô giữ nguyên.` : `Nhà ${names(o.cs.slice(1))} còn trống.`, true);
              }, `Nhà ${names(o.cs)} ${kept(o.cs) ? 'đã có bạn' : 'còn trống'}`, homePic(o.kind, o.k, ring, 44, U), h('small', {}, kept(o.cs) ? '✓ có bạn' : 'trống')))),
            )
          : null,
      );
      ready = !!placed;
      if (placed) startLabel = atHome(placed, st.colors!) ? 'Viên đó đã ở nhà rồi' : 'Bắt đầu';
      parts.push(meoCard(meoFor(task, placed, st.colors)));
    } else if (task === 3) {
      const placed = st.colors && st.facelet !== undefined ? synthPlace(base, st.colors, st.facelet) : undefined;
      const bottom = (i: number) => FACELETS[i].pos[1] === -1;
      parts.push(
        h('div', { class: 'card' },
          h('b', {}, num() + 'Ở tầng giữa, ô nào chưa đúng? Chạm vào ô đó'),
          h('div', { class: 'hint' }, '4 mặt bên, nhìn thẳng từng mặt. Hàng dưới đã xong (cùng màu tâm). Chạm ô bên trái hoặc bên phải của tâm.'),
          midPick(base, ring, st.colors, (cs) => { st.colors = cs; st.facelet = undefined; render(); say(`Đây là nhà của viên ${names(cs)}.`, true); say(`Nhà nằm giữa tâm ${COLOR_NAME[cs[0]]} và tâm ${COLOR_NAME[cs[1]]}.`); say(`Giờ con tìm viên đó, rồi chạm vào ô màu ${COLOR_NAME[cs[0]]} của nó.`); }),
          st.colors ? h('div', { class: 'why' }, `🏠 Ô này là NHÀ của viên ${names(st.colors)}: viên cạnh ở tầng giữa, nằm giữa tâm ${COLOR_NAME[st.colors[0]]} và tâm ${COLOR_NAME[st.colors[1]]}. Viên này không có màu trắng, cũng không có màu vàng.`) : null,
        ),
        st.colors
          ? h('div', { class: 'card' },
              h('b', {}, num() + `Viên ${names(st.colors)} ⭐ đang nằm ở đâu? Chạm vào ô màu ${COLOR_NAME[st.colors[0]]} của nó`),
              h('div', { class: 'hint' }, 'Viên ở tầng trên hoặc kẹt ở tầng giữa. Mặt dưới đã xong nên không chạm được.'),
              netOf(base, st.colors, placed, (i) => { st.facelet = i; render(); const p = synthPlace(base, st.colors!, i); if (p) say(middleWhy(p, st.colors!), true); }, (i) => !bottom(i), (i) => (bottom(i) ? base[i] : undefined)),
              placed ? h('div', { class: 'why' }, middleWhy(placed, st.colors)) : null,
            )
          : null,
      );
      ready = !!placed;
      if (placed) startLabel = atHome(placed, st.colors!) ? 'Viên đó đã ở nhà rồi' : 'Bắt đầu';
      parts.push(meoCard(meoFor(3, placed, st.colors)));
    } else {
      const m = st.ll!;
      let fixed: LLModel = task === 5 ? { ...m, cornerPiece: parity4(m.edgePiece) ? [1, 0, 2, 3] : [0, 1, 2, 3] } : m;
      // bài 6: bé tô đủ 3 ô của mỗi góc như mắt thấy (cả chỗ màu vàng), app suy ra góc nào và vàng quay đâu
      let paintBad: string | undefined;
      if (task === 6) {
        if (!st.paint) st.paint = cornerPaint(synthLL(base, solvedModel()));
        const r = cornersFromPaint(base, st.paint);
        if ('bad' in r) paintBad = `Góc ${SLOT_NAME[r.bad]} chưa đúng: trên khối thật không có góc tô như vậy. Con nhìn lại 3 ô của góc đó nhé (một ô vàng, hai ô màu hai mặt bên).`;
        else fixed = { ...fixed, ...r };
      }
      const problem = paintBad ?? modelProblem(fixed);
      // bài 5–7 hình mặc định là khối đã xong bài: phải chạm khai rồi mới tính (bài 4 mặc định là chấm vàng, dùng luôn được)
      const touched = task === 4 || !!st.touched;
      const done = !problem && llGoal(task)(synthLL(base, fixed));
      parts.push(h('div', { class: 'card' },
        h('b', {}, num() + LL_ASK[task]),
        h('div', { class: 'hint' }, LL_HINT[task]),
        llPick(base, fixed, task, ring, (next) => { st.ll = next; st.touched = true; render(); }, st.paint, (pt) => { st.paint = pt; st.touched = true; render(); }),
        !touched ? h('div', { class: 'why' }, '👆 Hình đang vẽ sẵn như khối đã xong bài. Con chạm cho giống khối đang cầm, rồi mới bấm Bắt đầu.')
          : problem ? h('div', { class: 'why bad' }, '⚠️ ' + problem)
          : done ? h('div', { class: 'why' }, task < 7 ? `✓ Khối của con đã xong bài ${task} rồi! Bấm nút dưới để sang bài ${task + 1}, cô giữ các màu con đã chạm.` : '✓ Khối của con đã giải xong cả 6 mặt rồi!') : null,
      ));
      st.ll = fixed;
      parts.push(meoCard(meoFor(task, undefined, undefined, touched && !problem ? fixed : undefined)));
      ready = touched && !problem && !done;
      startLabel = !touched ? 'Chạm cho giống khối của con' : problem ? 'Kiểm tra lại hình' : done ? 'Đã xong bài này' : 'Bắt đầu';
      if (touched && done && task < 7) carry = () => {
        // sang bài kế với chính khối này: giữ tâm trước và những gì đã khai
        const t = task + 1;
        const n = solvedModel();
        if (t === 5) { n.edgeUp = [...fixed.edgeUp]; }
        if (t === 6) { n.edgePiece = [...fixed.edgePiece]; }
        if (t === 7) { n.cornerPiece = [...fixed.cornerPiece]; n.cornerTwist = [...fixed.cornerTwist]; }
        st.task = t; st.ll = n; st.paint = undefined; st.touched = t === 7; // bài 6 đã khai đủ góc nên bài 7 dùng luôn
        render();
        say(TASK_SAY[t], true);
      };
    }
    const sc = h('div', { class: 'col scroll csetup' },
      ...parts,
      carry
        ? h('button', { class: 'big', on: { click: carry } }, icon('play'), `Sang bài ${task + 1} với khối này`)
        : h('button', { class: 'big', disabled: ready ? undefined : true, on: { click: () => open(st) } }, icon('play'), startLabel),
      task <= 2 ? h('button', { class: 'pill outline', on: { click: onFull } }, 'Bố mẹ: chọn viên bất kỳ, mặt trên bất kỳ') : null,
    );
    root.append(topBar('Bài tập tuỳ biến', onBack), sc);
    sc.scrollTop = keepScroll;
  }
  render();
  say('Con chọn bài, cầm Rubik như hình, rồi chạm cho giống khối của con.', true);
  return { el: root };
}

const TASK_SAY: Record<number, string> = {
  3: 'Tầng giữa: đưa viên cạnh không có trắng, không có vàng về nhà.',
  4: 'Chữ thập vàng: làm 4 cánh vàng trên mặt trên.',
  5: 'Cạnh vàng khớp màu: ô hông của 4 cánh trùng màu tâm bên.',
  6: 'Góc vàng về chỗ: đưa 4 góc về đúng nhà.',
  7: 'Xoay góc vàng: quay màu vàng của góc lên trên.',
};
const SLOT_NAME = ['trước bên phải', 'sau bên phải', 'sau bên trái', 'trước bên trái'];
const LL_ASK: Record<number, string> = {
  4: 'Trên mặt vàng, cánh nào đang có màu vàng? Chạm vào các cánh đó',
  5: 'Ô hông của mỗi cánh vàng màu gì? Chạm để đổi cho giống khối của con',
  6: 'Mỗi góc trên có 3 ô. Chạm từng ô để đổi màu cho giống khối của con',
  7: 'Màu vàng của mỗi góc đang ở đâu? Chạm vào ô vàng của góc',
};
const LL_HINT: Record<number, string> = {
  4: 'Hình nhìn từ trên xuống. Cánh là 4 ô giữa mỗi cạnh. Không cần nhìn 4 góc.',
  5: 'Chữ thập vàng đã xong. Thanh màu ngoài cùng là tâm các mặt bên; hàng ngay trong là ô hông.',
  6: 'Nhìn cả ô trên và 2 ô hông của mỗi góc. Màu vàng nằm ở đâu thì tô vàng ở đó, chạm nhiều lần để đổi màu.',
  7: 'Góc nào cũng đã đúng chỗ. Chạm ô vàng: ở trên, bên trái hay bên phải của góc.',
};
const parity4 = (p: number[]) => { let k = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) k++; return k % 2; };

/** Bài 3: 4 mặt bên nhìn thẳng; hàng dưới đã xong; chạm ô trái/phải của tâm (tầng giữa) để chọn nhà. */
function midPick(base: CubeState, ring: Color[], sel: Color[] | undefined, onPick: (cs: Color[]) => void) {
  const FACES: FaceName[] = ['F', 'R', 'B', 'L'];
  const selKey = sel ? [...sel].sort().join() : '';
  return h('div', { class: 'cnet mid' }, ...FACES.map((f, k) => h('div', { class: 'cface' },
    ...FACELETS.filter((x) => x.face === f).map((x) => {
      const isC = x.row === 1 && x.col === 1;
      if (x.row === 1 && !isC) {
        const a = x.col === 2 ? k : (k + 3) % 4;
        const cs = [ring[a], ring[(a + 1) % 4]];
        const on = cs.slice().sort().join() === selKey;
        return h('button', {
          class: 'ccell can' + (on ? ' home' : ''), 'aria-label': `Ô giữa tâm ${COLOR_NAME[cs[0]]} và tâm ${COLOR_NAME[cs[1]]}`,
          on: { click: () => onPick(cs) },
        }, on ? '🏠' : '');
      }
      const col = isC || x.row === 2 ? base[x.index] : undefined;
      return h('button', { class: 'ccell', disabled: true, style: col ? `background:${COLOR_CSS[col]}` : '', 'aria-label': isC ? `Tâm ${COLOR_NAME[base[x.index]]}` : 'Ô khác' });
    }),
    h('small', {}, FACE_NAME[f]),
  )));
}

/** Bài 3: viên đang ở đâu, cô sẽ làm gì. */
function middleWhy(placed: CubeState, cs: Color[]): string {
  if (atHome(placed, cs)) return `✓ Viên ${names(cs)} đã ở đúng nhà rồi.`;
  const f = findPiece(placed, cs)!;
  const home = homeFacelets(placed, cs);
  const sameSpot = [...f.faceletOf.values()].sort().join() === [...home.values()].sort().join();
  if (sameSpot) return '↻ Đúng chỗ nhưng bị lật. Cô dùng thần chú lấy viên ra tầng trên, rồi đưa vào lại từ phía kia.';
  if (f.piece.pos[1] === 0) return '✗ Viên đang kẹt ở tầng giữa, nhầm chỗ. Cô dùng thần chú lấy viên ra tầng trên trước, rồi mới đưa về nhà.';
  return '⭐ Viên đang ở tầng trên. Cô gạt hàng trên cho viên thành chữ T ở mặt trước, rồi đọc thần chú sang trái hoặc sang phải.';
}

/**
 * Bài 4–7: mặt trên nhìn từ trên xuống, có hàng ô hông và thanh tâm bên (lưới 7×7).
 * Chỉ tô màu những gì bài cần; chạm để đổi cho giống khối thật.
 */
function llPick(base: CubeState, m: LLModel, task: number, ring: Color[], onChange: (m: LLModel) => void, paint?: Color[][], onPaint?: (p: Color[][]) => void) {
  const CF = cornerFacelets();
  const paintAt = (f: number): [number, number] => { const j = CF.findIndex((fs) => fs.includes(f)); return [j, CF[j].indexOf(f)]; };
  const s = synthLL(base, m);
  const top = base[4];
  const N: Vec3[] = [[0, 0, 1], [1, 0, 0], [0, 0, -1], [-1, 0, 0]];
  const cells: Node[] = [];
  const edgeSlotOf = (ui: number) => EDGE_SLOTS.indexOf(ui);
  const cornerSlotOf = (ui: number) => CORNER_SLOTS.indexOf(ui);
  const pieceOf = (f: number) => PIECES.find((p) => p.facelets.includes(f))!;
  const uOf = (f: number) => pieceOf(f).facelets.find((x) => x < 9)!;
  const clone = (): LLModel => ({ edgePiece: [...m.edgePiece], edgeUp: [...m.edgeUp], cornerPiece: [...m.cornerPiece], cornerTwist: [...m.cornerTwist] });
  const shown = (f: number): Color | undefined => {
    const kind = kindAt(f);
    if (kind === 'center') return s[f];
    if (kind === 'edge') {
      if (task === 4) return s[f] === top ? top : undefined;
      return s[f];
    }
    if (task === 6 && paint) { const [j, i] = paintAt(f); return paint[j][i]; }
    return task >= 6 ? s[f] : undefined;
  };
  const tap = (f: number): (() => void) | undefined => {
    const kind = kindAt(f);
    if (kind === 'edge') {
      const j = edgeSlotOf(uOf(f));
      if (task === 4) return () => { const n = clone(); n.edgeUp[j] = !n.edgeUp[j]; onChange(n); say(n.edgeUp[j] ? 'Cánh này màu vàng.' : 'Cánh này chưa vàng.', true); };
      if (task === 5 && f >= 9) return () => { const n = clone(); n.edgePiece[j] = (n.edgePiece[j] + 1) % 4; onChange(n); say(`Ô hông màu ${COLOR_NAME[ring[n.edgePiece[j]]]}.`, true); };
      return undefined;
    }
    if (kind === 'corner') {
      const j = cornerSlotOf(uOf(f));
      if (task === 6 && paint && onPaint) return () => {
        const [pj, pi] = paintAt(f);
        const order = [top, ...ring];
        const next = order[(order.indexOf(paint[pj][pi]) + 1) % order.length];
        onPaint(paint.map((row, a) => row.map((c, b) => (a === pj && b === pi ? next : c))));
        say(`Màu ${COLOR_NAME[next]}.`, true);
      };
      if (task === 7) return () => { const n = clone(); n.cornerTwist[j] = pieceOf(f).facelets.indexOf(f); onChange(n); say(n.cornerTwist[j] === 0 ? 'Màu vàng quay lên trên rồi.' : 'Màu vàng quay ra mặt bên.', true); };
    }
    return undefined;
  };
  const cell = (f: number) => {
    const col = shown(f);
    const fn = tap(f);
    return h('button', {
      class: 'lcell' + (fn ? ' can' : '') + (f === 4 ? ' center' : '') + (f >= 9 ? ' rim' : ''), style: col ? `background:${COLOR_CSS[col]}` : '',
      disabled: fn ? undefined : true, 'aria-label': col ? `Ô màu ${COLOR_NAME[col]}` : 'Ô chưa cần nhìn', on: fn ? { click: fn } : {},
    });
  };
  for (let r = 0; r < 7; r++) for (let c = 0; c < 7; c++) {
    const inner = r >= 2 && r <= 4 && c >= 2 && c <= 4;
    if (inner) { cells.push(cell((r - 2) * 3 + (c - 2))); continue; }
    if (r === 0 && c === 3) { cells.push(h('span', { class: 'tbar s2', style: `background:${COLOR_CSS[ring[2]]}` })); continue; }
    if (r === 6 && c === 3) { cells.push(h('span', { class: 'tbar s0', style: `background:${COLOR_CSS[ring[0]]}` })); continue; }
    if (c === 0 && r === 3) { cells.push(h('span', { class: 'tbar s3', style: `background:${COLOR_CSS[ring[3]]}` })); continue; }
    if (c === 6 && r === 3) { cells.push(h('span', { class: 'tbar s1', style: `background:${COLOR_CSS[ring[1]]}` })); continue; }
    let ui = -1, side = -1;
    if (r === 1 && c >= 2 && c <= 4) { ui = c - 2; side = 2; }
    else if (r === 5 && c >= 2 && c <= 4) { ui = 6 + (c - 2); side = 0; }
    else if (c === 1 && r >= 2 && r <= 4) { ui = (r - 2) * 3; side = 3; }
    else if (c === 5 && r >= 2 && r <= 4) { ui = (r - 2) * 3 + 2; side = 1; }
    if (ui >= 0) { cells.push(cell(faceletAt(FACELETS[ui].pos, N[side]))); continue; }
    cells.push(h('span'));
  }
  return h('div', { class: 'llpick' }, ...cells);
}

const EDGE_U = [7, 5, 1, 3]; // ô mặt trên của nhà cạnh: trước, phải, sau, trái
const CORNER_U = [8, 2, 0, 6]; // nhà góc: trước-phải, phải-sau, sau-trái, trái-trước

/** Mặt trên nhìn từ trên xuống, có thanh màu tâm bên; chạm ô cạnh (hoặc góc) để chọn ô chưa đúng = nhà. */
function topPick(kind: 'edge' | 'corner', ring: Color[], sel: number, onPick: (k: number) => void, up: Color = 'W') {
  const cells: (Node | null)[] = [];
  const bar = (side: number) => h('span', { class: 'tbar s' + side, style: `background:${COLOR_CSS[ring[side]]}`, 'aria-hidden': 'true' });
  const homeAt = (i: number) => (kind === 'edge' ? EDGE_U : CORNER_U).indexOf(i);
  // lưới 5×5: hàng 0 và 4, cột 0 và 4 là thanh tâm bên
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) {
    if ((r === 0 || r === 4) && (c === 0 || c === 4)) { cells.push(h('span')); continue; }
    if (r === 0) { cells.push(c === 2 ? bar(2) : h('span')); continue; }
    if (r === 4) { cells.push(c === 2 ? bar(0) : h('span')); continue; }
    if (c === 0) { cells.push(r === 2 ? bar(3) : h('span')); continue; }
    if (c === 4) { cells.push(r === 2 ? bar(1) : h('span')); continue; }
    const i = (r - 1) * 3 + (c - 1);
    if (i === 4) { cells.push(h('span', { class: 'tcell center', style: `background:${COLOR_CSS[up]}`, 'aria-label': `Tâm ${COLOR_NAME[up]}` })); continue; }
    const k = homeAt(i);
    cells.push(h('button', {
      class: 'tcell' + (k >= 0 ? ' can' : '') + (k >= 0 && k === sel ? ' on' : ''),
      disabled: k >= 0 ? undefined : true,
      'aria-label': k >= 0 ? `Ô giữa tâm ${COLOR_NAME[up]} và tâm ${(kind === 'edge' ? [ring[k]] : [ring[k], ring[(k + 1) % 4]]).map((x) => COLOR_NAME[x]).join(', tâm ')}` : 'Ô khác loại',
      on: { click: () => onPick(k) },
    }, k >= 0 && k === sel ? '🏠' : ''));
  }
  return h('div', { class: 'tpick' }, ...cells);
}

/** Nhà là gì: lời giải thích cho người mới (hiện chữ). */
function homeWhy(kind: 'edge' | 'corner', cs: Color[]): string {
  return kind === 'edge'
    ? `🏠 Ô này là NHÀ của viên ${names(cs)}: chỗ giữa tâm ${COLOR_NAME[cs[0]]} và tâm ${COLOR_NAME[cs[1]]}. Viên cạnh có 2 màu, cả khối chỉ có 1 viên ${names(cs)}. Về đúng nhà khi: mặt trên là ${COLOR_NAME[cs[0]]}, ô hông là ${COLOR_NAME[cs[1]]} nằm ngay trên tâm ${COLOR_NAME[cs[1]]}.`
    : `🏠 Ô này là NHÀ của viên ${names(cs)}: góc giữa tâm ${COLOR_NAME[cs[0]]}, tâm ${COLOR_NAME[cs[1]]} và tâm ${COLOR_NAME[cs[2]]}. Viên góc có 3 màu, cả khối chỉ có 1 viên ${names(cs)}. Về đúng nhà khi: mặt trên là ${COLOR_NAME[cs[0]]}, hai ô hông khớp với tâm bên dưới.`;
}
function sayHome(kind: 'edge' | 'corner', cs: Color[]) {
  say(`Đây là nhà của viên ${names(cs)}.`, true);
  if (kind === 'edge') say(`Nhà nằm giữa tâm ${COLOR_NAME[cs[0]]} và tâm ${COLOR_NAME[cs[1]]}.`);
  else say(`Nhà là góc giữa tâm ${COLOR_NAME[cs[0]]}, tâm ${COLOR_NAME[cs[1]]} và tâm ${COLOR_NAME[cs[2]]}.`);
  say(`Giờ con tìm viên đó trên Rubik, rồi chạm vào ô màu ${COLOR_NAME[cs[0]]} của nó.`);
}

/** Viên đang ở đâu, vì sao chưa về nhà (đặc biệt khi đã nằm trên mặt trắng nhưng nhầm chỗ). */
function whereWhy(base: CubeState, placed: CubeState, cs: Color[], facelet: number): [string, string] {
  if (atHome(placed, cs)) return ['✓', `Viên ${names(cs)} đã ở đúng nhà rồi.`];
  const f = findPiece(placed, cs)!;
  const home = homeFacelets(placed, cs);
  const sameSpot = [...f.faceletOf.values()].sort().join() === [...home.values()].sort().join();
  if (sameSpot) return ['↻', `Đúng chỗ nhưng bị lật: màu ${COLOR_NAME[cs[0]]} không nằm ở mặt trên.`];
  if (facelet < 9) {
    // nằm trên mặt trắng nhưng nhầm chỗ: ô hông nằm trên tâm khác màu
    const side = cs[1];
    const under = base[Math.floor(f.faceletOf.get(side)! / 9) * 9 + 4];
    return cs.length === 2
      ? ['✗', `Viên này ở trên mặt ${COLOR_NAME[cs[0]]} nhưng nhầm cánh: ô hông ${COLOR_NAME[side]} đang nằm trên tâm ${COLOR_NAME[under]}, khác màu.`]
      : ['✗', `Viên này ở trên mặt ${COLOR_NAME[cs[0]]} nhưng nhầm góc: ô hông ${COLOR_NAME[side]} đang nằm trên tâm ${COLOR_NAME[under]}, khác màu.`];
  }
  return ['⭐', `Viên này đang ở mặt ${FACE_NAME[FACELETS[facelet].face]}, chưa lên mặt ${COLOR_NAME[cs[0]]}.`];
}

// ---------------------------------------------------------------------------
// Bước nhỏ (anh Cường 25/12: "từng step sẽ được gì, theo bộ thần chú nào; vẽ mấy chục lượt thì Bắp dễ lạc và nản").
// Bé chỉ thấy bước nhỏ đang làm: thần chú nào, lần mấy, các lượt của lần này, và hình "làm xong được".
// ---------------------------------------------------------------------------
export interface Unit { start: number; end: number; name: string; reps: number; repLen: number; spell: boolean }
const prepName = (ms: Move[]): string =>
  ms.every((m) => m.base === 'y' || m.base === 'x' || m.base === 'z') ? (ms.some((m) => m.base === 'z') ? 'Lật cả khối' : 'Cầm lại: quay cả khối')
  : ms.every((m) => m.base === 'U') ? 'Gạt hàng trên'
  : ms.every((m) => m.base === 'D') ? 'Xoay tầng đáy'
  : ms.every((m) => m.base === 'F') ? (ms.length === 2 && ms[0].turns === ms[1].turns ? 'Mặt trước 2 lần: cánh về nhà' : 'Xoay mặt trước')
  : 'Đưa viên về vị trí chuẩn';
/** Chia đường đi thành bước nhỏ: các lần lặp liền nhau của cùng một thần chú là một bước; lượt lẻ giữa các thần chú là một bước chuẩn bị. */
export function unitsOf(moves: Move[], tags: SpellTag[]): Unit[] {
  const out: Unit[] = [];
  let i = 0;
  while (i < moves.length) {
    const t = tags[i];
    if (t && t.i === 0) {
      let reps = 0, j = i;
      while (j < moves.length && tags[j] && tags[j]!.name === t.name && tags[j]!.i === 0 && tags[j]!.n === t.n) { reps++; j += t.n; }
      out.push({ start: i, end: j, name: t.name, reps, repLen: t.n, spell: true });
      i = j;
    } else {
      let j = i;
      const cat = (m: Move) => ('xyz'.includes(m.base) ? 'c' : m.base === 'U' || m.base === 'D' || m.base === 'F' ? m.base : 'o');
      while (j < moves.length && !(tags[j] && tags[j]!.i === 0) && j - i < 6 && cat(moves[j]) === cat(moves[i])) j++;
      if (j === i) j = i + 1;
      out.push({ start: i, end: j, name: prepName(moves.slice(i, j)), reps: 1, repLen: j - i, spell: false });
      i = j;
    }
  }
  return out;
}
export interface UnitNow { u: Unit; no: number; count: number; rep: number; rest: Move[]; restTags: SpellTag[]; title: string; after: CubeState }
/** Bước nhỏ đang làm tại vị trí idx của đường đi đầy đủ. */
export function unitNow(moves: Move[], idx: number, cube: CubeState): UnitNow | undefined {
  if (idx >= moves.length) return undefined;
  const tags = spellTags(moves);
  const units = unitsOf(moves, tags);
  const no = units.findIndex((u) => idx >= u.start && idx < u.end);
  if (no < 0) return undefined;
  const u = units[no];
  const rep = u.spell ? Math.floor((idx - u.start) / u.repLen) + 1 : 1;
  // các lượt còn lại của lần này (thần chú) hoặc của bước chuẩn bị
  const stop = u.spell ? u.start + rep * u.repLen : u.end;
  const rest = moves.slice(idx, stop);
  let after = cube;
  for (const m of moves.slice(idx, u.end)) after = applyMove(after, m);
  const title = u.spell ? `✨ ${u.name}${u.reps > 1 ? ` · lần ${rep}/${u.reps}` : ''}` : `👉 ${u.name}`;
  return { u, no: no + 1, count: units.length, rep, rest, restTags: tags.slice(idx, stop), title, after };
}
/** Hàng bước nhỏ: các lượt của lần đang làm, rồi hình "làm xong được". */
/** Nút "Làm lại" trên thanh trên (anh Cường 25/12): về đúng khối lúc bắt đầu bài, khác Hoàn tác (lùi 1 lượt) và Xáo khối mới. */
export function restartBtn(again: () => void): Node[] {
  return [muteButton(), h('button', { class: 'pill restart', 'aria-label': 'Làm lại bài này từ đầu', on: { click: () => { say('Làm lại từ đầu bài này nhé.', true); again(); } } }, icon('replay'), h('span', {}, 'Làm lại'))];
}

/** Thu gọn / mở rộng hàng lượt (anh Cường 25/12, trước là nút Luyện): thu gọn thì ẩn hàng lượt, mũi tên và công thức để bé tự nhớ, bấm Gợi ý mới hiện. Lưu trên máy. */
export const isPractice = () => load().settings.practice === true;
export function togglePractice() {
  const d = load();
  d.settings.practice = !isPractice();
  save(d);
  say(d.settings.practice ? 'Cô thu gọn các lượt: con tự nhớ nhé. Quên thì bấm Gợi ý.' : 'Cô mở rộng, hiện lại các lượt cho con.', true);
}

/** Hiện các lượt vừa đủ bề ngang (anh Cường 25/12: "hiện đủ nếu khoảng trống cho phép"), chỉ ghi +n khi thiếu chỗ. */
function fitPath(row: HTMLElement) {
  const steps = [...row.querySelectorAll<HTMLElement>('.cstep')];
  const more = row.querySelector<HTMLElement>('.cmore');
  if (!more || !steps.length) return;
  steps.forEach((s) => { s.style.display = ''; });
  more.style.display = 'none';
  const W = row.clientWidth - 6; // trừ lề chừa cho viền cam của lượt đang làm
  if (W <= 0) return;
  const gap = 4;
  const widths = steps.map((s) => s.offsetWidth + gap);
  const total = widths.reduce((a, b) => a + b, 0);
  if (total <= W + gap) return;
  let used = 44; // chỗ cho "+n"
  let n = 0;
  while (n < steps.length && used + widths[n] <= W + gap) used += widths[n++];
  n = Math.max(1, n);
  steps.forEach((s, k) => { s.style.display = k < n ? '' : 'none'; });
  more.textContent = `+${steps.length - n}`;
  more.style.display = '';
}

export function unitRow(un: UnitNow | undefined, cube: CubeState, afterPic: (s: CubeState) => Node, onPractice?: () => void) {
  if (!un) return h('div', { class: 'unitrow' });
  const practice = isPractice();
  const toggle = onPractice
    ? h('button', { class: 'practbtn' + (practice ? ' on' : ''), 'aria-expanded': practice ? 'false' : 'true', 'aria-label': practice ? 'Mở rộng: hiện lại các lượt và mũi tên' : 'Thu gọn: ẩn các lượt để con tự nhớ', on: { click: () => { togglePractice(); onPractice(); } } }, practice ? '▼ Mở rộng' : '▲ Thu gọn')
    : null;
  if (practice) {
    return h('div', { class: 'unitrow practice', 'aria-label': un.title },
      h('div', { class: 'unitmoves' },
        h('div', { class: 'unithead' }, h('small', {}, `Bước nhỏ ${un.no}/${un.count}${un.u.spell && un.u.reps > 1 ? ` · lần ${un.rep}/${un.u.reps}` : ''} · còn ${un.rest.length} lượt`)),
        h('div', { class: 'practmsg' }, 'Đã thu gọn: con tự nhớ các lượt. Quên thì bấm 💡 Gợi ý.')),
      toggle,
      h('div', { class: 'unitafter', role: 'img', 'aria-label': 'Làm xong bước này được như hình' }, h('small', {}, 'Xong được'), afterPic(un.after)),
    );
  }
  const all = un.rest.length;
  const row = h('div', { class: 'cpath fit', 'aria-label': `Đường đi: ${all} lượt` }, ...un.rest.map((m, k) =>
    h('span', { class: 'cstep' + (k === 0 ? ' now' : '') + (un.restTags[k] ? ' sp' : '') + (un.restTags[k] && un.restTags[k]!.i === 0 ? ' sp0' : '') }, m.base === 'y' || m.base === 'z' ? cubeTurnIcon(m, 34) : moveIcon(m, 34), h('b', { class: 'mcode' }, moveCode(m)), h('small', {}, moveShort(m)))),
    h('span', { class: 'cmore', style: 'display:none' }, ''));
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(() => fitPath(row)).observe(row);
  requestAnimationFrame(() => fitPath(row));
  return h('div', { class: 'unitrow', 'aria-label': un.title },
    h('div', { class: 'unitmoves' },
      h('div', { class: 'unithead' }, h('small', {}, `Bước nhỏ ${un.no}/${un.count}: ${un.u.spell ? (un.u.reps > 1 ? `lần ${un.rep}/${un.u.reps}, ` : '') + 'các lượt của lần này' : 'các lượt'}`)),
      row),
    toggle,
    h('div', { class: 'unitafter', role: 'img', 'aria-label': 'Làm xong bước này được như hình' }, h('small', {}, 'Xong được'), afterPic(un.after)),
  );
}
