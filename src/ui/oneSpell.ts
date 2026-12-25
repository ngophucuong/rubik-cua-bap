/**
 * Bài luyện riêng "Chỉ một thần chú" (anh Cường chốt 21/12, theo video solv3D): sau chữ thập trắng,
 * cả khối chỉ dùng thần chú tay phải (R U R' U') và tay trái soi gương (F' U' F U), cùng các lượt gạt/quay/lật.
 * Bé chọn bắt đầu từ bước nào (3–8), tự bấm trên Rubik ảo; gợi ý lấy từ src/core/oneSpell.ts.
 */
import { FACELETS, applyMove, findPiece, isSolved, parseAlg, type Color, type CubeState, type Move } from '../core/cube';
import { homeFacelets } from '../core/solver';
import { FLIP, ONE_GOAL, ONE_ALGS, ONE_NAME, ONE_STEPS, makeOneHinter, makeOneTask, oneStepOf, type OneAction, type OneKey, type OneStep } from '../core/oneSpell';
import { makeStageStart } from '../core/spellPractice';
import { moveShort, moveSpoken } from '../core/moveText';
import { load } from '../store';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { colorToggle, explainOnTap, pieceIcon, teacher, topBar } from './components';
import { moveIcon } from './pad';
import { cubeTurnIcon } from './spellPractice';
import type { Screen } from './router';

const M = (a: string): Move => parseAlg(a)[0];
const PADS: Record<OneStep, Move[]> = {
  3: [M('U'), M("U'"), M('y'), M("y'")],
  4: [M('U'), M("U'"), M('y'), M("y'")],
  5: [M('U'), M("U'"), M('F'), M("F'")],
  6: [M('U'), M("U'"), M('y'), M("y'")],
  7: [M('U'), M("U'"), M('y'), M("y'")],
  8: [FLIP, M("D'"), M('D')],
};
// câu cố định (để giọng cô thu sẵn nguyên câu)
const INTRO: Record<OneStep, string> = {
  3: 'Bước 3: Góc trắng. Lặp tay phải đến khi góc vào nhà.',
  4: 'Bước 4: Tầng giữa. Tìm chữ T, rồi tay phải, tay trái.',
  5: 'Bước 5: Dấu cộng vàng. Mặt trước quay phải, tay phải, Mặt trước quay trái.',
  6: 'Bước 6: Khớp cạnh vàng. Cạnh khớp ra trước, tay phải, Trên hai lần, tay phải, Trên sang trái, tay phải.',
  7: 'Bước 7: Góc vàng về chỗ. Tay phải 3 lần, tay trái 3 lần.',
  8: 'Bước 8: Xoay góc vàng. Lật khối, lặp tay phải đến khi vàng quay xuống.',
};
const NEXT: Record<OneStep, string> = {
  3: 'Giỏi quá!', 4: 'Xong góc trắng! Sang bước 4: tầng giữa.', 5: 'Xong tầng giữa! Sang bước 5: dấu cộng vàng.',
  6: 'Có dấu cộng vàng rồi! Sang bước 6: khớp cạnh vàng.', 7: 'Cạnh vàng khớp rồi! Sang bước 7: góc vàng về chỗ.', 8: 'Góc vàng đúng chỗ rồi! Sang bước 8: xoay góc vàng.',
};
const isFlip = (m: Move) => m.base === 'z';
const label = (m: Move) => (isFlip(m) ? 'Lật ngược khối' : m.base === 'y' ? (m.turns === 1 ? 'Cả khối ←' : 'Cả khối →') : moveShort(m));
const spoken = (m: Move) => (isFlip(m) ? 'Lật ngược cả khối, vàng xuống dưới' : moveSpoken(m));

