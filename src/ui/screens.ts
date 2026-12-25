import {
  applyAlg,
  centerColor,
  findPiece,
  invertAlg,
  PIECES,
  orientCube,
  parseAlg,
  randomScramble,
  solvedState,
  statesEqual,
  type Color,
  type CubeState,
  type FaceName,
  type Move,
} from '../core/cube';
import { muteButton } from './components';
import { COLOR_NAME, validateState } from '../core/validate';
import {
  STAGES,
  crossEdgePaths,
  cornerPath,
  crossEdges,
  currentStage,
  friendName,
  homeFacelets,
  pieceHome,
  planStage,
  whiteCorners,
  triggerAt,
  homePos,
  chunk,
  type PlanStep,
  type StageId,
} from '../core/solver';
import { CubeView } from '../three/CubeView';
import { exportData, importData, load, log, resetData, save, setCube, stageProgress } from '../store';
import { say } from '../voice';
import { captureScreen } from './capture';
import { spellPracticeScreen } from './spellPractice';
import { oneSpellScreen } from './oneSpell';
import { STAGE7_NAME, virtualLogScreen, virtualStageScreen } from './virtualStage';
import { signsScreen } from './signs';
import { signFlowScreen } from './signFlow';
import { customLLPlayScreen, customPlayScreen, customQuickScreen, customSetupScreen, type CustomSetup } from './custom';
import { makeStageStart } from '../core/spellPractice';
import { layerPracticeScreen } from './layerPractice';
import { virtualHomeScreen } from './virtualHome';
import { TIPS, tipsListScreen } from './tips';
import { memoBagScreen, memoCard } from './memos';
import { celebrate, colorToggle, explainOnTap, holdBadge, pieceIcon, swatch, teacher, topBar } from './components';
import { clear, h } from './dom';
import { colorEditor } from './editor';
import { parentGate } from './gates';
import { icon } from './icons';
import { isoCube, masked } from './iso';
import { playerScreen } from './player';
import { depth, popTo, push, show, type Screen } from './router';

const SIDE = [1, 2, 4, 5];
const fk = (i: number) => ({ f: Math.floor(i / 9), k: i % 9, row: Math.floor((i % 9) / 3), col: i % 3 });

/** Hình mục tiêu của từng chặng (trắng trên cho chặng 1, vàng trên trắng dưới từ chặng 2 theo tài liệu). */
export function goalImage(st: StageId | 8, size = 130) {
  const S = solvedState();
  const Y = applyAlg(S, 'z2');
  const keep: Record<number, (i: number) => boolean> = {
    1: (i) => { const p = fk(i); return (p.f === 0 && p.k % 2 === 1) || (SIDE.includes(p.f) && p.row === 0 && p.col === 1); },
    // từ chặng 2 (theo tài liệu): trắng dưới đáy, vàng trên — mỗi mặt bên có hàng dưới cùng một màu (chữ T lộn ngược)
    2: (i) => { const p = fk(i); return p.k === 4 || (SIDE.includes(p.f) && p.row === 2); },
    3: (i) => { const p = fk(i); return p.k === 4 || (SIDE.includes(p.f) && p.row >= 1); },
    4: (i) => { const p = fk(i); return (p.f === 0 && p.k % 2 === 1) || (SIDE.includes(p.f) && p.row >= 1); },
    // 5: cánh vàng có màu bên trùng tâm; 6: góc về đúng nhà (màu vàng của góc chưa cần lên trên)
    5: (i) => { const p = fk(i); return (p.f === 0 && p.k % 2 === 1) || p.k === 4 || (SIDE.includes(p.f) && (p.row >= 1 || p.col === 1)); },
    6: (i) => { const p = fk(i); return (p.f === 0 && (p.k % 2 === 1 || p.k === 4)) || SIDE.includes(p.f); },
    7: () => true,
    8: () => true,
  };
  const base = st <= 1 ? S : Y;
  return isoCube(masked(base, keep[st]), { size, label: 'Mục tiêu' });
}

// ---------------------------------------------------------------------------
// Trang chủ
// ---------------------------------------------------------------------------

export function homeScreen(): Screen {
  const d = load();
  const voiceBtn = muteButton();
  const el = h(
    'div',
    { class: 'screen' },
    h('header', { class: 'top' }, h('h1', {}, 'Rubik của Bắp'), voiceBtn, h('button', { class: 'round', 'aria-label': 'Góc bố mẹ', on: { click: () => show(parentGate(() => show(parentScreen()), () => show(homeScreen()))) } }, icon('lock'))),
    h(
      'div',
      { class: 'home-hero' },
      h('button', { class: 'hero-btn learn', 'aria-label': 'Học', on: { click: startLearning } }, isoCube(load().cube.state, { size: 220 }), h('span', { class: 'row' }, icon('book'), 'Học')),
      h('button', { class: 'hero-btn play', 'aria-label': 'Bài tập', on: { click: () => show(practiceScreen()) } }, svgStarHouse(), h('span', { class: 'row' }, icon('star'), 'Bài tập')),
    ),
  );
  setTimeout(() => say('Chào Bắp! Hôm nay mình học hay chơi bài tập?'), 200);
  return { el };
}

/** Rubik vừa được app biết trong khoảng này thì chỉ cần hỏi lại "Giống không?". */
const FRESH_MS = 2 * 60 * 60 * 1000;

/**
 * Bấm Học: phải biết Rubik thật đang thế nào rồi mới dạy.
 *  - App vừa biết khối (chụp, xáo cùng cô hoặc đang học dở trong 2 giờ): hiện hình, hỏi "Giống không?".
 *  - Chưa biết: hỏi bằng hình Rubik đang xáo (→ chụp) hay đã xếp xong (→ xáo cùng cô).
 */
function startLearning() {
  const d = load();
  const fresh = Date.now() - d.cube.updatedAt < FRESH_MS;
  if (fresh && currentStage(d.cube.state) !== 8) show(confirmCubeScreen());
  else show(startChooser());
}

/** Đã biết Rubik thật: vào thẳng chặng đang học. */
function goLearn() {
  const cur = currentStage(load().cube.state);
  if (cur !== 8) learnStage(cur, () => show(mapScreen()), true);
  else show(startChooser());
}

function captureThenLearn(back: () => void) {
  show(captureScreen(load().cube.state, back, (s) => { setCube(s); log({ type: 'reenter', state: s.join('') }); show(confirmCubeScreen()); }));
}

function confirmCubeScreen(): Screen {
  const back = () => show(homeScreen());
  const st = load().cube.state;
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Rubik của con', back),
    teacher('Rubik của con có giống thế này không?', `Cầm tâm ${COLOR_NAME[st[4]]} ở trên, tâm ${COLOR_NAME[st[22]]} trước mặt con rồi so nhé.`),
    h('div', { class: 'card', style: 'display:flex;justify-content:center;gap:16px;flex-wrap:wrap' },
      isoCube(st, { size: 200, label: 'Nhìn từ phía trước' }),
      h('div', { class: 'col', style: 'align-items:center;gap:6px;justify-content:center' }, swatch(st[4], true), h('span', { class: 'muted' }, 'ở trên'), swatch(st[22]), h('span', { class: 'muted' }, 'nhìn vào con')),
      isoCube(applyAlg(st, 'y2'), { size: 160, label: 'Nhìn từ phía sau' })),
    h('div', { class: 'row wrap' },
      h('button', { class: 'big green grow', on: { click: goLearn } }, icon('check'), 'Giống'),
      h('button', { class: 'big blue grow', on: { click: () => captureThenLearn(() => show(confirmCubeScreen())) } }, icon('camera'), 'Khác, chụp lại'),
    ),
  );
  setTimeout(() => say('Rubik của con có giống thế này không? Giống thì bấm nút xanh lá, khác thì mình chụp lại nhé.'), 200);
  return { el };
}

function startChooser(): Screen {
  const back = () => show(homeScreen());
  const demo = applyAlg(solvedState(), randomScramble(12));
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Rubik của con thế nào?', back),
    teacher('Rubik của con đang xáo trộn hay đã xếp xong?'),
    h(
      'div',
      { class: 'home-hero' },
      h('button', { class: 'hero-btn play', 'aria-label': 'Đang xáo trộn: chụp Rubik', on: { click: () => captureThenLearn(() => show(startChooser())) } }, isoCube(demo, { size: 200 }), h('span', { class: 'row' }, icon('camera'), 'Đang xáo')),
      h('button', { class: 'hero-btn learn', 'aria-label': 'Đã xếp xong: xáo trộn cùng cô', on: { click: () => show(scrambleScreen(back)) } }, isoCube(solvedState(), { size: 200 }), h('span', { class: 'row' }, icon('shuffle'), 'Xếp xong')),
    ),
  );
  return { el };
}

function svgStarHouse() {
  const s = icon('home', 'iso');
  s.setAttribute('style', 'width:min(30vmin,190px);height:auto;color:#fff');
  return s;
}

// ---------------------------------------------------------------------------
// Chuẩn bị: cầm Rubik + trạng thái
// ---------------------------------------------------------------------------

const OPP: Record<Color, Color> = { W: 'Y', Y: 'W', G: 'B', B: 'G', R: 'O', O: 'R' };
const RIGHT_OF: Record<Color, Color> = { G: 'R', R: 'B', B: 'O', O: 'G', W: 'R', Y: 'R' };

