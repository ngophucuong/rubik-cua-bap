/**
 * Trình phát bài học — dùng chung cho Học (Starter/Explorer/Cả chặng), Bài tập, Xáo trộn.
 *
 * Quy tắc (PRD 2.2, 7):
 *  - Mỗi đơn vị (1 lượt / 1 nhóm / cả chặng) có: trạng thái trước, mũi tên,
 *    animation lặp lại, trạng thái sau, hình so sánh Trước → Sau.
 *  - Bắp tự xoay khối thật rồi bấm "Con làm xong rồi".
 *  - Cuối mỗi bước có màn kiểm tra "Rubik của con giống hình này không?"
 *    — không chuyển bước khi chưa xác nhận.
 *  - Hoàn tác: hiển thị phép xoay ngược để đưa khối thật về như trước.
 *  - Con bị lạc: chụp lại / nhập lại, tính lại đường đi từ trạng thái thật.
 */
import { muteButton } from './components';
import { applyAlg, invertAlg, findPiece, type CubeState, type Move } from '../core/cube';
import { moveSay, moveShort } from '../core/moveText';
import { moveWhy, stepWhy, homeWhy } from '../core/explain';
import { homeFacelets, pieceHome, type PlanStep, type StageId, crossEdges, whiteCorners, middleEdges, STAGES } from '../core/solver';
import { goalImage } from './screens';
import { CubeView } from '../three/CubeView';
import { moveIcon } from './pad';
import { load, save, setCube, log, SPEED_MS, type Mode, type Speed } from '../store';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { isoCube } from './iso';
import { explainOnTap, holdBadge, teacher, topBar, swatch } from './components';
import type { Screen } from './router';
import { centerColor } from '../core/cube';

export interface Unit {
  moves: Move[];
  step: number; // chỉ số bước (PlanStep)
  lastOfStep: boolean;
  undo?: boolean;
  /** Cả chặng: lượt thứ j thuộc bước nào (để gắn đúng ngôi sao cho từng bạn) */
  stepOf?: number[];
}

export interface PlayerOpts {
  title: string;
  stage?: StageId;
  /** Tính các bước từ trạng thái hiện tại (gọi lại khi đổi chế độ hoặc khi bị lạc). */
  plan: (s: CubeState) => PlanStep[];
  onBack: () => void;
  onFinish: (result: { lost: number; undos: number; ms: number }) => void;
  /** Không giải thích vì sao (ví dụ khi xáo trộn) */
  noWhy?: boolean;
  onLost: (expected: CubeState, resume: (actual: CubeState) => void, canUndo: boolean, doUndo: () => void, retry: () => void) => void;
  allowModes?: boolean;
  /** Xem thử trên Rubik ảo (bố mẹ thử chặng bất kỳ): bắt đầu từ khối này, không đụng tới Rubik của con đã lưu. */
  demo?: CubeState;
}

export function buildUnits(steps: PlanStep[], mode: Mode): Unit[] {
  const out: Unit[] = [];
  if (mode === 'stage') {
    const all = steps.flatMap((s) => s.moves);
    const stepOf = steps.flatMap((s, i) => s.moves.map(() => i));
    if (all.length) out.push({ moves: all, step: steps.findIndex((s) => s.moves.length), lastOfStep: true, stepOf });
    return out;
  }
  steps.forEach((s, i) => {
    if (mode === 'journey') {
      if (s.moves.length) out.push({ moves: s.moves, step: i, lastOfStep: true });
      return;
    }
    const parts = mode === 'step' ? s.moves.map((m) => [m]) : s.groups;
    parts.forEach((p, k) => out.push({ moves: p, step: i, lastOfStep: k === parts.length - 1 }));
  });
  return out;
}

function stepFocus(s: CubeState, step: PlanStep | undefined): number[] | undefined {
  if (!step?.target || step.stage > 3) return undefined;
  const sets = step.stage === 1 ? crossEdges(s) : step.stage === 2 ? [...crossEdges(s), ...whiteCorners(s)] : [...crossEdges(s), ...whiteCorners(s), ...middleEdges(s)];
  const f: number[] = [4, 13, 22, 31, 40, 49];
  for (const p of sets) {
    if (pieceHome(s, p)) {
      const hf = homeFacelets(s, p);
      f.push(...hf.values());
    }
  }
  // bông hoa cúc: tô màu mọi cánh trắng đang nằm trên mặt vàng
  if (step.kind === 'petal' || step.kind === 'drop') {
    for (const e of crossEdges(s)) {
      const fp = findPiece(s, e)!;
      if (fp.piece.pos[1] === 1) f.push(...fp.faceletOf.values());
    }
  }
  const t = findPiece(s, step.target);
  if (t) f.push(...t.faceletOf.values());
  // nhà còn trống: để xám (chỉ có hình ngôi nhà), để bé thấy "chỗ trống" chứ không phải màu viên đang tạm ở đó
  if (pieceHome(s, step.target)) f.push(...homeFacelets(s, step.target).values());
  return f;
}

