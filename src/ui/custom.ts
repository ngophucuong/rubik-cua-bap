/**
 * Bài tập tuỳ biến (bố mẹ đặt nhanh, theo ý anh Cường 21/12): chỉ cần màu tâm trên, màu tâm hướng vào mình,
 * viên nguồn và ô nó đang nằm. App dẫn đường ngắn nhất đưa viên đó về nhà; bé xoay theo trên Rubik thật,
 * hoặc tự bấm trên Rubik ảo. Chỉ biết viên này nên các viên khác vẽ xám và có thể bị xê dịch.
 */
import { FACELETS, applyMove, findPiece, type Color, type CubeState, type FaceName, type Move } from '../core/cube';
import { allPieces, atHome, baseState, homeFacelets, kindAt, placePiece, solvePiece, synthPlace } from '../core/custom';
import { centerColor } from '../core/cube';
import { cubeTurnIcon } from './spellPractice';
import { moveShort, moveSpoken } from '../core/moveText';
import { PAD_MOVES } from '../core/layers';
import { COLOR_NAME } from '../core/validate';
import { CubeView, COLOR_CSS } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { explainOnTap, pieceIcon, teacher, topBar } from './components';
import { moveIcon } from './pad';
import type { Screen } from './router';

const ORDER: Color[] = ['W', 'Y', 'R', 'O', 'G', 'B'];
const OPP: Record<Color, Color> = { W: 'Y', Y: 'W', R: 'O', O: 'R', G: 'B', B: 'G' };
const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');
const FACE_NAME: Record<FaceName, string> = { U: 'Trên', F: 'Trước', R: 'Phải', B: 'Sau', L: 'Trái', D: 'Dưới' };
const CENTERS = [4, 13, 22, 31, 40, 49];