/** Chọn tâm phía trước (và bên phải nếu Rubik khác bảng màu chuẩn). Trắng luôn ở trên. */
export function holdScreen(onBack: () => void, onDone: () => void): Screen {
  const d = load();
  let front = d.cube.front;
  let right = d.cube.right;
  const root = h('div', { class: 'screen' });
  const render = () => {
    clear(root);
    const scheme: Record<FaceName, Color> = { U: 'W', D: 'Y', F: front, B: OPP[front], R: right, L: OPP[right] };
    root.append(
      topBar('Cầm Rubik', onBack),
      teacher('Mặt trắng ở trên. Con chọn màu ở giữa mặt phía trước nhé!', 'Chạm vào màu giống ô giữa của mặt đang nhìn con'),
      h(
        'div',
        { class: 'card row wrap', style: 'justify-content:center' },
        ...(['G', 'R', 'B', 'O'] as Color[]).map((c) =>
          h('button', { class: 'choice' + (front === c ? ' on' : ''), 'aria-label': 'Phía trước màu ' + COLOR_NAME[c], 'aria-pressed': String(front === c), on: { click: () => { front = c; right = RIGHT_OF[c]; render(); } } }, swatch(c)),
        ),
      ),
      h('div', { class: 'card row wrap', style: 'justify-content:center' }, isoCube(solvedState(scheme).map((x, i) => (i % 9 === 4 ? x : 'X')) as never, { size: 200, label: 'Hướng cầm' }), h('div', { class: 'col' }, h('span', { class: 'muted' }, 'Bên phải là màu:'), h('div', { class: 'row' }, ...([RIGHT_OF[front], OPP[RIGHT_OF[front]]] as Color[]).map((c) => h('button', { class: 'choice' + (right === c ? ' on' : ''), 'aria-label': 'Bên phải màu ' + COLOR_NAME[c], on: { click: () => { right = c; render(); } } }, swatch(c)))))),
      h(
        'button',
        {
          class: 'big green',
          on: {
            click: () => {
              const dd = load();
              // xoay trạng thái đang lưu cho khớp hướng cầm mới (nếu bảng màu giữ nguyên)
              const cur = dd.cube.state;
              let next: CubeState;
              try {
                next = orientCube(cur, 'W', front).state;
                if (centerColor(next, 'R') !== right) next = solvedState(scheme);
              } catch {
                next = solvedState(scheme);
              }
              dd.cube.front = front;
              dd.cube.right = right;
              dd.cube.state = [...next];
              save(dd);
              onDone();
            },
          },
        },
        icon('check'),
        'Đúng rồi',
      ),
    );
  };
  render();
  return { el: root };
}

/** Rubik của con đang thế nào? Đã xếp xong → xáo cùng cô; đang xáo → chụp/nhập. */
export function prepareScreen(onBack: () => void, onReady: () => void): Screen {
  const d = load();
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Rubik của con', onBack, holdBadge('W', d.cube.front, d.cube.right)),
    teacher('Rubik của con có giống hình này không?'),
    h('div', { class: 'card', style: 'display:flex;justify-content:center' }, isoCube(d.cube.state, { size: 220 })),
    h('div', { class: 'row wrap' },
      h('button', { class: 'big green grow', on: { click: onReady } }, icon('check'), 'Giống'),
      h('button', { class: 'big blue grow', on: { click: () => show(captureScreen(d.cube.state, () => show(prepareScreen(onBack, onReady)), (s) => { setCube(s); log({ type: 'reenter', state: s.join('') }); onReady(); })) } }, icon('camera'), 'Chụp lại'),
    ),
    h('div', { class: 'row wrap' },
      h('button', { class: 'pill outline grow', on: { click: () => show(holdScreen(() => show(prepareScreen(onBack, onReady)), () => show(prepareScreen(onBack, onReady)))) } }, icon('flip'), 'Đổi cách cầm'),
      h('button', { class: 'pill outline grow', on: { click: () => { setCube(solvedState({ U: 'W', D: 'Y', F: d.cube.front, B: OPP[d.cube.front], R: d.cube.right, L: OPP[d.cube.right] })); show(prepareScreen(onBack, onReady)); } } }, icon('check'), 'Rubik đã xếp xong'),
    ),
  );
  return { el };
}

// ---------------------------------------------------------------------------
// Bản đồ 7 chặng (Học)
// ---------------------------------------------------------------------------

export function mapScreen(): Screen {
  const s = load().cube.state;
  const cur = currentStage(s);
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Học giải Rubik', () => show(homeScreen()), h('button', { class: 'pill', on: { click: () => show(prepareScreen(() => show(mapScreen()), () => show(mapScreen()))) } }, icon('camera'), h('span', {}, 'Rubik của con'))),
    teacher(cur === 8 ? 'Rubik đã xếp xong rồi! Xáo trộn để học lại nhé.' : `Mình học chặng ${cur} nhé!`, cur === 8 ? undefined : STAGES[cur - 1].name),
    h(
      'div',
      { class: 'grid-tiles' },
      ...STAGES.map((st) => {
        const pr = stageProgress(st.id);
        const done = cur === 8 || st.id < cur;
        return h(
          'button',
          { class: 'tile' + (st.id === cur ? ' now' : done ? ' done' : ''), 'aria-label': `Chặng ${st.id}: ${st.name}`, on: { click: () => openStage(st.id) } },
          h('span', { class: 'num' }, String(st.id)),
          goalImage(st.id),
          h('span', {}, st.short),
          h('span', { class: 'stars' }, ...[0, 1, 2].map((i) => icon(i < pr.stars ? 'star' : 'starOutline', ''))),
        );
      }),
      h('button', { class: 'tile', 'aria-label': 'Xáo trộn cùng cô', on: { click: () => show(scrambleScreen(() => show(mapScreen()))) } }, icon('shuffle', 'iso'), h('span', {}, 'Xáo trộn cùng cô')),
    ),
  );
  return { el };
}

function openStage(st: StageId) {
  const s = load().cube.state;
  const cur = currentStage(s);
  if (st === cur) return learnStage(cur, () => show(mapScreen()));
  show(stageChoiceScreen(st, cur));
}

/**
 * Bấm chặng khác chặng Rubik của con đang ở: vẫn cho học ngay chặng đó trên Rubik ảo
 * (bố mẹ thử trước, hoặc bé học lại), không đụng tới Rubik của con đã lưu.
 */
function stageChoiceScreen(st: StageId, cur: StageId | 8): Screen {
  const back = () => show(mapScreen());
  const curText = cur === 8 ? 'Rubik của con đã xếp xong.' : `Rubik của con đang ở chặng ${cur}.`;
  say(cur !== 8 && st > cur ? `${curText} Cô dẫn con giải tiếp từ chặng ${cur} tới chặng ${st} nhé. Hoặc học ngay chặng ${st} trên Rubik ảo.` : `${curText} Con muốn học chặng ${st} trên Rubik ảo không?`);
  const el = h('div', { class: 'screen' },
    topBar(`Chặng ${st}: ${STAGES[st - 1].name}`, back),
    h('div', { class: 'col scroll', style: 'align-items:center' },
      explainOnTap(h('div', { class: 'card', style: 'display:flex;justify-content:center' }, goalImage(st, 120)), () => `Mục tiêu chặng ${st}: ${STAGES[st - 1].name}`),
      h('div', { class: 'modes' },
        cur === 8
          ? h('button', { class: 'modebtn', on: { click: () => show(scrambleScreen(back)) } },
              h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, '🔀'), h('b', {}, 'Xáo Rubik thật'), h('small', {}, 'Học lại từ đầu trên Rubik của con'))
          : st > cur
            ? h('button', { class: 'modebtn', on: { click: () => learnStage(cur, back, true, undefined, st) } },
                h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, '🧊'), h('b', {}, `Rubik thật: chặng ${cur} → ${st}`), h('small', {}, `Rubik của con đang ở chặng ${cur}. Cô dẫn lần lượt từng chặng tới hết chặng ${st}`))
            : h('button', { class: 'modebtn', on: { click: () => learnStage(cur, back) } },
                h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, '🧊'), h('b', {}, `Chặng ${cur} trên Rubik thật`), h('small', {}, 'Rubik của con đang ở chặng này')),
        h('button', { class: 'modebtn', on: { click: () => demoStage(st) } },
          h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, '🎮'), h('b', {}, `Chặng ${st} trên Rubik ảo`), h('small', {}, 'Cô làm sẵn các chặng trước, học ngay chặng này'))
      ),
      h('button', { class: 'pill outline', on: { click: () => show(prepareScreen(() => show(stageChoiceScreen(st, currentStage(load().cube.state))), () => openStage(st))) } }, icon('camera'), 'Chụp lại Rubik của con'),
    ),
  );
  return { el };
}

/** Học một chặng trên Rubik ảo: khối mới đúng đầu chặng; xong thì không ghi sao, không đổi Rubik của con. */
function demoStage(st: StageId) {
  const back = () => show(mapScreen());
  const start = makeStageStart(st);
  show(playerScreen({
    title: `🎮 Chặng ${st} · ${STAGES[st - 1].name}`,
    stage: st,
    demo: start,
    plan: (c: CubeState) => planStage(st, c, load().settings.level ?? 'basic').steps,
    onBack: back,
    onLost: (_e, _r, canUndo, doUndo) => { if (canUndo) doUndo(); else demoStage(st); },
    onFinish: () => celebrate(`Xong chặng ${st} trên Rubik ảo!`, 3, () => show(stageChoiceScreen(st, currentStage(load().cube.state)))),
  }));
}