export function playerScreen(o: PlayerOpts): Screen {
  const data = load();
  let state: CubeState = o.demo ?? data.cube.state;
  /** Rubik ảo xem thử thì không lưu vào Rubik của con */
  const keepCube = (c: CubeState) => { if (!o.demo) setCube(c); };
  let mode: Mode = o.allowModes === false ? 'step' : data.settings.mode;
  let speed: Speed = data.settings.speed;
  let steps = o.plan(state);
  let units = buildUnits(steps, mode);
  let idx = 0;
  let history: { state: CubeState; idx: number }[] = [];
  let undoUnit: Unit | undefined;
  let paused = false;
  let loopToken = 0;
  let verifying = false;
  /** bước vừa làm xong, để màn "Giống không?" gắn sao đúng bạn */
  let verifyStep: PlanStep | undefined;
  /** Hành trình: đang xem 3D lượt nào (-1 = cả đường; undefined = chỉ xem hình tĩnh) */
  let jFocus: number | undefined;
  /** Đoán trước: lượt nào (chỉ số unit) bé đã chạm dấu hỏi để xem kết quả */
  let revealed = -1;
  /** Bước (bạn) nào đã xem phần mở đầu: mục tiêu → nhà trống → tìm ngôi sao */
  const introDone = new Set<number>();
  let fullColor = data.settings.fullColor === true;
  const guessOn = data.settings.guess !== false;
  const t0 = Date.now();
  let lostCount = 0;
  let undoCount = 0;

  const root = h('div', { class: 'screen' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, state);
  view.greyOut = data.settings.fullColor !== true;
  const overlay = h('div', { class: 'overlay' });
  const controls = h('div', { class: 'controls' });
  const stage3d = h('section', { class: 'stage3d', 'aria-label': 'Rubik 3D' }, gl, overlay, controls);
  const side = h('div', { class: 'col' });
  const split = h('div', { class: 'split' }, stage3d, side);

  const modeBtn = (m: Mode, ic: 'foot' | 'feet' | 'route' | 'home', label: string) =>
    h(
      'button',
      {
        class: 'chip' + (mode === m ? ' on' : ''),
        'aria-pressed': String(mode === m),
        'aria-label': label,
        on: {
          click: () => {
            if (mode === m) return;
            mode = m;
            const d = load();
            d.settings.mode = m;
            save(d);
            replan();
          },
        },
      },
      icon(ic),
      h('span', {}, label),
    );

  const header = () =>
    topBar(
      o.title.split(' · ')[0],
      () => {
        o.onBack();
      },
      o.allowModes === false ? null : h('div', { class: 'row', role: 'group', 'aria-label': 'Cách học', style: 'gap:6px;flex-wrap:wrap;justify-content:flex-end' }, modeBtn('step', 'foot', 'Từng bước'), modeBtn('group', 'feet', 'Theo nhóm'), modeBtn('stage', 'route', 'Cả chặng'), modeBtn('journey', 'home', 'Hành trình')),
    );

  function replan() {
    jFocus = undefined;
    steps = o.plan(state);
    units = buildUnits(steps, mode);
    idx = 0;
    history = [];
    undoUnit = undefined;
    render();
  }

  function currentUnit(): Unit | undefined {
    return undoUnit ?? units[idx];
  }

  function marksFor(s: CubeState, step: PlanStep | undefined) {
    if (!step?.target) return { focus: stepFocus(s, step) };
    const t = findPiece(s, step.target);
    return { star: t ? [...t.faceletOf.values()] : [], home: pieceHome(s, step.target) ? [] : [...homeFacelets(s, step.target).values()], focus: stepFocus(s, step) };
  }

  const phase = h('div', { class: 'phase' });
  stage3d.append(phase);
  function setPhase(p: 'now' | 'after') {
    phase.className = 'phase ' + p;
    phase.textContent = p === 'now' ? (o.demo ? '🎮 Rubik ảo bây giờ' : '✋ Như Rubik của con') : '➜ Sau khi xoay';
  }

  async function playLoop(only?: { moves: Move[]; from: CubeState }) {
    const my = ++loopToken;
    const u = currentUnit();
    if (!u) return;
    const step = steps[u.step];
    const ms = SPEED_MS[speed];
    const moves = only?.moves ?? u.moves;
    while (my === loopToken) {
      let s = only?.from ?? state;
      const stepAt = (j: number) => (only ? step : steps[u.stepOf?.[j] ?? u.step]);
      view.setState(s);
      view.setMarks(marksFor(s, stepAt(0)));
      // Giữ lâu ở hình GIỐNG Rubik trên tay bé (trước khi xoay), rồi mới diễn và báo rõ là "sau".
      setPhase('now');
      let first = true;
      for (const [j, m] of moves.entries()) {
        if (my !== loopToken) return;
        view.setMarks(marksFor(s, stepAt(j)));
        view.showArrow(m);
        await wait(first ? Math.max(2200, ms * 1.6) : ms * 0.7);
        first = false;
        if (my !== loopToken) return;
        setPhase('after');
        while (paused && my === loopToken) await wait(100);
        await view.animateMove(m, ms);
        s = applyAlg(s, [m]);
        view.setMarks(marksFor(s, stepAt(j)));
      }
      view.showArrow(undefined);
      await wait(1100);
      while (paused && my === loopToken) await wait(100);
    }
  }

  function stopLoop() {
    loopToken++;
    view.cancelAnimation();
  }

  function render() {
    clear(root);
    clear(side);
    clear(overlay);
    clear(controls);
    // khối 3D về lại khung chính (Hành trình có thể đã đưa nó vào trong thẻ lượt); màn "Giống không?" cần thấy khối
    if (stage3d.parentElement !== split) split.prepend(stage3d);
    split.classList.remove('journey', 'watching');
    root.append(header(), split);
    const u = currentUnit();
    if (!u) {
      finish();
      return;
    }
    const step = steps[u.step];
    const before = state;
    const after = applyAlg(state, u.moves);

    // Các nút bước: ⭐ ①─②─③ 🏠 cho các lượt đưa bạn này về nhà (đặt trên khối 3D)
    const mine = units.map((x, i) => ({ x, i })).filter((e) => e.x.step === u.step);
    const tgt = step?.target;
    const nodesEl = !u.undo && mine.length > 1 && mode !== 'journey'
      ? h('div', { class: 'nodes', role: 'list', 'aria-label': 'Các bước' },
          tgt ? h('span', { class: 'nstar', 'aria-hidden': 'true' }, '⭐') : null,
          ...mine.flatMap((e, k) => [
            k ? h('span', { class: 'nline' + (e.i <= idx ? ' done' : '') }) : null,
            h('span', { class: 'node' + (e.i < idx ? ' done' : e.i === idx ? ' now' : ''), role: 'listitem', 'aria-label': `Bước ${k + 1}` }, e.i < idx ? '✓' : String(k + 1)),
          ]),
          tgt ? h('span', { class: 'nstar', 'aria-hidden': 'true' }, '🏠') : null,
        )
      : undefined;
    // lớp phủ trên khối 3D: cách cầm + tiến độ
    const up = centerColor(state, 'U');
    const rot = !u.undo && u.moves.some((m) => m.base === 'x' || m.base === 'y' || m.base === 'z');
    overlay.append(
      holdBadge(up, centerColor(state, 'F'), centerColor(state, 'R')),
      ...(rot ? [h('div', { class: 'holdnext' }, h('span', { 'aria-hidden': 'true' }, '➜'), holdBadge(centerColor(after, 'U'), centerColor(after, 'F'), centerColor(after, 'R'), 'Sau khi xoay'))] : []),
      // tiến độ: các nút bước của bạn đang đưa về nhà, hoặc thanh màu cam
      nodesEl ?? h('div', { class: 'progress', role: 'progressbar', 'aria-label': `Bước ${idx + 1} trên ${units.length}`, 'aria-valuemin': '0', 'aria-valuemax': String(units.length), 'aria-valuenow': String(idx) }, h('span', { style: `width:${Math.round((100 * idx) / Math.max(1, units.length))}%` })),
    );
    // điều khiển animation
    const pauseBtn = h('button', { class: 'chip', 'aria-label': paused ? 'Chạy tiếp' : 'Tạm dừng', on: { click: () => { paused = !paused; render(); } } }, icon(paused ? 'play' : 'pause'));
    const replayBtn = h('button', { class: 'chip', 'aria-label': 'Xem lại', on: { click: () => { paused = false; stopLoop(); playLoop(); } } }, icon('replay'));
    // Bé chỉ cần 2 nút: dừng/chạy và xem lại. Tốc độ chỉnh ở Góc bố mẹ; góc nhìn tự về chuẩn.
    const colorBtn = h('button', { class: 'chip' + (fullColor ? '' : ' on'), 'aria-label': fullColor ? 'Đang đủ màu. Chạm để chỉ tô màu cần xem' : 'Đang chỉ tô màu cần xem. Chạm để xem đủ màu', 'aria-pressed': String(!fullColor), on: { click: () => { fullColor = !fullColor; const d = load(); d.settings.fullColor = fullColor; save(d); view.setGreyOut(!fullColor); render(); } } }, icon('eye'));
    controls.append(colorBtn, pauseBtn, replayBtn, muteButton('chip'));

    if (!verifying && !u.undo && !o.noWhy && mode !== 'stage' && step.kind === 'piece' && step.target && !introDone.has(u.step) && units.findIndex((x) => x.step === u.step) === idx) {
      renderIntro(step);
      return;
    }
    if (verifying) {
      clear(overlay);
      overlay.append(holdBadge(up, centerColor(state, 'F'), centerColor(state, 'R')));
      renderVerify(verifyStep ?? step, after);
      return;
    }

    // lời cô: LÀM GÌ (to) + VÌ SAO (nhỏ), đọc cả hai
    let main: string;
    let sub: string | undefined;
    const why1 = u.moves.length === 1 && !u.undo && !o.noWhy ? moveWhy(state, step, u.moves[0]) : undefined;
    if (u.undo) {
      main = 'Mình xoay ngược lại nhé!';
      sub = u.moves.length === 1 ? moveSay(u.moves[0]) : `Làm theo ${u.moves.length} lượt`;
    } else if (why1) {
      main = moveSay(u.moves[0]) + '!';
      sub = 'Vì sao? ' + why1.text;
    } else if (o.noWhy) {
      main = u.moves.length === 1 ? moveSay(u.moves[0]) + '!' : step.say;
      sub = step.say;
    } else if (mode === 'stage' && u.stepOf) {
      const friends = [...new Set(u.stepOf)].map((i) => steps[i]).filter((x) => x.target).length;
      main = friends ? `Cả chặng: đưa ${friends} bạn về nhà, từng bạn một` : 'Xem hết cả chặng nhé';
      sub = `Ngôi sao chỉ bạn đang đi (${u.moves.length} lượt). Xem hết rồi con làm theo nhé.`;
    } else {
      main = step.say;
      sub = stepWhy(state, step);
    }
    // Quay/lật cả khối dễ hiểu 2 cách (lật úp về trước hay xoay như vô lăng): nói rõ tâm nào ở đâu SAU khi xoay,
    // để Rubik thật không bị lệch hướng cầm rồi lạc ở các lượt sau.
    if (!u.undo && u.moves.some((m) => m.base === 'x' || m.base === 'y' || m.base === 'z')) {
      sub = `Xong rồi: tâm ${COLOR_NAME_P[centerColor(after, 'U')]} ở trên, tâm ${COLOR_NAME_P[centerColor(after, 'F')]} trước mặt con. ` + (sub ?? '');
    }
    // Đoán trước: lượt làm bạn ngôi sao đổi chỗ thì che hình "Sau" cho bé đoán
    const guessing = guessOn && mode === 'step' && !!why1?.movesStar && revealed !== idx && !verifying;
    side.append(teacher(guessing ? main : main, guessing ? 'Con đoán xem bạn ngôi sao sẽ đi đâu? Rồi chạm dấu hỏi để xem nhé.' : sub));
    const t = step?.target;
    const greyKeep = (st: CubeState) => { if (fullColor) return undefined; const f = stepFocus(st, step); return f ? (i: number) => f.includes(i) : undefined; };
    const starOf = (st: CubeState) => (t ? [...(findPiece(st, t)?.faceletOf.values() ?? [])] : []);
    const homeOf = (st: CubeState) => (t && !pieceHome(st, t) ? [...homeFacelets(st, t).values()] : []);

    const actions = [
      h('button', { class: 'big', on: { click: done } }, icon('check'), 'Con làm xong rồi'),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'pill outline grow', disabled: history.length === 0 && !undoUnit ? true : undefined, style: history.length === 0 && !undoUnit ? 'opacity:.45' : '', on: { click: undo } }, icon('undo'), 'Hoàn tác'),
        h('button', { class: 'pill danger grow', on: { click: lost } }, icon('lost'), 'Con bị lạc'),
      ),
    ];

    const journey = mode === 'journey' && !u.undo;
    split.classList.toggle('journey', journey);
    split.classList.toggle('watching', journey && jFocus !== undefined);
    if (journey) {
      // Hành trình: danh sách lượt gọn (hình nhỏ Trước → Sau). Lượt đang chọn mở to, khối 3D nằm NGAY trong thẻ đó,
      // xoay mẫu đúng lượt ấy. ◀ ▶ đi từng lượt; "Cả đường" phát liền. Lời giải thích giống nhau (cùng thần chú) chỉ ghi một lần.
      if (jFocus === undefined) jFocus = 0;
      const n = u.moves.length;
      const go = (k: number) => { jFocus = Math.max(0, Math.min(n - 1, k)); render(); };
      const cards: HTMLElement[] = [];
      let st = before;
      let prevWhy = '';
      let active: HTMLElement | undefined;
      const stepper = () => h('div', { class: 'jnav' },
        h('button', { class: 'round', 'aria-label': 'Lượt trước', disabled: jFocus! <= 0 ? true : undefined, on: { click: () => go(jFocus! - 1) } }, '◀'),
        h('span', { class: 'jcount' }, jFocus! >= 0 ? `${jFocus! + 1}/${n}` : `Cả ${n} lượt`),
        h('button', { class: 'round', 'aria-label': 'Lượt sau', disabled: jFocus! >= n - 1 ? true : undefined, on: { click: () => go(jFocus! + 1) } }, '▶'),
      );
      if (jFocus === -1) {
        active = h('div', { class: 'jcard on jall' }, h('div', { class: 'jhead' }, h('b', {}, `▶ Cả đường: ${n} lượt`), stepper()), stage3d);
        cards.push(active);
      }
      u.moves.forEach((m, k) => {
        const nx = applyAlg(st, [m]);
        const fB = stepFocus(st, step), fA = stepFocus(nx, step);
        const keepB = fB ? (i: number) => fB.includes(i) : undefined;
        const keepA = fA ? (i: number) => fA.includes(i) : undefined;
        const last = k === n - 1;
        const why = moveWhy(st, step, m).text;
        const repeat = why === prevWhy;
        prevWhy = why;
        const thumbs = (size: number) => h('div', { class: 'ba jba' },
          h('div', { class: 'cap' }, isoCube(st, { size, star: starOf(st), home: homeOf(st), layer: m, keep: keepB, label: 'Trước khi xoay' })),
          h('div', { class: 'arrow' }, svgArrow()),
          h('div', { class: 'cap' }, isoCube(nx, { size, star: starOf(nx), home: homeOf(nx), keep: keepA, label: last && t ? 'Về nhà' : 'Sau khi xoay' }), last && t ? h('span', {}, '🏠') : null),
        );
        if (jFocus === k) {
          active = h('div', { class: 'jcard on' },
            h('div', { class: 'jhead' }, h('span', { class: 'node' }, String(k + 1)), moveIcon(m, 34), h('b', {}, moveShort(m)), stepper()),
            h('div', { class: 'jwhy' }, why),
            stage3d,
            thumbs(64),
          );
          cards.push(active);
        } else {
          cards.push(h('button', { class: 'jcard jmini' + (k < (jFocus ?? 0) ? ' past' : ''), 'aria-label': `Lượt ${k + 1}: ${moveShort(m)}. Chạm để xem 3D`, on: { click: () => go(k) } },
            h('div', { class: 'jrow' }, h('span', { class: 'node' }, String(k + 1)), moveIcon(m, 30), h('b', {}, moveShort(m)), thumbs(52)),
            repeat ? null : h('div', { class: 'jwhy small' }, why),
          ));
        }
        st = nx;
      });
      side.append(
        h('div', { class: 'jlist' }, ...cards),
        h('div', { class: 'row' },
          h('button', { class: 'pill outline grow' + (jFocus === -1 ? ' on' : ''), on: { click: () => { jFocus = -1; render(); } } }, icon('play'), 'Xem cả đường'),
        ),
        ...actions,
      );
      requestAnimationFrame(() => active?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }));
      stopLoop();
      if (jFocus >= 0) {
        const from = applyAlg(before, u.moves.slice(0, jFocus));
        playLoop({ moves: [u.moves[jFocus]], from });
        return;
      }
      playLoop();
      return;
    }

    // Nhà của bạn ở đâu, vì sao: màu của viên khớp màu tâm (dòng đầu của thẻ Trước → Sau)
    let homeRow: HTMLElement | null = null;
    // bông hoa cúc: bước đưa lên cánh hoa thì đích là mặt vàng, chưa phải nhà
    if (t && !u.undo && step?.kind !== 'petal') {
      const hw = homeWhy(state, t);
      homeRow = h('button', { class: 'homewhy', 'aria-label': hw.text, on: { click: () => say(hw.text, true) } },
        h('span', { class: 'hwpiece' }, '⭐', ...t.map((c) => swatch(c, true))),
        h('span', { class: 'hweq', 'aria-hidden': 'true' }, '➜'),
        h('span', { class: 'hwpiece' }, '🏠', ...t.map((c) => h('span', { class: 'hwc' }, swatch(c, true), h('small', {}, 'tâm')))),
        icon('speaker'),
      );
    }
    // Trước → Sau của lượt này (tầng xoay viền tím, mũi tên trên ô)
    const reveal = () => { revealed = idx; say(why1 ? why1.text : '', true); render(); };
    side.append(
      h(
        'div',
        { class: 'card ba' + (homeRow ? ' withhome' : '') },
        homeRow,
        h('div', { class: 'cap' }, h('span', {}, 'Trước'), isoCube(before, { size: 150, star: starOf(before), home: homeOf(before), layer: u.moves.length === 1 ? u.moves[0] : undefined, keep: greyKeep(before), label: 'Rubik trước khi xoay' })),
        h('div', { class: 'arrow' }, svgArrow()),
        guessing
          ? h('button', { class: 'cap guess', 'aria-label': 'Con đoán xong rồi, chạm để xem', on: { click: reveal } }, h('span', {}, 'Sau'), h('div', { class: 'qmark' }, '?'))
          : h('div', { class: 'cap' }, h('span', {}, 'Sau'), isoCube(after, { size: 150, star: starOf(after), home: homeOf(after), keep: greyKeep(after), label: 'Rubik sau khi xoay' })),
      ),
      ...actions,
    );

    // Chặng 4: hình chấm → chữ L → đường thẳng → chữ thập, tô đậm hình đang có
    if (step.stage === 4) side.append(yellowShapes(state));
    else if (step.stage >= 5 && step.stage <= 7) side.append(llCasePics(step));

    // gợi ý Explorer sau 3 nhóm làm đúng liên tiếp (không bắt buộc)
    if (mode === 'step' && load().cleanStreak >= 3 && o.allowModes !== false) {
      side.append(
        h('button', { class: 'pill', on: { click: () => { mode = 'group'; const d = load(); d.settings.mode = 'group'; d.cleanStreak = 0; save(d); replan(); } } }, icon('feet'), 'Con giỏi lắm! Thử làm theo nhóm nhé?'),
      );
    }
    stopLoop();
    const guessingNow = guessOn && mode === 'step' && !!why1?.movesStar && revealed !== idx;
    if (guessingNow) {
      view.setState(state);
      view.setMarks(marksFor(state, step));
      view.showArrow(u.moves[0]);
      setPhase('now');
    } else if (!paused) playLoop();
    else {
      view.setState(state);
      view.setMarks(marksFor(state, step));
      view.showArrow(u.moves[0]);
    }
  }

  /**
   * Mở đầu mỗi bạn (cô dẫn): 1) mục tiêu của chặng, 2) nhà nào còn trống, 3) bạn ngôi sao nào hợp
   * với nhà đó và vì sao (màu của bạn = màu các tâm quanh nhà). Chỉ tô màu những ô liên quan.
   */
  function renderIntro(step: PlanStep) {
    stopLoop();
    const t = step.target!;
    view.setState(state);
    view.showArrow(undefined);
    phase.textContent = '';
    const home = [...homeFacelets(state, t).values()];
    const star = [...(findPiece(state, t)?.faceletOf.values() ?? [])];
    const done = stepFocus(state, { ...step, target: t }) ?? [];
    // 3D: xám hết, chỉ tâm + bạn đã về nhà + nhà trống + ngôi sao
    view.setMarks({ star, home, focus: done });
    const hw = homeWhy(state, t);
    const keepHome = (i: number) => done.includes(i) && !star.includes(i);
    const keepAll = (i: number) => done.includes(i);
    const card = (n: number, title: string, body: Element, cap: string) =>
      h('div', { class: 'icard' }, h('div', { class: 'ihead' }, h('span', { class: 'node' }, String(n)), h('b', {}, title)), body, h('small', {}, cap));
    const goal = goalImage(step.stage, 120);
    say(`Mục tiêu: ${STAGES[step.stage - 1].name}. Còn thiếu một nhà. ${hw.text} Con tìm bạn ngôi sao nhé!`);
    side.append(
      teacher(`${STAGES[step.stage - 1].name}: còn thiếu một nhà!`, `Nhà giữa tâm ${t.map((c) => COLOR_NAME_P[c]).join(' và tâm ')}, nên bạn ${t.map((c) => COLOR_NAME_P[c]).join('–')} ⭐ về được.`, false),
      h('div', { class: 'intro' },
        card(1, 'Mục tiêu', goal, STAGES[step.stage - 1].name),
        card(2, '🏠 Nhà trống', isoCube(state, { size: 130, home, keep: keepHome, label: 'Nhà còn trống' }), `giữa tâm ${t.map((c) => COLOR_NAME_P[c]).join(' và tâm ')}`),
        card(3, '⭐ Bạn hợp nhà', isoCube(state, { size: 130, star, home, keep: keepAll, label: 'Bạn ngôi sao hợp với nhà' }), `bạn ${t.map((c) => COLOR_NAME_P[c]).join('–')}`),
      ),
      h('button', { class: 'big', on: { click: () => { introDone.add(currentUnit()!.step); render(); } } }, icon('route'), 'Đi đường về nhà'),
      h('div', { class: 'card homewhy-big', role: 'img', 'aria-label': hw.text },
        h('span', { class: 'hwpiece' }, '⭐', ...t.map((c) => swatch(c))),
        h('span', { class: 'hweq', 'aria-hidden': 'true' }, '='),
        h('span', { class: 'hwpiece' }, '🏠', ...t.map((c) => h('span', { class: 'hwc' }, swatch(c), h('small', {}, 'tâm')))),
      ),
    );
  }

  function renderVerify(step: PlanStep, _after: CubeState) {
    stopLoop();
    view.setState(state);
    view.showArrow(undefined);
    view.setMarks(marksFor(state, step));
    phase.textContent = ''; // không ghi "Sau khi xoay" ở màn hỏi Giống không
    side.append(
      teacher('Rubik của con có giống hình này không?', 'Nhìn mặt trên, mặt trước và mặt bên phải nhé'),
      h('div', { class: 'card verify-iso', style: 'display:flex;justify-content:center' }, isoCube(state, { size: 200, star: step?.target ? [...(findPiece(state, step.target)?.faceletOf.values() ?? [])] : [], label: 'Rubik đúng sau bước này' })),
      h(
        'div',
        { class: 'row' },
        h('button', { class: 'big green grow', on: { click: () => { verifying = false; render(); } } }, icon('check'), 'Giống'),
        h('button', { class: 'big grow', style: 'background:#fff1f1;color:#9B1C1C;box-shadow:0 6px 0 #f2b8b8', on: { click: () => { verifying = false; lost(); } } }, icon('lost'), 'Khác'),
      ),
    );
  }

  function done() {
    const u = currentUnit();
    if (!u) return;
    if (u.undo) {
      const prev = history.pop()!;
      state = prev.state;
      idx = prev.idx;
      undoUnit = undefined;
      keepCube(state);
      log({ type: 'undo', stage: o.stage, moves: u.moves.map((m) => m.base + (m.turns === -1 ? "'" : m.turns === 2 ? '2' : '')).join(' ') });
      render();
      return;
    }
    jFocus = undefined;
    history.push({ state, idx });
    state = applyAlg(state, u.moves);
    keepCube(state);
    log({ type: 'done-unit', stage: o.stage, moves: u.moves.map((m) => m.base + (m.turns === -1 ? "'" : m.turns === 2 ? '2' : '')).join(' ') });
    idx++;
    say('Giỏi quá!');
    // kiểm tra cuối mỗi bước (Starter) / mỗi nhóm (Explorer) / cả chặng
    // Rubik ảo không cần hỏi "Giống không?" (không có Rubik thật để so)
    const needCheck = !o.demo && (u.lastOfStep || mode !== 'step');
    if (needCheck) {
      const d = load();
      d.cleanStreak++;
      save(d);
      verifying = true;
      verifyStep = steps[u.stepOf ? u.stepOf[u.stepOf.length - 1] : u.step];
    }
    render();
  }

  function undo() {
    if (undoUnit) return;
    const prev = history[history.length - 1];
    if (!prev) return;
    undoCount++;
    const u = units[prev.idx];
    undoUnit = { moves: invertAlg(u.moves), step: u.step, lastOfStep: false, undo: true };
    const d = load();
    d.cleanStreak = 0;
    save(d);
    render();
  }

  function lost() {
    stopLoop();
    lostCount++;
    const d = load();
    d.cleanStreak = 0;
    save(d);
    log({ type: 'lost', stage: o.stage, state: state.join('') });
    o.onLost(
      state,
      (actual) => {
        state = actual;
        keepCube(state);
        replan();
      },
      history.length > 0,
      () => {
        undo();
      },
      () => {
        // Thử lại bước này: hiện lại từ đầu lượt đang làm, chạy lại animation
        paused = false;
        revealed = -1;
        verifying = false;
        render();
      },
    );
  }

  function finish() {
    stopLoop();
    view.setState(state);
    view.setMarks({});
    view.showArrow(undefined);
    o.onFinish({ lost: lostCount, undos: undoCount, ms: Date.now() - t0 });
  }

  render();
  return {
    el: root,
    dispose: () => {
      stopLoop();
      view.dispose();
    },
  };
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const COLOR_NAME_P: Record<string, string> = { W: 'trắng', Y: 'vàng', R: 'đỏ', O: 'cam', G: 'xanh lá', B: 'xanh dương' };
function svgArrow() {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 56 40');
  s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  p.setAttribute('d', 'M4 20h44M34 6l14 14-14 14');
  p.setAttribute('fill', 'none');
  p.setAttribute('stroke', 'currentColor');
  p.setAttribute('stroke-width', '5');
  p.setAttribute('stroke-linecap', 'round');
  p.setAttribute('stroke-linejoin', 'round');
  s.append(p);
  return s;
}