export interface CustomSetup { up: Color; front: Color; colors?: Color[]; facelet?: number; kind?: 'edge' | 'corner'; keep?: Color[][] }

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
export function customPlayScreen(setup: CustomSetup, onBack: () => void): Screen {
  const colors = setup.colors!;
  const keep = setup.keep ?? [];
  const start = (setup.kind ? synthPlace : placePiece)(baseState(setup.up, setup.front), colors, setup.facelet!)!;
  let cube: CubeState = start;
  let history: CubeState[] = [];
  let busy = false;
  let hint: Move | undefined;
  const root = h('div', { class: 'screen play customp' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, cube);
  view.greyOut = true; // app chỉ biết tâm và viên này: các ô khác luôn xám
  view.dimHex = 0x9aa3b5;
  view.autoTurn = false;
  view.setFit(2.7);
  const plan0 = solvePiece(start, colors, keep);
  const keepText = keep.length ? ` Cô giữ nguyên ${keep.length} bạn đã về nhà.` : ' Cô chỉ lo viên này, các viên khác có thể xê dịch.';
  const homeText = `nhà giữa tâm ${colors.map((c) => COLOR_NAME[c]).join(' và tâm ')}`;

  // Giữ kế hoạch đã tính: giữa chừng thần chú, các bạn đã về nhà tạm rời nhà nên không tính lại từ đầu được.
  let plan: { keys: string[]; moves: Move[] } = { keys: [], moves: [] };
  const pathNow = (): Move[] => {
    const k = cube.join('');
    const i = plan.keys.lastIndexOf(k);
    if (i >= 0) return plan.moves.slice(i);
    const moves = solvePiece(cube, colors, keep);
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
    cube = applyMove(cube, m);
    busy = false;
    if (atHome(cube, colors)) say(`Giỏi quá! Viên ${names(colors)} về nhà rồi!`, true);
    render();
  }

  function render() {
    clear(root);
    const done = atHome(cube, colors);
    const path = done ? [] : pathNow();
    view.setState(cube);
    view.setMarks({ star: [...findPiece(cube, colors)!.faceletOf.values()], home: [...homeFacelets(cube, colors).values()], focus: [...CENTERS, ...keep.filter((cs) => atHome(cube, cs)).flatMap((cs) => [...findPiece(cube, cs)!.faceletOf.values()])] });
    view.showArrow(busy ? undefined : hint);
    const goal = explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Đưa viên ${names(colors)} về ${homeText}` },
      h('span', { class: 'gpart' }, icon('star'), pieceIcon(colors, 40)), h('span', { class: 'eq' }, '➜'), h('span', { class: 'gpart' }, pieceIcon(colors, 40, 'home'))),
    () => `Đưa viên ${names(colors)} về ${homeText}. Các ô xám là chỗ cô không biết màu.`);
    root.append(
      topBar('Bài tập tuỳ biến', onBack),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik 3D' }, gl, goal),
        h('div', { class: 'col' },
          done
            ? teacher('🎉 Về nhà rồi!', `Viên ${names(colors)} đã nằm đúng ${homeText}. (${history.length} lượt)`, false)
            : teacher(`Còn ${path.length} lượt`, `Cầm Rubik: tâm ${COLOR_NAME[centerColor(cube, 'U')]} ở trên, tâm ${COLOR_NAME[centerColor(cube, 'F')]} hướng vào con.${keepText}`, false),
          h('div', { class: 'cpath', 'aria-label': `Đường đi: ${path.length} lượt` }, ...(done ? [] : path.slice(0, 7)).map((m, k) =>
            h('span', { class: 'cstep' + (k === 0 ? ' now' : '') }, m.base === 'y' ? cubeTurnIcon(m, 34) : moveIcon(m, 34), h('small', {}, moveShort(m)))), path.length > 7 ? h('span', { class: 'cmore' }, `+${path.length - 7}`) : null),
          h('div', { class: 'pad cpad', role: 'group', 'aria-label': 'Các lượt xoay' },
            ...[...PAD_MOVES.filter((m) => m.base !== 'B'), { base: 'y', turns: 1 } as Move, { base: 'y', turns: -1 } as Move].map((m) => h('button', {
              class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''),
              'aria-label': moveShort(m), disabled: done || busy ? true : undefined, on: { click: () => turn(m) },
            }, m.base === 'y' ? cubeTurnIcon(m) : moveIcon(m), h('span', { class: 'padlbl' }, m.base === 'y' ? (m.turns === 1 ? 'Cả khối ←' : 'Cả khối →') : moveShort(m))))),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; hint = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: done || busy ? true : undefined, on: { click: () => { hint = path[0]; render(); say(`Thử nút có viền cam: ${moveSpoken(path[0])}`, true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow' + (done ? ' hot' : ''), disabled: busy ? true : undefined, on: { click: () => { if (done) onBack(); else turn(path[0]); } } }, icon('play'), h('span', { class: 'padlbl' }, done ? 'Bài khác' : 'Cô làm mẫu')),
          ),
        ),
      ),
    );
  }
  render();
  say(`Đưa viên ${names(colors)} về ${homeText}. Có ${plan0.length} lượt.${keepText}`, true);
  return { el: root, dispose: () => view.dispose() };
}


/** Mặt trải phẳng: tâm có màu, ô của viên đã đặt có màu; chỉ chạm được ô đúng loại viên. */
function netOf(base: CubeState, colors: Color[] | undefined, placed: CubeState | undefined, onPick: (i: number) => void) {
  const pieceCells = placed && colors ? new Map([...findPiece(placed, colors)!.faceletOf].map(([c, i]) => [i, c])) : new Map<number, Color>();
  const face = (f: FaceName) => h('div', { class: 'cface' },
    ...FACELETS.filter((x) => x.face === f).map((x) => {
      const isC = CENTERS.includes(x.index);
      const col = isC ? base[x.index] : pieceCells.get(x.index);
      const can = !!colors && !isC && kindAt(x.index) === (colors.length === 2 ? 'edge' : 'corner');
      return h('button', {
        class: 'ccell' + (can ? ' can' : '') + (!isC && col ? ' set' : ''),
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
 * Hình nhà nhìn từ TRÊN xuống (mặt trắng), tâm hướng vào con ở phía dưới hình:
 * ô nhà có viền cam và ngôi nhà; thanh màu bên cạnh là màu tâm bên (nhà cạnh: 1 thanh, nhà góc: 2 thanh).
 */
function homePic(kind: 'edge' | 'corner', k: number, ring: Color[], size = 64): SVGSVGElement {
  const cell = 15, g = 2, o = 12;
  const EDGE_CELL = [[2, 1], [1, 2], [0, 1], [1, 0]]; // trước, phải, sau, trái
  const CORNER_CELL = [[2, 2], [0, 2], [0, 0], [2, 0]]; // trước-phải, phải-sau, sau-trái, trái-trước
  const [hr, hc] = (kind === 'edge' ? EDGE_CELL : CORNER_CELL)[k];
  let out = '';
  for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) {
    const x = o + c * (cell + g), y = o + r * (cell + g);
    const home = r === hr && c === hc;
    const fill = r === 1 && c === 1 ? '#FFFFFF' : home ? '#FFF1E6' : '#D5DAE3';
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
 * chọn tâm hướng vào mình, chọn NHÀ trước (bạn trắng nào), rồi chạm chỗ màu trắng của bạn ấy đang nằm.
 */
export function customQuickScreen(onBack: () => void, open: (s: CustomSetup) => void, onFull: () => void, init: CustomSetup = { up: 'W', front: 'R', kind: 'edge' }): Screen {
  const st: CustomSetup = { ...init, up: 'W', kind: init.kind ?? 'edge' };
  const root = h('div', { class: 'screen' });
  const SIDES: Color[] = ['R', 'B', 'O', 'G']; // theo vòng: trước → phải → sau → trái (khi trắng ở trên)
  function render() {
    clear(root);
    const base = baseState('W', st.front);
    // các tâm bên theo thứ tự trước, phải, sau, trái của khối này
    const ring = [base[22], base[13], base[49], base[40]] as Color[];
    const homes: Color[][] = st.kind === 'edge' ? ring.map((c) => ['W', c]) : ring.map((c, k) => ['W', c, ring[(k + 1) % 4]]);
    const placed = st.colors && st.facelet !== undefined ? synthPlace(base, st.colors, st.facelet) : undefined;
    // nhà khác có thể đánh dấu "đã có bạn": bài cạnh → 3 cánh còn lại; bài góc → 4 cánh chữ thập + 3 góc còn lại
    const others: { cs: Color[]; kind: 'edge' | 'corner'; k: number }[] = st.colors
      ? [...ring.map((c, k) => ({ cs: ['W', c] as Color[], kind: 'edge' as const, k })), ...(st.kind === 'corner' ? ring.map((c, k) => ({ cs: ['W', c, ring[(k + 1) % 4]] as Color[], kind: 'corner' as const, k })) : [])]
          .filter((o) => o.cs.join() !== st.colors!.join())
      : [];
    if (st.keep === undefined && st.colors) st.keep = st.kind === 'corner' ? others.filter((o) => o.kind === 'edge').map((o) => o.cs) : [];
    const kept = (cs: Color[]) => !!st.keep?.some((x) => x.join() === cs.join());
    const big = (on: boolean, click: () => void, label: string, ...kids: (Node | string)[]) =>
      h('button', { class: 'qbtn' + (on ? ' on' : ''), 'aria-label': label, 'aria-pressed': String(on), on: { click } }, ...kids);
    root.append(
      topBar('Bài tập tuỳ biến', onBack),
      h('div', { class: 'col scroll csetup' },
        teacher('Mặt trắng ở trên nhé!', 'Cầm Rubik cho tâm trắng nằm trên cùng.', false),
        h('div', { class: 'card' },
          h('b', {}, '1. Bài nào?'),
          h('div', { class: 'qrow' },
            big(st.kind === 'edge', () => { st.kind = 'edge'; st.colors = undefined; st.facelet = undefined; render(); say('Chữ thập trắng: đưa bạn cạnh trắng về nhà.', true); }, 'Chữ thập trắng', homePic('edge', 0, ['R', 'B', 'O', 'G'], 56), h('span', {}, 'Chữ thập trắng')),
            big(st.kind === 'corner', () => { st.kind = 'corner'; st.colors = undefined; st.facelet = undefined; render(); say('Kín mặt trắng: đưa bạn góc trắng về nhà.', true); }, 'Kín mặt trắng', homePic('corner', 0, ['R', 'B', 'O', 'G'], 56), h('span', {}, 'Kín mặt trắng')),
          ),
          h('b', {}, '2. Tâm nào hướng vào con?'),
          h('div', { class: 'qrow' }, ...SIDES.map((c) => h('button', {
            class: 'cswatch big' + (st.front === c ? ' on' : ''), style: `background:${COLOR_CSS[c]}`, 'aria-label': `Tâm ${COLOR_NAME[c]} hướng vào con`,
            on: { click: () => { st.front = c; st.colors = undefined; st.facelet = undefined; render(); say(`Tâm ${COLOR_NAME[c]} hướng vào con`, true); } },
          }))),
        ),
        h('div', { class: 'card' },
          h('b', {}, '3. Chọn nhà 🏠'),
          h('div', { class: 'hint' }, 'Hình nhìn từ trên xuống: tâm hướng vào con ở phía dưới hình.'),
          h('div', { class: 'qrow' }, ...homes.map((cs, k) => big(!!st.colors && st.colors.join() === cs.join(), () => {
            st.colors = cs; st.facelet = undefined; st.keep = undefined; render();
            say(`Nhà của bạn ${names(cs)}. Giờ con tìm bạn ${names(cs)} trên Rubik, rồi chạm vào ô màu trắng của bạn ấy.`, true);
          }, `Nhà của bạn ${names(cs)}`, homePic(st.kind!, k, ring), h('small', {}, names(cs.slice(1)))))),
        ),
        st.colors
          ? h('div', { class: 'card' },
              h('b', {}, `4. Bạn ${names(st.colors)} ⭐ đang ở đâu? Chạm ô màu trắng của bạn ấy`),
              netOf(base, st.colors, placed, (i) => { st.facelet = i; render(); say('Đúng chỗ đó chưa? Đúng thì bấm Bắt đầu.', true); }),
            )
          : null,
        st.colors && st.facelet !== undefined
          ? h('div', { class: 'card' },
              h('b', {}, '5. Nhà nào đã có bạn rồi? Cô sẽ giữ nguyên'),
              h('div', { class: 'qrow' }, ...others.map((o) => big(kept(o.cs), () => {
                st.keep = kept(o.cs) ? st.keep!.filter((x) => x.join() !== o.cs.join()) : [...(st.keep ?? []), o.cs];
                render();
                say(kept(o.cs) ? `Nhà ${names(o.cs.slice(1))} đã có bạn, cô giữ nguyên.` : `Nhà ${names(o.cs.slice(1))} còn trống.`, true);
              }, `Nhà ${names(o.cs)} ${kept(o.cs) ? 'đã có bạn' : 'còn trống'}`, homePic(o.kind, o.k, ring, 44), h('small', {}, kept(o.cs) ? '✓ có bạn' : 'trống')))),
            )
          : null,
        h('button', { class: 'big', disabled: placed ? undefined : true, on: { click: () => open(st) } },
          icon('play'), placed ? (atHome(placed, st.colors!) ? 'Bạn ấy đã ở nhà rồi' : 'Bắt đầu') : 'Chọn đủ 4 bước'),
        h('button', { class: 'pill outline', on: { click: onFull } }, 'Bố mẹ: chọn viên bất kỳ, mặt trên bất kỳ'),
      ),
    );
  }
  render();
  say('Mặt trắng ở trên. Con chọn bài, chọn tâm hướng vào con, chọn nhà, rồi chạm chỗ bạn ấy đang nằm.', true);
  return { el: root };
}