/** chain: xong chặng thì học tiếp chặng sau; until: dừng sau chặng này (mặc định tới khi xếp xong). */
export function learnStage(st: StageId, back: () => void, chain = false, onDone?: () => void, until?: StageId) {
  const plan = (s: CubeState) => planStage(st, s, load().settings.level ?? 'basic').steps;
  show(
    playerScreen({
      title: `Chặng ${st} · ${STAGES[st - 1].name}`,
      stage: st,
      plan,
      onBack: back,
      onLost: lostFlow(() => learnStage(st, back, chain, onDone, until)),
      onFinish: (r) => {
        const p = stageProgress(st);
        p.learned = true;
        p.practiced++;
        if (r.lost || r.undos) p.helped++;
        else p.independent++;
        p.mistakes += r.lost;
        p.selfFix += r.undos;
        p.timeMs += r.ms;
        const stars = r.lost ? 1 : r.undos ? 2 : 3;
        p.stars = Math.max(p.stars, stars);
        save();
        log({ type: 'stage-done', stage: st, note: `${stars} sao` });
        const next = currentStage(load().cube.state);
        celebrate(next === 8 ? 'Hoan hô! Con đã giải xong cả Rubik!' : `Con xong chặng ${st} rồi! Giỏi quá!`, stars, () => {
          if (chain && next !== 8 && (!until || next <= until)) learnStage(next as StageId, back, true, onDone, until);
          else (onDone ?? back)();
        });
      },
    }),
  );
}

// ---------------------------------------------------------------------------
// Con bị lạc
// ---------------------------------------------------------------------------

function lostFlow(_reopen?: () => void) {
  return (expected: CubeState, resume: (actual: CubeState) => void, canUndo: boolean, doUndo: () => void, retry: () => void) => {
    const base = depth(); // màn đang học nằm ở đây
    const afterRecapture = (actual: CubeState) => {
      popTo(base);
      if (statesEqual(expected, actual)) {
        say('Rubik của con vẫn đúng rồi! Mình làm tiếp nhé.');
        return;
      }
      log({ type: 'reenter', state: actual.join(''), note: 'khác trạng thái dự kiến' });
      resume(actual);
      say('Ồ, bạn ấy đang ở đây rồi. Mình cùng tìm đường về nhé! Con nhìn ngôi sao nhé.');
    };
    const el = h(
      'div',
      { class: 'screen' },
      topBar('Con bị lạc à?', () => popTo(base)),
      teacher('Không sao đâu! Mình cùng tìm đường về nhé.', 'Con chọn một cách'),
      h(
        'div',
        { class: 'grid-tiles' },
        canUndo ? h('button', { class: 'tile', on: { click: () => { popTo(base); doUndo(); } } }, icon('undo', 'iso'), h('span', {}, 'Xoay ngược lại bước vừa rồi')) : null,
        h('button', { class: 'tile', on: { click: () => push(captureScreen(expected, () => popTo(base + 1), afterRecapture)) } }, icon('camera', 'iso'), h('span', {}, 'Chụp lại Rubik')),
        h('button', { class: 'tile', on: { click: () => { popTo(base); retry(); } } }, icon('replay', 'iso'), h('span', {}, 'Thử lại bước này')),
      ),
    );
    push({ el });
  };
}

// ---------------------------------------------------------------------------
// Xáo trộn cùng cô
// ---------------------------------------------------------------------------

export function scrambleScreen(back: () => void): Screen {
  const pick = (n: number) => {
    const moves = randomScramble(n);
    log({ type: 'scramble', moves: moves.map((m) => m.base + (m.turns === -1 ? "'" : m.turns === 2 ? '2' : '')).join(' ') });
    const steps: PlanStep[] = [{ stage: 1, kind: 'alg', moves, groups: chunk(moves), say: 'Xáo trộn theo cô nhé!' }];
    // Bé nói Rubik đã xếp xong: bắt đầu xáo từ khối đã giải (không dùng khối cũ còn lưu)
    setCube(solvedState());
    let first = true;
    show(
      playerScreen({
        title: 'Xáo trộn cùng cô',
        allowModes: false,
        noWhy: true,
        plan: () => {
          if (first) {
            first = false;
            return steps;
          }
          return [];
        },
        onBack: back,
        onLost: lostFlow(() => back()),
        onFinish: () => {
          celebrate('Xáo xong rồi! Giờ mình giải nhé!', 3, () => goLearn());
        },
      }),
    );
  };
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Xáo trộn cùng cô', back),
    teacher('Con muốn xáo ít hay nhiều?'),
    h(
      'div',
      { class: 'grid-tiles' },
      h('button', { class: 'tile', on: { click: () => pick(3) } }, dotsRow(3), h('span', {}, 'Ít (3 lượt)')),
      h('button', { class: 'tile', on: { click: () => pick(6) } }, dotsRow(6), h('span', {}, 'Vừa (6 lượt)')),
      h('button', { class: 'tile', on: { click: () => pick(20) } }, dotsRow(20), h('span', {}, 'Nhiều (20 lượt)')),
    ),
  );
  return { el };
}
const dotsRow = (n: number) => h('div', { class: 'dots', style: 'justify-content:center;max-width:140px' }, ...Array.from({ length: n }, () => h('span', { class: 'dot done' })));

// ---------------------------------------------------------------------------
// Bài tập
// ---------------------------------------------------------------------------

/** Các bài theo mục tiêu (bài 6 gộp chặng 6–7: góc vàng về đúng nhà rồi quay màu vàng lên). */
const GOAL_NAME: Record<number, string> = { 1: 'Tạo chữ thập trắng', 2: 'Hoàn thành mặt trắng', 3: 'Hoàn thành tầng giữa', 4: 'Tạo chữ thập vàng', 5: 'Ghép màu các cánh vàng', 6: 'Góc vàng về nhà và quay lên' };
/** chặng hiện tại → số bài (chặng 7 thuộc bài 6) */
const goalOf = (st: number) => (st >= 6 ? 6 : st);
const goalImg = (g: number, size = 130) => goalImage((g === 6 ? 7 : g) as StageId, size);

export function practiceScreen(): Screen {
  const s = load().cube.state;
  const cur = currentStage(s);
  const tipsDone = (load().tipsDone ?? []).length;
  // ô 1–7 là Rubik ảo: ✓ khi đã có lần chơi xong tầng đó (nhật ký)
  const vdone = new Set((load().virtLog ?? []).filter((e) => e.result === 'done').map((e) => e.stage as number));
  const goals: { id: StageId | 'all' | 'lost' | 'layer' | 'tips' | 'bag' | 'custom' | 'one' | 'vlog' | 'signs'; name: string; img: () => Element }[] = [
    { id: 'custom', name: 'Bài tập tuỳ biến: giải dần 6 mặt', img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '🎯') },
    { id: 'tips', name: `Bài nền tảng (${tipsDone}/${TIPS.length})`, img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '💡') },
    { id: 'bag', name: `Túi mẹo (${(load().memos ?? []).length})`, img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '🎒') },
    { id: 'layer', name: 'Đưa ngôi sao lên tầng (cạnh, góc)', img: () => icon('star', 'iso') },
    ...[1, 2, 3, 4, 5, 6, 7].map((g) => ({ id: g as StageId, name: STAGE7_NAME[g], img: () => goalImage(g as StageId, 130) })),
    { id: 'signs', name: 'Dấu hiệu và chỗ hay lạc (nhìn hình)', img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '🔎') },
    { id: 'vlog', name: `Nhật ký Rubik ảo (${(load().virtLog ?? []).length})`, img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '📒') },
    { id: 'all', name: 'Giải cả Rubik', img: () => h('div', { class: 'row', style: 'gap:4px;align-items:center' }, isoCube(applyAlg(solvedState(), "R U F' L2 D B R' U2"), { size: 70, label: 'Đang xáo' }), h('span', { style: 'font-size:24px;font-weight:900;color:#D35400' }, '➜'), isoCube(solvedState(), { size: 70, label: 'Xếp xong' })) },
    { id: 'lost', name: 'Con bị lạc – tìm đường về nhà', img: () => icon('route', 'iso') },
    { id: 'one', name: 'Chỉ một thần chú (sau chữ thập trắng)', img: () => h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '🔁') },
  ];
  const el = h(
    'div',
    { class: 'screen' },
    topBar('Bài tập', () => show(homeScreen()), h('button', { class: 'pill', on: { click: () => show(prepareScreen(() => show(practiceScreen()), () => show(practiceScreen()))) } }, icon('camera'), h('span', {}, 'Rubik của con'))),
    teacher('Hôm nay con muốn làm gì?'),
    h(
      'div',
      { class: 'grid-tiles' },
      ...goals.map((g) =>
        h(
          'button',
          {
            class: 'tile' + (typeof g.id === 'number' && vdone.has(g.id) ? ' done' : ''),
            'aria-label': g.name + (typeof g.id === 'number' ? (vdone.has(g.id) ? ' (đã xong trên Rubik ảo)' : ' (Rubik ảo)') : ''),
            on: { click: () => openGoal(g.id) },
          },
          typeof g.id !== 'number' ? h('span', { class: 'num', style: 'background:#2FA34A' }, '★') : h('span', { class: 'num' }, String(g.id)),
          typeof g.id === 'number' && vdone.has(g.id) ? h('span', { class: 'tbadge ok' }, icon('check')) : null,
          g.img(),
          h('span', {}, g.name),
        ),
      ),
    ),
  );
  return { el };
}