/** Các hình trên mặt vàng ở chặng 4, tô đậm hình Rubik đang có. */
export function yellowShapes(s: CubeState) {
  const Y = s[4];
  const up = [1, 3, 5, 7].map((i) => s[i] === Y);
  const n = up.filter(Boolean).length;
  const cur = n === 4 ? 3 : n === 2 ? ((up[0] && up[3]) || (up[1] && up[2]) ? 2 : 1) : 0;
  const shapes: { name: string; cells: number[] }[] = [
    { name: 'Chấm', cells: [4] },
    { name: 'Chữ L', cells: [1, 3, 4] },
    { name: 'Đường thẳng', cells: [3, 4, 5] },
    { name: 'Chữ thập', cells: [1, 3, 4, 5, 7] },
  ];
  const box = (cells: number[], on: boolean) => {
    const sz = 16;
    const rects = Array.from({ length: 9 }, (_, i) => `<rect x="${(i % 3) * (sz + 2) + 2}" y="${Math.floor(i / 3) * (sz + 2) + 2}" width="${sz}" height="${sz}" rx="3" fill="${cells.includes(i) ? '#F7C531' : '#D5DAE3'}" stroke="#1B1F2A" stroke-width="1.5"/>`).join('');
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 58 58');
    el.setAttribute('width', on ? '64' : '52');
    el.innerHTML = rects;
    return el;
  };
  return h('div', { class: 'card shapes', role: 'img', 'aria-label': `Mặt vàng đang là hình ${shapes[cur].name}` },
    ...shapes.flatMap((sh, i) => [
      i ? h('span', { class: 'arrowsm', 'aria-hidden': 'true' }, '➜') : null,
      h('div', { class: 'shape' + (i === cur ? ' now' : i < cur ? ' done' : '') }, box(sh.cells, i === cur), h('small', {}, sh.name)),
    ]),
  );
}