function flipIcon(size = 58): SVGSVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', '0 0 66 66');
  el.setAttribute('width', String(size));
  el.setAttribute('height', String(size));
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('class', 'mvicon');
  // khối: nửa trên vàng, nửa dưới trắng; mũi tên vòng lật
  el.innerHTML = `<rect x="14" y="8" width="38" height="24" rx="5" fill="#F7C531" stroke="#1B1F2A" stroke-width="2"/><rect x="14" y="34" width="38" height="24" rx="5" fill="#fff" stroke="#1B1F2A" stroke-width="2"/>`
    + `<path d="M8 40 C2 22 14 8 26 6" fill="none" stroke="#FF8A00" stroke-width="5" stroke-linecap="round"/><path d="M20 1 L28 6 L21 12" fill="none" stroke="#FF8A00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`
    + `<path d="M58 26 C64 44 52 58 40 60" fill="none" stroke="#FF8A00" stroke-width="5" stroke-linecap="round"/><path d="M46 65 L38 60 L45 54" fill="none" stroke="#FF8A00" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
  return el;
}

/** opts: bài tập g (2..6) chỉ làm bước g+1 (bài 6: bước 7–8) theo cách "Chỉ một thần chú". */
export function oneSpellScreen(onBack: () => void, opts: { goal?: number } = {}): Screen {
  const g = opts.goal;
  const first: OneStep = g ? ((g + 1) as OneStep) : 3;
  const last: OneStep = g ? (g === 6 ? 8 : ((g + 1) as OneStep)) : 8;
  const steps = ONE_STEPS.filter((x) => x.id >= first && x.id <= last);
  const reached = (c: CubeState) => (last === 8 ? isSolved(c) : ONE_GOAL[last](c));
  const root = h('div', { class: 'screen play spellp onesp' });
  const gl = h('div', { class: 'gl' });
  let from: OneStep = first;
  const newCube = () => makeOneTask(from, () => makeStageStart(2));
  let cube: CubeState = newCube();
  let hinter = makeOneHinter();
  const view = new CubeView(gl, cube);
  view.greyOut = load().settings.fullColor !== true;
  view.autoTurn = false;
  view.setFit(2.7);
  let history: CubeState[] = [];
  let busy = false;
  let won = false;
  let spells = 0;
  let shown: OneAction | undefined;
  let lost = false;
  let lastStep: OneStep = from;

  const stepNow = (): OneStep => {
    const hi = won ? undefined : hinter(cube);
    if (hi) return hi.step;
    if (cube[4] === 'W') return 8; // đã lật
    const s = oneStepOf(cube);
    return s === 9 ? 8 : s;
  };
  const stepName = (st: OneStep) => ONE_STEPS.find((x) => x.id === st)!;

  const newTask = (st: OneStep = from) => {
    from = st;
    cube = newCube();
    hinter = makeOneHinter();
    history = [];
    won = false;
    spells = 0;
    shown = undefined;
    lost = false;
    lastStep = from;
    render();
    say(INTRO[from], true);
  };

  const after = () => {
    busy = false;
    shown = undefined;
    lost = false;
    if (reached(cube)) {
      won = true;
      say(last === 8 ? `Giỏi quá! Xong cả khối rồi! Con dùng ${spells} lần thần chú.` : `Giỏi quá! Con xong bài ${g} rồi! Con dùng ${spells} lần thần chú.`, true);
    } else {
      const st = stepNow();
      if (st > lastStep) say(NEXT[st], true);
      lastStep = st;
    }
    render();
  };

  async function turn(m: Move) {
    if (busy || won) return;
    busy = true;
    view.showArrow(undefined);
    say(spoken(m));
    if (isFlip(m)) {
      // lật = nghiêng cả khối 2 lần
      await view.animateMove({ base: 'z', turns: 1 }, 450);
      await view.animateMove({ base: 'z', turns: 1 }, 450);
    } else await view.animateMove(m, 600);
    history.push(cube);
    cube = applyMove(cube, m);
    after();
  }

  async function cast(k: OneKey) {
    if (busy || won) return;
    busy = true;
    view.showArrow(undefined);
    say(ONE_NAME[k]);
    render();
    history.push(cube);
    for (const m of parseAlg(ONE_ALGS[k])) {
      view.showArrow(m);
      await new Promise((r) => setTimeout(r, 120));
      await view.animateMove(m, 420);
      cube = applyMove(cube, m);
    }
    spells++;
    view.showArrow(undefined);
    after();
  }

  // Cô làm mẫu: xoay CHẬM từng lượt, có mũi tên đứng trước lượt và cô đọc tên lượt, để Bắp làm theo trên khối thật
  let playing = false;
  const SLOW = 1300, PAUSE = 900;
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  async function slowMove(m: Move) {
    view.showArrow(isFlip(m) ? undefined : m);
    say(spoken(m), true);
    await wait(PAUSE);
    if (isFlip(m)) { await view.animateMove({ base: 'z', turns: 1 }, SLOW); await view.animateMove({ base: 'z', turns: 1 }, SLOW); }
    else await view.animateMove(m, SLOW);
    cube = applyMove(cube, m);
    view.setState(cube);
    view.showArrow(undefined);
    await wait(PAUSE / 2);
  }
  async function demoOne(): Promise<boolean> {
    const hi = hinter(cube);
    if (!hi) { lost = true; return false; }
    history.push(cube);
    if (hi.kind === 'move') await slowMove(hi.move);
    else {
      say(ONE_NAME[hi.key], true);
      await wait(1200);
      for (const m of parseAlg(ONE_ALGS[hi.key])) await slowMove(m); // làm trọn thần chú rồi mới dừng
      spells++;
    }
    return true;
  }
  async function demo(all: boolean) {
    if (busy || won) { if (playing) playing = false; return; }
    busy = true; shown = undefined; lost = false;
    playing = all;
    const st0 = stepNow();
    render();
    say(all ? 'Cô làm mẫu chậm cả bước này. Con cầm Rubik, nhìn và làm theo nhé.' : 'Cô làm mẫu chậm, con nhìn rồi làm theo nhé.', true);
    await wait(1500);
    do {
      if (!(await demoOne())) break;
      render();
    } while (playing && !reached(cube) && stepNow() === st0);
    playing = false;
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
    say(hi.kind === 'move' ? `Thử nút có viền cam: ${spoken(hi.move)}.` : `Bấm ${ONE_NAME[hi.key]} nhé.`, true);
    say(hi.say);
  };

  const same = (a?: Move, b?: Move) => !!a && !!b && a.base === b.base && a.turns === b.turns;
  const hintMove = () => (shown?.kind === 'move' ? shown.move : undefined);

  const moveBtn = (m: Move) =>
    h('button', {
      'data-move': m.base + (m.turns < 0 ? "'" : m.turns === 2 ? '2' : ''), class: 'padbtn' + (same(hintMove(), m) ? ' hint' : ''),
      'aria-label': label(m),
      disabled: won || busy ? true : undefined,
      on: { click: () => turn(m) },
    }, isFlip(m) ? flipIcon() : m.base === 'y' ? cubeTurnIcon(m) : moveIcon(m), h('span', { class: 'padlbl' }, label(m)));

  const spellBtn = (k: OneKey) => {
    const seq = parseAlg(ONE_ALGS[k]);
    return h('button', {
      class: 'spellbtn' + (shown?.kind === 'spell' && shown.key === k ? ' hint' : ''),
      'aria-label': `${ONE_NAME[k]}: ${seq.map(moveShort).join(', ')}`,
      disabled: won || busy ? true : undefined,
      on: { click: () => cast(k) },
    },
      h('b', {}, (k === 'rh' ? '✋ ' : '🤚 ') + ONE_NAME[k]),
      h('span', { class: 'spellseq', 'aria-hidden': 'true' }, ...seq.map((m) => moveIcon(m, 24))),
    );
  };

  /** Thẻ kết quả cần đạt: ⭐ viên ➜ 🏠 nhà (như các bài khác trong app). */
  const GOAL_TEXT: Record<OneStep, string> = {
    3: 'Góc trắng về nhà: trắng nằm dưới đáy, hai màu bên khớp tâm.',
    4: 'Cạnh về nhà ở tầng giữa: hai màu khớp hai tâm bên.',
    5: 'Bốn ô vàng của các cánh quay lên, thành dấu cộng vàng.',
    6: 'Bốn cánh vàng khớp màu với tâm bên dưới.',
    7: 'Bốn góc vàng về đúng chỗ, chưa cần quay vàng lên.',
    8: 'Góc này quay cho màu vàng nằm đúng mặt vàng.',
  };
  const goalCard = (st: OneStep, tg: Color[][]) => {
    if (won || !tg.length) return null;
    const one = tg.length === 1;
    const text = `Ngôi sao là viên đang đưa đi, ngôi nhà là chỗ nó phải về. ${GOAL_TEXT[st]}`;
    return explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': text },
      h('span', { class: 'gpart' }, icon('star'), one ? pieceIcon(tg[0], 40) : h('b', {}, `×${tg.length}`)),
      h('span', { class: 'eq' }, '➜'),
      h('span', { class: 'gpart' }, one ? pieceIcon(tg[0], 40, 'home') : h('b', {}, '🏠'))), () => text);
  };

  function render() {
    clear(root);
    const st = stepNow();
    view.setState(cube);
    // tô màu: bước 3 xem tầng dưới + trên; bước 4 hai tầng; sau đó tầng vàng
    const yUp = cube[4] !== 'W';
    // ⭐ viên đang đưa đi, 🏠 chỗ nó phải về (bước 5: ô vàng của các cánh ➜ chữ thập trên mặt vàng)
    const hiNow = won ? undefined : hinter(cube);
    const tg = hiNow?.target ?? [];
    const Y = yUp ? cube[4] : cube[31];
    const star = tg.flatMap((cs) => { const f = findPiece(cube, cs); if (!f) return []; return st === 5 ? [f.faceletOf.get(Y)!] : [...f.faceletOf.values()]; });
    const yFace = yUp ? 0 : 27;
    const home = st === 5 ? [1, 3, 5, 7].map((k) => yFace + k) : tg.flatMap((cs) => [...homeFacelets(cube, cs).values()]);
    view.setMarks({ star, home, focus: FACELETS.filter((f) => (st <= 4 ? true : yUp ? f.pos[1] === 1 : f.pos[1] === -1)).map((f) => f.index) });
    view.showArrow(busy ? undefined : hintMove());
    const msg = won
      ? teacher(last === 8 ? '🎉 Xong cả khối!' : `🎉 Xong bài ${g}!`, `Con dùng ${spells} lần thần chú. Làm bài mới nhé!`, false)
      : lost
        ? teacher('Cô chưa thấy đường từ chỗ này', 'Bấm Hoàn tác rồi thử lại nhé.', false)
        : shown
          ? teacher(shown.kind === 'move' ? `👉 ${label(shown.move)}` : `👉 ${ONE_NAME[shown.key]}`, shown.say, false)
          : teacher(`Bước ${st}: ${stepName(st).name}`, `${stepName(st).short}. Bấm 💡 nếu cần cô gợi ý. (${spells} lần thần chú)`, false);
    root.append(
      topBar(g ? `🔁 Bài ${g}: Chỉ một thần chú` : '🔁 Chỉ một thần chú', () => onBack()),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d sp3d', 'aria-label': 'Rubik 3D' }, gl, goalCard(st, tg), colorToggle(view, () => render())),
        h('div', { class: 'col' },
          h('div', { class: 'onesteps', role: 'group', 'aria-label': 'Bắt đầu từ bước' },
            ...steps.map((x) => h('button', {
              class: 'onestep' + (x.id === st && !won ? ' now' : '') + (x.id < st || won ? ' done' : ''),
              'aria-label': `Bắt đầu từ bước ${x.id}: ${x.name}`,
              disabled: busy ? true : undefined,
              on: { click: () => newTask(x.id) },
            }, h('b', {}, String(x.id)), h('small', {}, x.name))),
          ),
          msg,
          h('div', { class: 'pad sppad' + (PADS[st].length === 3 ? ' pad3' : ''), role: 'group', 'aria-label': 'Các lượt' }, ...PADS[st].map(moveBtn)),
          h('div', { class: 'spells' }, spellBtn('rh'), spellBtn('lh')),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; won = false; shown = undefined; lost = false; lastStep = stepNow(); render(); say('Hoàn tác'); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: won || busy ? true : undefined, on: { click: showHint } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow', 'aria-label': 'Cô làm mẫu 1 lượt, xoay chậm', disabled: won || busy ? true : undefined, on: { click: () => demo(false) } }, icon('play'), h('span', { class: 'padlbl' }, 'Làm mẫu')),
            h('button', { class: 'tool grow' + (playing ? ' hot' : ''), 'aria-label': playing ? 'Dừng' : 'Cô làm mẫu cả bước, xoay chậm', disabled: won || (busy && !playing) ? true : undefined, on: { click: () => (playing ? (playing = false) : demo(true)) } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, playing ? '⏸' : '🎬'), h('span', { class: 'padlbl' }, playing ? 'Dừng' : 'Cả bước')),
            h('button', { class: 'tool grow' + (won ? ' hot' : ''), disabled: busy ? true : undefined, on: { click: () => newTask() } }, icon('shuffle'), h('span', { class: 'padlbl' }, 'Bài mới')),
          ),
        ),
      ),
    );
  }

  render();
  if (g) say(INTRO[first], true);
  else say('Chỉ một thần chú! Cả khối chỉ cần thần chú tay phải, và bản tay trái soi gương. Chữ thập trắng đã xong, con bắt đầu từ bước 3 nhé.', true);
  return { el: root, dispose: () => view.dispose() };
}