function openGoal(id: StageId | 'all' | 'lost' | 'layer' | 'tips' | 'bag' | 'custom' | 'one' | 'vlog' | 'signs', realOnly = false) {
  if (id === 'custom') return openCustom();
  if (id === 'one') return show(oneSpellScreen(() => show(practiceScreen())));
  if (id === 'bag') return show(memoBagScreen(() => show(practiceScreen())));
  if (id === 'tips') return show(tipsListScreen(() => show(practiceScreen())));
  if (id === 'layer') return show(layerPracticeScreen(() => show(practiceScreen())));
  const s = load().cube.state;
  const cur = currentStage(s);
  const back = () => show(practiceScreen());
  if (id === 'lost') {
    show(captureScreen(s, back, (actual) => {
      setCube(actual);
      log({ type: 'reenter', state: actual.join('') });
      const c = currentStage(actual);
      if (c === 8) celebrate('Rubik đã về nhà hết rồi!', 3, back);
      else if (c <= 2) show(homeFindScreen(c === 1 ? 'edge' : 'corner', back));
      else learnStage(c as StageId, back, true);
    }));
    return;
  }
  if (id === 'all') {
    if (cur === 8) return show(scrambleScreen(back));
    return learnStage(cur as StageId, back, true);
  }
  if (id === 'vlog') return show(virtualLogScreen(back));
  if (id === 'signs') return show(signsScreen(back, topBar, teacher, (st) => show(signFlowScreen(st, () => openGoal('signs')))));
  if (typeof id === 'number' && !realOnly) return openVirtual(id);
  if (cur === 8) {
    say('Rubik đã xếp xong rồi. Mình xáo trộn trước nhé!');
    return show(scrambleScreen(back));
  }
  const curGoal = goalOf(cur);
  if (id !== curGoal) return show(goalGateScreen(id, curGoal));
  runGoal(curGoal, cur as StageId);
}

/** Rubik ảo 7 tầng (anh Cường 24/12): khối ảo đã xong các tầng trước, bé tự xoay tầng của bài. */
function openVirtual(st: StageId) {
  const back = () => show(practiceScreen());
  show(virtualStageScreen(st, back, () => openVirtual(st), st < 7 ? () => openVirtual((st + 1) as StageId) : undefined, () => goalImage(st, 96)));
}

/** Bài tập tuỳ biến: bố mẹ đặt bài, xong thì quay lại màn đặt với lựa chọn cũ. */
function openCustom(init?: CustomSetup) {
  const back = () => show(practiceScreen());
  const pic = (t: number) => goalImage(t as StageId, 52);
  const again = (st: CustomSetup) => openCustom({ up: st.up, front: st.front, kind: st.kind, task: st.task });
  // bài 4–6 xong là xong cả bước: nút "Bài tiếp" mở bài kế. Bài 1–3 mỗi lần chỉ 1 viên, nên quay lại đưa viên khác.
  const next = (st: CustomSetup) => ((st.task ?? 1) >= 4 && (st.task ?? 1) < 7 ? () => openCustom({ up: st.up, front: st.front, kind: 'edge', task: (st.task ?? 1) + 1 }) : undefined);
  const open = (st: CustomSetup) => show((st.task ?? 1) >= 4
    ? customLLPlayScreen(st, () => again(st), () => goalImage(st.task as StageId, 96), next(st))
    : customPlayScreen(st, () => (st.kind ? again(st) : openCustomFull({ up: st.up, front: st.front })), next(st)));
  show(customQuickScreen(back, open, () => openCustomFull(), init, pic));
}
/** Cách đặt đầy đủ cho bố mẹ: mặt trên bất kỳ, viên bất kỳ. */
function openCustomFull(init?: CustomSetup) {
  const open = (st: CustomSetup) => show(customPlayScreen({ ...st, kind: undefined }, () => openCustomFull({ up: st.up, front: st.front })));
  show(customSetupScreen(() => openCustom(), open, init));
}

/** Bài 1 và 3–6: chọn chơi trên Rubik ảo (luôn mở) hay làm cùng cô trên Rubik thật. */
function goalModeScreen(g: number): Screen {
  const back = () => show(practiceScreen());
  say(g === 1 ? 'Bài 1: tạo chữ thập trắng. Con làm bông hoa cúc trên Rubik ảo, hay chọn nhà, tìm bạn?' : `Bài ${g}: ${GOAL_NAME[g].toLowerCase()}. Con chọn cách chơi nhé.`);
  const el = h('div', { class: 'screen' },
    topBar(`Bài ${g}: ${GOAL_NAME[g]}`, back),
    h('div', { class: 'col scroll', style: 'align-items:center' },
      explainOnTap(h('div', { class: 'card', style: 'display:flex;justify-content:center' }, goalImg(g, 120)), () => `Mục tiêu: ${GOAL_NAME[g].toLowerCase()}`),
      h('div', { class: 'modes' },
        g === 2 ? null : h('button', { class: 'modebtn', on: { click: () => show(spellPracticeScreen(g, () => show(goalModeScreen(g)), goalImg)) } },
          h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, g === 1 ? '🌼' : '🎮'), h('b', {}, g === 1 ? 'Bông hoa cúc' : 'Rubik ảo'), h('small', {}, g === 1 ? 'Rubik ảo, cách Cơ bản: vàng ở trên' : 'Con tự gạt, quay khối, bấm thần chú')),
        h('button', { class: 'modebtn', on: { click: () => openGoal(g as StageId, true) } },
          h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, g === 1 ? '🏠' : '🧊'), h('b', {}, g === 1 ? 'Chọn nhà, tìm bạn' : 'Rubik thật'), h('small', {}, g === 1 ? 'Nâng cao: trắng ở trên, Rubik thật hoặc ảo' : 'Làm cùng cô trên Rubik của con')),
        g >= 2
          ? h('button', { class: 'modebtn', on: { click: () => show(oneSpellScreen(() => show(goalModeScreen(g)), { goal: g })) } },
              h('span', { class: 'modeemoji', 'aria-hidden': 'true' }, '🔁'), h('b', {}, 'Chỉ một thần chú'), h('small', {}, 'Rubik ảo, chỉ dùng tay phải và tay trái'))
          : null,
      ),
    ),
  );
  return { el };
}

/** Mở đúng bài của mục tiêu; xong thì sang màn "Bài tiếp theo". */
function runGoal(g: number, cur: StageId) {
  const back = () => show(practiceScreen());
  const done = () => show(nextGoalScreen(g));
  if (g === 1) return show(homeFindScreen('edge', back, done));
  if (g === 2) return show(homeFindScreen('corner', back, done));
  // bài 6 = chặng 6 rồi 7; các bài khác đúng một chặng
  learnStage(cur, back, g === 6, done);
}

/** Bấm bài chưa tới (khóa) hoặc đã xong: nói rõ bằng hình, không dẫn nhầm sang bài khác. */
function goalGateScreen(want: number, curGoal: number): Screen {
  const back = () => show(practiceScreen());
  const locked = want > curGoal;
  const path = locked ? Array.from({ length: want - curGoal + 1 }, (_, k) => curGoal + k) : [];
  if (locked) say(`Muốn ${GOAL_NAME[want].toLowerCase()}, con cần ${GOAL_NAME[curGoal].toLowerCase()} trước nhé!`);
  else say(`Bài này Rubik của con đã xong rồi! Bài tiếp theo là ${GOAL_NAME[curGoal].toLowerCase()}.`);
  const el = h('div', { class: 'screen' },
    topBar(locked ? 'Bài này cần làm bài trước' : 'Bài này xong rồi', back),
    h('div', { class: 'col scroll', style: 'align-items:center' },
      locked
        ? teacher(`Muốn làm bài ${want}, con làm bài ${curGoal} trước nhé!`, 'Rubik của con đang ở bài có ngón tay 👉. Làm lần lượt từng bài.')
        : teacher(`Bài ${want} con làm xong rồi ✓`, `Rubik của con đã qua bài này. Bài tiếp theo là bài ${curGoal}.`),
      locked
        ? h('div', { class: 'card gpath', role: 'img', 'aria-label': `Đường đi: ${path.map((g) => 'bài ' + g).join(', ')}` },
            ...path.flatMap((g, k) => [
              k ? h('span', { class: 'garrow', 'aria-hidden': 'true' }, '➜') : null,
              h('div', { class: 'gstep' + (g === curGoal ? ' now' : g === want ? ' want' : '') }, h('span', { class: 'num' }, String(g)), goalImg(g, 90), g === curGoal ? h('b', {}, '👉 Làm ngay') : g === want ? h('b', {}, '🔒') : null),
            ]))
        : h('div', { class: 'card gpath' }, h('div', { class: 'gstep done' }, h('span', { class: 'num' }, String(want)), goalImg(want, 90), h('b', {}, '✓')), h('span', { class: 'garrow' }, '➜'), h('div', { class: 'gstep now' }, h('span', { class: 'num' }, String(curGoal)), goalImg(curGoal, 90), h('b', {}, '👉'))),
      h('button', { class: 'big', on: { click: () => openGoal(curGoal as StageId) } }, icon('play'), `Làm bài ${curGoal}: ${GOAL_NAME[curGoal]}`),
      locked ? null : h('button', { class: 'pill outline', on: { click: () => show(scrambleScreen(back)) } }, icon('shuffle'), 'Xáo Rubik để luyện lại từ đầu'),
      h('button', { class: 'pill outline', on: { click: back } }, icon('back'), 'Về Bài tập'),
    ),
  );
  return { el };
}