/** Hình nhận dạng trường hợp ở bước 5–7 (theo tài liệu của anh Cường): nhìn từ trên xuống, mặt trước ở dưới hình. */
export function llCasePics(step: Pick<PlanStep, "stage" | "say">) {
  const sz = 16;
  const grid = (fill: (i: number) => string, extra = '') => {
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    el.setAttribute('viewBox', '0 0 86 86');
    el.setAttribute('width', '76');
    const cells = Array.from({ length: 9 }, (_, i) => `<rect x="${(i % 3) * (sz + 2) + 16}" y="${Math.floor(i / 3) * (sz + 2) + 16}" width="${sz}" height="${sz}" rx="3" fill="${fill(i)}" stroke="#1B1F2A" stroke-width="1.5"/>`).join('');
    el.innerHTML = cells + extra;
    return el;
  };
  const Y = '#F7C531', G = '#D5DAE3';
  const bar = (side: 'b' | 'l' | 'r' | 'f', ok: boolean) => {
    const c = ok ? '#2BB673' : '#AEB6C5';
    const pos = { b: [34, 4, 18, 8], f: [34, 74, 18, 8], l: [4, 34, 8, 18], r: [74, 34, 8, 18] }[side];
    return `<rect x="${pos[0]}" y="${pos[1]}" width="${pos[2]}" height="${pos[3]}" rx="3" fill="${c}"/>`;
  };
  const cross = (i: number) => ([1, 3, 4, 5, 7].includes(i) ? Y : G);
  const pics: { name: string; el: Element; now: boolean }[] = [];
  if (step.stage === 5) {
    const adj = /sau và (bên )?phải/.test(step.say), opp = /đối nhau/.test(step.say);
    pics.push({ name: '2 cánh kề nhau: để ở sau và phải', el: grid(cross, bar('b', true) + bar('r', true) + bar('l', false) + bar('f', false)), now: adj });
    pics.push({ name: '2 cánh đối nhau: đọc 1 lần rồi nhìn lại', el: grid(cross, bar('l', true) + bar('r', true) + bar('b', false) + bar('f', false)), now: opp });
  } else if (step.stage === 6) {
    const ring = '<circle cx="66" cy="66" r="11" fill="none" stroke="#2BB673" stroke-width="3"/>';
    const arrows = '<path d="M24 20 Q43 6 62 20 M62 20 l-6 -2 M62 20 l-2 6" fill="none" stroke="#D35400" stroke-width="2.5" stroke-linecap="round"/><path d="M20 62 Q8 43 20 24" fill="none" stroke="#D35400" stroke-width="2.5" stroke-linecap="round"/>';
    pics.push({ name: 'Góc đúng nhà ở trên, bên phải, phía trước: đứng yên', el: grid((i) => (i === 8 ? '#2BB673' : cross(i)), ring + arrows), now: true });
  } else if (step.stage === 7) {
    pics.push({ name: 'Góc cần quay nằm ở trên, bên phải, phía trước', el: grid((i) => (i === 8 ? '#D35400' : [1, 3, 4, 5, 7].includes(i) ? Y : G)), now: true });
    pics.push({ name: 'Hai tầng dưới trông như hỏng là bình thường, đừng dừng lại', el: h('span', { class: 'tipemoji xl', 'aria-hidden': 'true' }, '😌'), now: false });
  }
  const box = h('div', { class: 'card shapes', role: 'img', 'aria-label': pics.map((p) => p.name).join('. ') },
    ...pics.map((p) => h('div', { class: 'shape' + (p.now ? ' now' : '') }, p.el, h('small', {}, p.name))));
  explainOnTap(box, () => pics.map((p) => p.name).join('. '));
  return box;
}