/** Sau khi xong một bài: luôn có bước tiếp rõ ràng. */
function nextGoalScreen(doneGoal: number): Screen {
  const back = () => show(practiceScreen());
  const cur = currentStage(load().cube.state);
  const finished = cur === 8;
  const next = finished ? 0 : goalOf(cur);
  const el = h('div', { class: 'screen' },
    topBar('Làm tiếp nhé!', back),
    h('div', { class: 'col scroll', style: 'align-items:center' },
      teacher(finished ? 'Rubik xếp xong rồi! 🎉' : `Xong bài ${doneGoal}! Bài tiếp theo là bài ${next}.`, finished ? 'Xáo Rubik để chơi lại nhé.' : GOAL_NAME[next]),
      finished
        ? h('div', { class: 'card gpath' }, isoCube(solvedState(), { size: 120, label: 'Xếp xong' }))
        : h('div', { class: 'card gpath' },
            h('div', { class: 'gstep done' }, h('span', { class: 'num' }, String(doneGoal)), goalImg(doneGoal, 90), h('b', {}, '✓')),
            h('span', { class: 'garrow', 'aria-hidden': 'true' }, '➜'),
            h('div', { class: 'gstep now' }, h('span', { class: 'num' }, String(next)), goalImg(next, 90), h('b', {}, '👉'))),
      finished
        ? h('button', { class: 'big', on: { click: () => show(scrambleScreen(back)) } }, icon('shuffle'), 'Xáo Rubik')
        : h('button', { class: 'big', on: { click: () => openGoal(next as StageId) } }, icon('play'), `Làm bài ${next}`),
      h('button', { class: 'pill outline', on: { click: back } }, icon('back'), 'Về Bài tập'),
    ),
  );
  say(finished ? 'Rubik xếp xong rồi!' : `Giỏi quá! Bài tiếp theo: ${GOAL_NAME[next].toLowerCase()}.`);
  return { el };
}

// ---------------------------------------------------------------------------
// Chọn nhà – tìm bạn (PRD 8, 9 + yêu cầu của bố: chọn NHÀ trước, rồi tìm NGÔI SAO)
// ---------------------------------------------------------------------------

/**
 * virt: đang làm trên Rubik ảo (khối ảo đã khác Rubik thật) — bé đưa lần lượt từng bạn về nhà trên chính khối đó
 * cho tới khi đủ chữ thập / đủ 4 góc.
 */
export function homeFindScreen(kind: 'edge' | 'corner', back: () => void, onDone?: () => void, virt?: CubeState): Screen {
  let s: CubeState = virt ?? load().cube.state;
  const root = h('div', { class: 'screen' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, s);
  view.setFit(2.7);
  // chỉ tô màu tâm + các viên liên quan, còn lại xám (trừ khi bố mẹ bật "Đủ màu")
  view.greyOut = load().settings.fullColor !== true;
  const CENTERS = [4, 13, 22, 31, 40, 49];
  const mark = (m: { home?: number[]; star?: number[]; numbers?: { facelet: number; n: number }[]; extra?: number[] }) =>
    view.setMarks({ home: m.home, star: m.star, numbers: m.numbers, focus: [...CENTERS, ...(m.extra ?? [])] });
  const stage3d = h('section', { class: 'stage3d' }, gl);
  stage3d.append(colorToggle(view, () => render()));
  const side = h('div', { class: 'col scroll' });
  let home: Color[] | undefined;
  let picked: Color[] | undefined;
  let routeIdx = 0;
  let showRoutes = false;
  let hunt = false;
  let huntFeedback: HTMLElement | undefined;
  let tapped: { facelets: number[] } | undefined;

  /** Bé chạm một ô trên Rubik đủ màu: viên đó có hợp nhà không, vì sao (hình + chữ + giọng). */
  function onHuntPick(f: number, want: Color[]) {
    const pc = PIECES.find((p) => p.facelets.includes(f));
    const need = want.map((c) => COLOR_NAME[c]).join(' và ');
    let ok = false;
    let msg: string;
    let cols: Color[] = [];
    if (!pc) {
      msg = `Đây là ô tâm ${COLOR_NAME[s[f]]}. Tâm không bao giờ đi đâu, tâm chỉ cho biết nhà. Bạn cần tìm là viên ${want.length === 2 ? 'cạnh có 2' : 'góc có 3'} màu.`;
      tapped = { facelets: [f] };
    } else {
      cols = pc.facelets.map((i) => s[i]);
      tapped = { facelets: [...pc.facelets] };
      const nm = cols.map((c) => COLOR_NAME[c]).join(', ');
      if (cols.length !== want.length) msg = `Đây là viên ${cols.length === 3 ? 'góc có 3 màu' : 'cạnh có 2 màu'}: ${nm}. Nhà này là nhà ${want.length === 2 ? 'cạnh, cần viên 2 màu' : 'góc, cần viên 3 màu'}.`;
      else if (!cols.includes('W')) msg = `Viên này có màu ${nm}, không có màu trắng. Nhà cần ${need}.`;
      else if (sameSet(cols, want)) { ok = true; msg = `Đúng bạn rồi! Viên này có đủ ${need}.`; }
      else {
        const miss = want.filter((c) => !cols.includes(c)).map((c) => COLOR_NAME[c]).join(' và ');
        msg = `Viên này có trắng, nhưng thiếu màu ${miss}. Nhà cần ${need}.`;
      }
    }
    log({ type: ok ? 'path' : 'wrong-friend', note: `tìm đủ màu: nhà ${want.join('')} chạm ${cols.join('') || 'tâm'}` });
    say(msg, true);
    huntFeedback = h('div', { class: 'verdict ' + (ok ? 'ok' : 'bad') },
      h('div', { class: 'row' }, icon(ok ? 'check' : 'cross'), h('span', { class: 'title' }, ok ? 'Đúng bạn rồi!' : 'Chưa phải bạn này')),
      cols.length ? h('div', { class: 'hunt-cmp' }, pieceIcon(cols, 56), h('span', { class: 'eq' }, ok ? '=' : '≠'), pieceIcon(want, 56, 'home')) : null,
      cols.length ? compareRow(want, cols) : null,
      h('p', { style: 'margin:0;font-weight:800' }, msg),
      ok ? h('button', { class: 'big green', on: { click: () => { hunt = false; huntFeedback = undefined; tapped = undefined; picked = want; routeIdx = 0; showRoutes = false; render(); } } }, icon('check'), 'Đưa bạn về nhà') : null,
    );
    render();
  }

  const pieces = () => (kind === 'edge' ? crossEdges(s) : whiteCorners(s));
  function progressHomes() {
    const all = pieces();
    const n = all.filter((p) => pieceHome(s, p)).length;
    const el = h('div', { class: 'card homesbar', role: 'img', 'aria-label': `Đã có ${n} trên ${all.length} bạn về nhà` },
      ...all.map((p) => h('span', { class: 'hb' + (pieceHome(s, p) ? ' on' : '') }, pieceHome(s, p) ? pieceIcon(p, 34) : pieceIcon(p, 34, 'home'), pieceHome(s, p) ? h('span', { class: 'okmark' }, icon('check')) : null)),
      h('span', { class: 'hbn' }, `${n}/${all.length}`),
    );
    explainOnTap(el, () => (n ? `Đã có ${n} bạn về nhà. Còn ${all.length - n} nhà trống nữa.` : `Có ${all.length} nhà trống. Con đưa từng bạn về nhà nhé.`));
    return el;
  }
  const sameSet = (a: Color[], b: Color[]) => [...a].sort().join('') === [...b].sort().join('');

  function needFlip() {
    return centerColor(s, 'U') !== 'W';
  }

  function render() {
    clear(root);
    clear(side);
    root.append(topBar((virt ? '🎮 ' : '') + (kind === 'edge' ? 'Chữ thập trắng: chọn nhà, tìm bạn' : 'Mặt trắng: chọn nhà, tìm bạn'), () => back(), virt ? null : h('button', { class: 'pill', on: { click: recapture } }, icon('camera'), h('span', {}, 'Chụp lại'))), h('div', { class: 'split' }, stage3d, side));
    view.setState(s);
    view.showArrow(undefined);
    view.onPick = undefined;
    view.setGreyOut(load().settings.fullColor !== true);

    if (needFlip()) {
      side.append(teacher('Lật Rubik để mặt trắng lên trên nhé!'), h('button', { class: 'big', on: { click: () => { s = applyAlg(s, 'z2'); if (!virt) setCube(s); render(); } } }, icon('flip'), 'Con lật rồi'));
      view.setMarks({});
      return;
    }
    const left = pieces().filter((p) => !pieceHome(s, p));
    if (!left.length) {
      view.setMarks({});
      celebrate(kind === 'edge' ? 'Chữ thập trắng xong rồi!' : 'Mặt trắng xong rồi!', 3, virt ? back : onDone ?? back);
      return;
    }
    // thanh tiến độ: 4 nhà, nhà nào đã có bạn thì hiện bạn và dấu ✓
    side.append(progressHomes());

    // BƯỚC 1: chọn nhà
    if (!home) {
      // nhà trống: dấu 🏠 trên mọi ô của nhà (ô trắng và ô cạnh tâm màu kia); bạn đã về nhà: giữ màu thật để bé thấy
      const doneP = pieces().filter((p) => pieceHome(s, p));
      mark({ home: left.flatMap((p) => [...homeFacelets(s, p).values()]), extra: doneP.flatMap((p) => [...findPiece(s, p)!.faceletOf.values()]) });
      side.append(
        teacher('Con chọn một ngôi nhà còn trống nhé!', doneP.length ? `Có ${doneP.length} bạn đã về nhà rồi (dấu ✓). Còn ${left.length} nhà trống.` : 'Mỗi nhà cần một bạn có đúng các màu này'),
        h('div', { class: 'card homes', role: 'group', 'aria-label': 'Các ngôi nhà' },
          h('div', { class: 'flabel' }, icon('home'), h('span', {}, `Nhà trống (${left.length})`)),
          h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' },
            ...left.map((p) => h('button', { class: 'choice', 'aria-label': 'Nhà trống ' + p.map((c) => COLOR_NAME[c]).join(' – '), on: { click: () => { home = p; picked = undefined; render(); } } }, pieceIcon(p, 60, 'home'))),
          ),
          doneP.length ? h('div', { class: 'flabel', style: 'margin-top:6px' }, icon('check'), h('span', {}, `Đã có bạn về nhà (${doneP.length})`)) : null,
          doneP.length ? h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' },
            ...doneP.map((p) => h('div', { class: 'choice done', role: 'img', 'aria-label': 'Nhà ' + p.map((c) => COLOR_NAME[c]).join(' – ') + ' đã có bạn' }, h('span', { class: 'okmark' }, icon('check')), pieceIcon(p, 52)))) : null,
        ),
        h('button', { class: 'pill', on: { click: () => { home = easiest(left); render(); } } }, icon('star'), 'Cô chọn giúp con'),
      );
      return;
    }

    // BƯỚC 2: tìm bạn (ngôi sao) cho nhà đã chọn
    const cands = pieces().filter((p) => !pieceHome(s, p));
    const numbered = cands.map((p, i) => ({ p, n: i + 1, at: findPiece(s, p)! }));
    const hf = homeFacelets(s, home);
    view.onPick = undefined;
    view.setGreyOut(load().settings.fullColor !== true);
    if (!picked && hunt) {
      // NÂNG CAO: Rubik đủ màu, bé tự tìm bạn và chạm vào; cô giải thích viên đó hợp hay không, vì sao
      view.setGreyOut(false);
      view.setMarks({ home: [...hf.values()], star: tapped ? [...tapped.facelets] : undefined });
      view.onPick = (f) => onHuntPick(f, home!);
      side.append(
        teacher('Con tự tìm bạn trên Rubik nhé!', 'Xoay khối để nhìn các mặt. Thấy bạn có đủ màu của nhà thì chạm vào bạn ấy.'),
        houseNeeds(home),
        huntFeedback ?? h('div', { class: 'card hunthint' }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '👆'), h('span', {}, 'Chạm vào một viên trên khối 3D')),
        h('div', { class: 'row' },
          h('button', { class: 'pill outline grow', on: { click: () => { hunt = false; huntFeedback = undefined; tapped = undefined; render(); } } }, icon('star'), 'Chọn theo số (dễ hơn)'),
          h('button', { class: 'pill outline grow', on: { click: () => { home = undefined; hunt = false; huntFeedback = undefined; tapped = undefined; render(); } } }, icon('home'), 'Nhà khác'),
        ),
      );
      return;
    }
    if (!picked) {
      mark({ home: [...hf.values()], numbers: numbered.map((x) => ({ facelet: bestFacelet(x.at.faceletOf), n: x.n })), extra: numbered.flatMap((x) => [...x.at.faceletOf.values()]) });
      side.append(
        teacher('Nhà này cần bạn nào?', 'Số 1, 2… trên Rubik là các bạn chưa về nhà. Chạm vào bạn có đủ màu của nhà.'),
        houseNeeds(home),
        h('div', { class: 'card friends', role: 'group', 'aria-label': 'Chọn bạn để thử' },
          h('div', { class: 'flabel' }, icon('star'), h('span', {}, 'Các bạn trên Rubik')),
          h('div', { class: 'row wrap', style: 'justify-content:center;gap:10px' },
            ...numbered.map((x) => h('button', { class: 'choice friend', 'aria-label': `Thử bạn số ${x.n}: ${x.p.map((c) => COLOR_NAME[c]).join(' – ')}`, on: { click: () => { picked = x.p; routeIdx = 0; showRoutes = false; render(); } } }, h('span', { class: 'badge' }, String(x.n)), pieceIcon(x.p, 60))),
          ),
        ),
        h('div', { class: 'row' },
          h('button', { class: 'pill outline grow', on: { click: () => { hunt = true; huntFeedback = undefined; tapped = undefined; render(); } } }, h('span', { 'aria-hidden': 'true' }, '🔍'), 'Tự tìm trên Rubik đủ màu'),
          h('button', { class: 'pill outline grow', on: { click: () => { home = undefined; render(); } } }, icon('home'), 'Nhà khác'),
        ),
      );
      return;
    }

    // BƯỚC 3: bạn đúng hay sai?
    const ok = sameSet(picked, home);
    const at = findPiece(s, picked)!;
    mark({ home: [...hf.values()], star: [...at.faceletOf.values()] });
    if (!ok) {
      log({ type: 'wrong-friend', note: `nhà ${home.join('')} chọn ${picked.join('')}` });
      const missing = home.filter((c) => !picked!.includes(c));
      side.append(
        h('div', { class: 'verdict bad' },
          h('div', { class: 'row' }, icon('cross'), h('span', { class: 'title' }, 'Bạn này không về nhà này được')),
          compareRow(home, picked),
          h('p', { style: 'margin:0;font-weight:800' }, `Nhà cần màu ${missing.map((c) => COLOR_NAME[c]).join(' và ')}. Bạn này không có màu đó, nên bạn ấy có nhà khác!`),
        ),
        h('button', { class: 'big blue', on: { click: () => { picked = undefined; render(); } } }, icon('star'), 'Tìm bạn khác'),
      );
      say(`Bạn này không có màu ${missing.map((c) => COLOR_NAME[c]).join(' và ')}. Bạn ấy có nhà khác. Con tìm bạn khác nhé!`);
      return;
    }

    // BƯỚC 4: đúng bạn — các đường về nhà
    const routes: { moves: Move[]; disturbed: number }[] = kind === 'edge' ? crossEdgePaths(s, home, 3) : [{ moves: cornerPath(s, home), disturbed: 0 }];
    // Nghĩ trước: bé tự tìm đường trên Rubik ảo, hoặc xem các đường cô chỉ
    if (!showRoutes) {
      side.append(
        h('div', { class: 'verdict ok' }, h('div', { class: 'row' }, icon('check'), h('span', { class: 'title' }, 'Đúng bạn rồi! Đường nào về nhà?')), compareRow(home, picked)),
        memoCard('chonnha', false),
        h('button', { class: 'big', on: { click: () => openVirtual(routes[0].moves) } }, h('span', { 'aria-hidden': 'true' }, '🎮'), 'Con tự xoay Rubik ảo'),
        ...(virt ? [] : [h('button', { class: 'pill outline', on: { click: () => { showRoutes = true; render(); } } }, icon('eye'), 'Xem đường cô chỉ')]),
      );
      say('Đúng bạn rồi! Con tự xoay Rubik ảo để tìm đường về nhà nhé!');
      return;
    }
    const r = routes[Math.min(routeIdx, routes.length - 1)];
    side.append(
      h('div', { class: 'verdict ok' }, h('div', { class: 'row' }, icon('check'), h('span', { class: 'title' }, 'Đúng bạn rồi! Có các đường về nhà:')), compareRow(home, picked)),
      h('div', { class: 'list' },
        ...routes.map((rt, i) =>
          h('button', { class: 'route' + (i === routeIdx ? ' on' : ''), 'aria-label': `Đường ${i + 1}: ${rt.moves.length} lượt${rt.disturbed ? `, tạm dời ${rt.disturbed} bạn đã về nhà` : ''}`, on: { click: () => { routeIdx = i; render(); preview(rt.moves); } } },
            h('span', { class: 'badge' }, String(i + 1)),
            h('span', { class: 'moves grow' }, ...rt.moves.map((m) => h('span', { class: 'mv' + (m.base === 'B' ? ' b' : '') }))),
            rt.disturbed ? h('span', { class: 'bad' }, icon('home'), `−${rt.disturbed}`) : h('span', { class: 'muted' }, icon('check')),
          ),
        ),
      ),
      h('p', { class: 'muted', style: 'margin:0' }, r.disturbed ? `Đường này tạm làm ${r.disturbed} bạn đã về nhà phải đi ra, rồi đưa về lại.` : 'Đường này không làm phiền bạn nào đã về nhà.'),
      h('div', { class: 'row' },
        h('button', { class: 'pill outline grow', on: { click: () => preview(r.moves) } }, icon('eye'), 'Xem đường đi'),
        h('button', { class: 'big grow', on: { click: () => go(r.moves) } }, icon('route'), 'Đi thôi!'),
      ),
    );
    preview(r.moves);
  }

  let previewToken = 0;
  async function preview(moves: Move[]) {
    const my = ++previewToken;
    const start = s;
    view.setState(start);
    for (const m of moves) {
      if (my !== previewToken) return;
      view.showArrow(m);
      await wait(500);
      if (my !== previewToken) return;
      await view.animateMove(m, 600);
      const cur = view.getState();
      mark({ home: [...homeFacelets(cur, home!).values()], star: [...findPiece(cur, home!)!.faceletOf.values()] });
    }
    view.showArrow(undefined);
    await wait(900);
    if (my === previewToken) {
      view.setState(start);
      mark({ home: [...homeFacelets(start, home!).values()], star: [...findPiece(start, home!)!.faceletOf.values()] });
    }
  }

  function go(moves: Move[]) {
    previewToken++;
    log({ type: 'path', stage: kind === 'edge' ? 1 : 2, moves: moves.map((m) => m.base + (m.turns === -1 ? "'" : m.turns === 2 ? '2' : '')).join(' ') });
    const target = home!;
    let first = true;
    const steps: PlanStep[] = [{ stage: kind === 'edge' ? 1 : 2, kind: 'piece', target, moves, groups: chunk(moves), say: `Đưa ${friendName(target)} về nhà` }];
    const screenBack = () => show(homeFindScreen(kind, back, onDone));
    show(
      playerScreen({
        title: `Đưa ${friendName(target)} về nhà`,
        stage: kind === 'edge' ? 1 : 2,
        plan: (st) => {
          if (first) { first = false; return steps; }
          // bị lạc: tính lại đường cho đúng viên này từ trạng thái mới
          if (pieceHome(st, target)) return [];
          const mv: Move[] = kind === 'edge' ? crossEdgePaths(st, target, 1)[0].moves : cornerPath(st, target);
          return [{ ...steps[0], moves: mv, groups: chunk(mv) }];
        },
        onBack: screenBack,
        onLost: lostFlow(screenBack),
        onFinish: () => celebrate(`${friendName(target)} về nhà rồi!`, 3, screenBack),
      }),
    );
  }

  function openVirtual(realMoves: Move[]) {
    previewToken++;
    const target = home!;
    const start = s;
    show(virtualHomeScreen({
      title: "Rubik ảo",
      start,
      target,
      group: pieces(),
      pathFor: (st, p) => (kind === 'edge' ? crossEdgePaths(st, p, 1)[0]?.moves ?? [] : cornerPath(st, p)),
      onBack: () => show(homeFindScreen(kind, back, onDone, virt)),
      onReal: () => go(realMoves),
      hideReal: !!virt,
      onNext: (st) => show(homeFindScreen(kind, back, onDone, st)),
      nextLabel: pieces().filter((p) => !pieceHome(s, p)).length <= 1 ? 'Xong!' : 'Nhà tiếp theo',
    }));
  }

  function recapture() {
    show(captureScreen(s, () => show(homeFindScreen(kind, back, onDone)), (actual) => { setCube(actual); show(homeFindScreen(kind, back, onDone)); }));
  }

  function easiest(left: Color[][]): Color[] {
    let best = left[0];
    let bl = Infinity;
    for (const p of left) {
      const n = kind === 'edge' ? crossEdgePaths(s, p, 1)[0].moves.length : cornerPath(s, p).length;
      if (n < bl) { bl = n; best = p; }
    }
    return best;
  }

  render();
  return { el: root, dispose: () => { previewToken++; view.dispose(); } };
}

function bestFacelet(m: Map<Color, number>): number {
  // ưu tiên ô nhìn thấy được (mặt U, F, R)
  const vis = [...m.values()].find((i) => i < 27);
  return vis ?? [...m.values()][0];
}

/** "Nhà cần": ngôi nhà nằm giữa các tâm màu này, nên bạn về nhà phải có đúng các màu đó. */
function houseNeeds(home: Color[]) {
  return h('div', { class: 'card needs', role: 'img', 'aria-label': `Nhà nằm giữa tâm ${home.map((c) => COLOR_NAME[c]).join(' và tâm ')}, cần bạn có màu ${home.map((c) => COLOR_NAME[c]).join(' và ')}` },
    h('div', { class: 'grp' },
      h('div', { class: 'flabel' }, icon('home'), h('span', {}, 'Nhà cần')),
      pieceIcon(home, 68, 'home'),
      h('span', { class: 'cap' }, `giữa tâm ${home.map((c) => COLOR_NAME[c]).join(' và tâm ')}`),
    ),
    h('span', { class: 'eq', 'aria-hidden': 'true' }, '='),
    h('div', { class: 'grp' },
      h('div', { class: 'flabel' }, icon('star'), h('span', {}, 'Bạn có')),
      pieceIcon(home, 68, 'unknown'),
      h('span', { class: 'cap' }, 'đúng các màu đó'),
    ),
  );
}
function compareRow(home: Color[], friend: Color[]) {
  return h(
    'div',
    { class: 'compare' },
    h('div', { class: 'grp' }, icon('home'), h('div', { class: 'row', style: 'gap:6px' }, ...home.map((c) => swatch(c)))),
    h('div', { class: 'grp' }, icon('star'), h('div', { class: 'row', style: 'gap:6px' }, ...friend.map((c) => h('span', { style: `outline:${home.includes(c) ? '4px solid #22A55B' : '4px solid #E05252'};border-radius:12px;display:inline-flex` }, swatch(c))))),
  );
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------------------
// Góc bố mẹ
// ---------------------------------------------------------------------------

export function parentScreen(tab: 'cube' | 'progress' | 'settings' | 'guide' = 'cube'): Screen {
  const d = load();
  const root = h('div', { class: 'screen' });
  const tabBtn = (t: typeof tab, label: string) => h('button', { class: 'pill' + (tab === t ? ' on' : ''), 'aria-pressed': String(tab === t), on: { click: () => show(parentScreen(t)) } }, label);
  root.append(topBar('Góc bố mẹ', () => show(homeScreen())), h('div', { class: 'row wrap' }, tabBtn('cube', 'Rubik'), tabBtn('guide', 'Cách tập'), tabBtn('progress', 'Tiến độ'), tabBtn('settings', 'Cài đặt')));
  const body = h('div', { class: 'card scroll col', style: 'flex:1' });
  root.append(body);

  if (tab === 'cube') {
    const v = validateState(d.cube.state);
    body.append(
      h('div', { class: 'row wrap' }, holdBadge('W', d.cube.front, d.cube.right), h('span', { class: 'muted' }, `Chặng hiện tại: ${currentStage(d.cube.state) === 8 ? 'đã giải xong' : currentStage(d.cube.state)}`), h('span', { class: 'muted' }, v.ok ? 'Trạng thái hợp lệ' : 'Trạng thái chưa hợp lệ')),
      h('div', { class: 'row wrap' },
        h('button', { class: 'pill outline', on: { click: () => show(holdScreen(() => show(parentScreen('cube')), () => show(parentScreen('cube')))) } }, icon('flip'), 'Đổi hướng cầm (tâm trước/phải)'),
        h('button', { class: 'pill outline', on: { click: () => show(captureScreen(d.cube.state, () => show(parentScreen('cube')), (s) => { setCube(s); show(parentScreen('cube')); })) } }, icon('camera'), 'Chụp 6 mặt'),
      ),
      h('p', { class: 'muted', style: 'margin:0' }, 'Cầm Rubik mặt trắng ở trên, mặt có tâm đã chọn hướng về phía mình. Chạm màu ở bảng, rồi chạm ô để tô. Mặt "Trên" nhìn từ trên xuống (mặt trước ở dưới); mặt "Dưới" nhìn từ dưới lên (mặt trước ở trên).'),
      colorEditor(d.cube.state, (s) => { setCube(s); log({ type: 'reenter', state: s.join(''), note: 'bố mẹ nhập' }); show(parentScreen('cube')); }, { doneLabel: 'Lưu trạng thái' }),
    );
  } else if (tab === 'guide') {
    // Theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé" (anh Cường, 21/12/2026)
    const rows: [string, string, string][] = [
      ['1', 'Bông hoa cúc → chữ thập trắng', 'Tự xoay, không cần thần chú'],
      ['2', 'Bốn góc trắng: góc ngay trên nhà, nhìn ô trắng', "Thần chú số 1 (R U R' U'): ô trắng nhìn sang phải 1 lần, nhìn lên 3 lần, nhìn ra trước 5 lần"],
      ['3', 'Hàng giữa: chữ T ra trước, màu đỉnh giống tâm bên nào thì làm bên đó', "Sang phải: U · R U R' U' · y · L' U' L U — Sang trái: U' · L' U' L U · y' · R U R' U' (chỉ thần chú số 1 và bản tay trái)"],
      ['4', 'Chữ thập vàng', "Thần chú số 4: F R U R' U' F'"],
      ['5', 'Ghép màu cánh vàng', "Thần chú số 5: R U R' U R U2 R' U"],
      ['6', 'Góc vàng về đúng nhà', "Thần chú số 6: U R U' L' U R' U' L"],
      ['7', 'Xoay góc vàng: úp vàng xuống đáy, giữ nguyên mặt trước', "Thần chú số 1 ở góc dưới-trước-phải: vàng nhìn sang phải 2 lần, nhìn ra trước 4 lần; giữa các góc chỉ xoay tầng đáy (R U R' U')"],
    ];
    const tbl = h('table', { class: 'prog' }, h('thead', {}, h('tr', {}, ...['Bước', 'Bé làm gì', 'Thần chú (ký hiệu cho bố mẹ)'].map((x) => h('th', {}, x)))), h('tbody', {}, ...rows.map((r) => h('tr', {}, ...r.map((c) => h('td', {}, c))))));
    const tips = [
      'Buổi đầu chỉ chơi với tên động tác: bố hô "Phải lên!", bé làm theo (trò "Cô bảo" trong Bài nền tảng).',
      'Mỗi ngày một bước, 10–15 phút là đủ. Bé mệt thì dừng.',
      'Bố có thể làm sẵn các bước trước để bé tập riêng bước mới. Ví dụ bố xong mặt trắng, bé chỉ làm bước 3.',
      'Đọc to thần chú khi xoay giúp bé nhớ nhanh hơn. Trò "Ảo thuật 6 lần": làm thần chú số 1 sáu lần, Rubik về như cũ.',
      'Lỡ rối quá thì quay lại từ bước gần nhất còn nguyên, không cần làm lại từ đầu (nút "Con bị lạc").',
      'Bước 7: giữa chừng hai hàng dưới trông như hỏng, đó là bình thường. Đừng dừng lại và đừng xoay cả khối.',
      'Khối Rubik loại xoay trơn, nhẹ tay sẽ dễ hơn nhiều cho tay nhỏ của bé.',
    ];
    body.append(
      h('h2', { style: 'margin:0' }, 'Bảng nhớ nhanh'),
      h('p', { class: 'muted', style: 'margin:0' }, 'Cầm: bước 1 tâm vàng ở trên; từ bước 2 đến hết, mặt trắng ở dưới đáy, vàng ở trên. Mỗi lần chỉ xoay một phần tư vòng.'),
      tbl,
      h('h2', { style: 'margin:0' }, 'Mẹo tập cùng bé'),
      h('ul', { style: 'margin:0;padding-left:1.2em' }, ...tips.map((t) => h('li', {}, t))),
    );
  } else if (tab === 'progress') {
    const tbl = h('table', { class: 'prog' }, h('thead', {}, h('tr', {}, ...['Chặng', 'Sao', 'Đã học', 'Có trợ giúp', 'Tự làm', 'Lạc', 'Tự sửa', 'Thời gian'].map((x) => h('th', {}, x)))));
    const tb = h('tbody');
    for (const st of STAGES) {
      const p = d.progress[st.id];
      tb.append(h('tr', {}, h('td', {}, `${st.id}. ${st.short}`), h('td', {}, String(p?.stars ?? 0)), h('td', {}, p?.learned ? '✓' : '–'), h('td', {}, String(p?.helped ?? 0)), h('td', {}, String(p?.independent ?? 0)), h('td', {}, String(p?.mistakes ?? 0)), h('td', {}, String(p?.selfFix ?? 0)), h('td', {}, p ? Math.round(p.timeMs / 60000) + ' phút' : '–')));
    }
    tbl.append(tb);
    const TYPE: Record<string, string> = { start: 'Bắt đầu', 'done-unit': 'Làm xong', undo: 'Hoàn tác', lost: 'Bị lạc', reenter: 'Nhập lại trạng thái', 'stage-done': 'Xong chặng', path: 'Chọn đường về nhà', 'wrong-friend': 'Chọn nhầm bạn', scramble: 'Xáo trộn' };
    const j = h('div', { class: 'list' }, ...d.journal.slice(-80).reverse().map((e) => h('div', { class: 'kv' }, h('span', {}, new Date(e.t).toLocaleString('vi-VN')), h('span', {}, `${TYPE[e.type] ?? e.type}${e.stage ? ' · chặng ' + e.stage : ''}${e.moves ? ' · ' + e.moves : ''}${e.note ? ' · ' + e.note : ''}`))));
    body.append(h('h2', { style: 'margin:0' }, 'Tiến độ theo chặng'), tbl, h('p', { class: 'muted' }, '"Tự làm" = hoàn thành chặng không bị lạc và không hoàn tác. Không chấm điểm theo tốc độ.'), h('h2', { style: 'margin:0' }, 'Hành trình gần đây'), j);
  } else {
    const toggle = (label: string, on: boolean, fn: () => void) => h('div', { class: 'kv' }, h('span', {}, label), h('button', { class: 'pill' + (on ? ' on' : ' outline'), 'aria-pressed': String(on), on: { click: fn } }, on ? 'Bật' : 'Tắt'));
    const file = h('input', { type: 'file', accept: 'application/json', class: 'sr', id: 'imp' }) as HTMLInputElement;
    file.addEventListener('change', async () => {
      const f = file.files?.[0];
      if (!f) return;
      try {
        importData(await f.text());
        show(parentScreen('settings'));
      } catch (e) {
        alertBox(body, 'Không nhập được: ' + (e as Error).message);
      }
    });
    body.append(
      toggle('Giọng cô (tiếng Việt)', d.settings.voice, () => { d.settings.voice = !d.settings.voice; save(d); show(parentScreen('settings')); }),
      h('div', { class: 'kv' }, h('span', {}, 'Chế độ mặc định'), h('div', { class: 'row wrap' }, ...(['step', 'group', 'stage', 'journey'] as const).map((m) => h('button', { class: 'pill' + (d.settings.mode === m ? ' on' : ' outline'), on: { click: () => { d.settings.mode = m; save(d); show(parentScreen('settings')); } } }, m === 'step' ? 'Từng bước' : m === 'group' ? 'Theo nhóm' : m === 'stage' ? 'Cả chặng' : 'Hành trình')))),
      h('div', { class: 'kv' }, h('span', {}, 'Cấp độ chặng 1'), h('div', { class: 'row wrap' }, ...(['basic', 'advanced'] as const).map((v) => h('button', { class: 'pill' + ((d.settings.level ?? 'basic') === v ? ' on' : ' outline'), on: { click: () => { d.settings.level = v; save(d); show(parentScreen('settings')); } } }, v === 'basic' ? 'Cơ bản (cách chuẩn, giải thích từng lượt)' : 'Nâng cao (đường ngắn nhất)')))),
      h('div', { class: 'kv' }, h('span', {}, 'Cho bé đoán trước kết quả lượt xoay'), h('div', { class: 'row wrap' }, ...([true, false] as const).map((v) => h('button', { class: 'pill' + ((d.settings.guess !== false) === v ? ' on' : ' outline'), on: { click: () => { d.settings.guess = v; save(d); show(parentScreen('settings')); } } }, v ? 'Có' : 'Không')))),
      h('div', { class: 'kv' }, h('span', {}, 'Tốc độ animation'), h('div', { class: 'row wrap' }, ...(['slow', 'mid', 'fast'] as const).map((m) => h('button', { class: 'pill' + (d.settings.speed === m ? ' on' : ' outline'), on: { click: () => { d.settings.speed = m; save(d); show(parentScreen('settings')); } } }, m === 'slow' ? 'Chậm' : m === 'mid' ? 'Vừa' : 'Nhanh')))),
      h('div', { class: 'row wrap' },
        h('button', { class: 'pill outline', on: { click: () => downloadJson() } }, icon('download'), 'Xuất dữ liệu học'),
        h('label', { class: 'pill outline', for: 'imp', role: 'button', tabindex: '0' }, icon('upload'), 'Nhập dữ liệu học'),
        file,
      ),
      h('div', { class: 'kv' }, h('span', {}, 'Camera chỉ dùng khi chụp lại Rubik, ảnh xử lý ngay trên máy, không lưu, không gửi đi.')),
      h('div', { class: 'kv' }, h('span', {}, 'Dữ liệu học chỉ lưu trên máy này (không có tài khoản, không gửi lên mạng).')),
      h('button', { class: 'pill danger', on: { click: (e) => confirmReset(e.currentTarget as HTMLButtonElement) } }, icon('trash'), 'Xoá toàn bộ dữ liệu trên máy'),
      h('p', { class: 'muted' }, `Phiên bản ${__APP_VERSION__} · ${__BUILD_TIME__}`),
    );
  }
  return { el: root };
}

function confirmReset(btn: HTMLButtonElement) {
  if (btn.dataset.armed) {
    resetData();
    show(homeScreen());
    return;
  }
  btn.dataset.armed = '1';
  btn.lastChild!.textContent = 'Chạm lần nữa để xoá hẳn';
}

function alertBox(parent: HTMLElement, text: string) {
  parent.prepend(h('div', { class: 'issue' }, text));
}

function downloadJson() {
  const blob = new Blob([exportData()], { type: 'application/json' });
  const a = h('a', { href: URL.createObjectURL(blob), download: `rubik-cua-bap-${new Date().toISOString().slice(0, 10)}.json` });
  document.body.append(a);
  a.click();
  a.remove();
}

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;
void invertAlg;
