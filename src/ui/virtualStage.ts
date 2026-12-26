/**
 * Rubik ảo 7 tầng (anh Cường 24/12): 7 ô bài tập mở một khối ảo đã xong sẵn các tầng trước, bé tự xoay tầng của bài.
 * Màn chơi giống Bài tập tuỳ biến (đường đi có đánh dấu thần chú, ký hiệu, 💡 Mẹo, Gợi ý, Cô làm mẫu),
 * thêm nút KIỂM TRA giữa chừng và nhật ký từng lần chơi.
 */
import { PIECES, applyMove, centerColor, type Color, type CubeState, type Move, type Vec3 } from '../core/cube';
import { easiestHome, stagePieces, targetPath } from '../core/virtualTarget';
import { homeFacelets, pieceHome, planStage, whiteOf, type StageId } from '../core/solver';
import { makeStageStart } from '../core/spellPractice';
import { checkStage } from '../core/virtualCheck';
import { quarter, spellTags } from '../core/customLL';
import { moveCode, moveShort, moveSpoken } from '../core/moveText';
import { PAD_MOVES } from '../core/layers';
import { COLOR_NAME } from '../core/validate';
import { CubeView } from '../three/CubeView';
import { load, logVirt, type VirtEntry } from '../store';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { pieceIcon, teacher, topBar } from './components';
import { moveIcon } from './pad';
import { cubeTurnIcon } from './spellPractice';
import { OFF_SAY, detour, isPractice, restartBtn, stageExtras, unitNow, unitRow, type SpellTag } from './custom';
import { isoCube } from './iso';
import { holdBadge } from './components';
import { meoFor, yWhy } from './meo';
import { SIGNS, signCard, signList, signNow } from './signs';
import { show, type Screen } from './router';

export const STAGE7_NAME: Record<number, string> = {
  1: 'Tạo chữ thập trắng', 2: 'Hoàn thành mặt trắng', 3: 'Hoàn thành tầng giữa', 4: 'Tạo chữ thập vàng',
  5: 'Ghép màu các cánh vàng', 6: 'Góc vàng về chỗ', 7: 'Xoay góc vàng',
};
const STAGE_SAY: Record<number, string> = {
  1: 'Rubik ảo: tạo chữ thập trắng.', 2: 'Rubik ảo: hoàn thành mặt trắng.', 3: 'Rubik ảo: hoàn thành tầng giữa.', 4: 'Rubik ảo: tạo chữ thập vàng.',
  5: 'Rubik ảo: ghép màu các cánh vàng.', 6: 'Rubik ảo: đưa góc vàng về chỗ.', 7: 'Rubik ảo: xoay góc vàng.',
};
const FLIP: Move = { base: 'z', turns: 2 } as Move;
const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');
const sameSet = (a: Color[], b: Color[]) => a.length === b.length && a.every((c) => b.includes(c));
const HOME_SAY = 'Con chọn một nhà còn trống nhé. Chưa biết chọn nhà nào thì bấm Gợi ý.';
const STAR_SAY = 'Giờ con tìm ngôi sao: chạm vào viên có đủ màu của nhà trên khối. Kéo khối để xem các mặt phía sau.';

/**
 * init: khối bé vừa xong ở bài trước (anh Cường 25/12: "một vòng luyện tập từ bài 1, nếu không bấm xáo lại thì lên bài tiếp
 * giữ nguyên trạng thái màu bài trước"). Không có init (vào thẳng từ menu) thì tạo khối đã xong sẵn các tầng trước.
 * onNext nhận khối hiện tại để bài sau đi tiếp đúng khối đó.
 */
export function virtualStageScreen(stage: StageId, onBack: () => void, onAgain: () => void, onNext?: (cube: CubeState) => void, goalPic?: () => Node, init?: CubeState): Screen {
  const start = init ?? makeStageStart(stage);
  let cube: CubeState = start;
  let history: CubeState[] = [];
  let made: Move[] = [];
  let busy = false;
  let hint: Move | undefined;
  let meoOpen = false;
  let check: { title: string; lines: string[]; sign?: (typeof SIGNS)[number][number] } | undefined;
  let logged = false;
  // tầng 1–3: bé chọn nhà còn trống, tìm ngôi sao rồi mới đưa về nhà (anh Cường 24/12)
  const picking = stage <= 3;
  const W = whiteOf(start);
  let phase: 'home' | 'star' | 'go' = picking ? 'home' : 'go';
  let target: Color[] | undefined;
  let suggest: Color[] | undefined;
  let starHint = false;
  let tap: { ok: boolean; cols: Color[]; msg: string } | undefined;
  let lastY = '';
  let kept: Color[][] = [];
  const stats = { t: Date.now(), hints: 0, checks: 0, demos: 0, undos: 0 };
  const name = STAGE7_NAME[stage];
  const goal = (s: CubeState) => checkStage(stage, s).finished;
  const root = h('div', { class: 'screen play customp virt' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, cube);
  view.autoTurn = false;
  view.setFit(2.7);

  // Giữ kế hoạch đã tính; bé xoay lệch thì quay ngược về chỗ lệch (giữa thần chú các tầng dưới tạm rời nhà).
  let plan: { keys: string[]; moves: Move[]; says: string[] } = { keys: [], moves: [], says: [] };
  const TARGET_SAY = 'Đưa ngôi sao về nhà theo mẹo của tầng.';
  const fresh = (s: CubeState): { moves: Move[]; says: string[] } => {
    if (picking) {
      if (phase !== 'go' || !target) return { moves: [], says: [] };
      try {
        const ms = quarter(targetPath(stage, s, target, W));
        return { moves: ms, says: ms.map(() => TARGET_SAY) };
      } catch { return { moves: [], says: [] }; }
    }
    try {
      const p = planStage(stage, s, 'basic');
      const moves: Move[] = [], says: string[] = [];
      for (const st of p.steps) for (const m of quarter(st.moves)) { moves.push(m); says.push(st.say); }
      return { moves, says };
    } catch { return { moves: [], says: [] }; }
  };
  const setPlan = (p: { moves: Move[]; says: string[] }) => {
    const keys: string[] = [];
    let t = cube;
    for (const m of p.moves) { keys.push(t.join('')); t = applyMove(t, m); }
    plan = { keys, ...p };
  };
  const onPlan = () => plan.keys.lastIndexOf(cube.join(''));
  const pathNow = (): { moves: Move[]; says: string[] } => {
    const i = onPlan();
    if (i >= 0) return { moves: plan.moves.slice(i), says: plan.says.slice(i) };
    if (picking && phase !== 'go') return { moves: [], says: [] };
    // tầng 2–3 đang chọn viên: lệch giữa thần chú thì quay ngược về chỗ lệch trước
    const d0 = picking && stage > 1 ? detour(plan.keys, history, made) : undefined;
    const f = d0 ? { moves: [], says: [] } : fresh(cube);
    const d = d0 ?? (f.moves.length ? undefined : detour(plan.keys, history, made));
    setPlan(d ? { moves: [...d.back, ...plan.moves.slice(d.j)], says: [...d.back.map(() => OFF_SAY), ...plan.says.slice(d.j)] } : f);
    return { moves: plan.moves, says: plan.says };
  };

  const record = (result: VirtEntry['result']) => {
    if (logged || (!history.length && result === 'quit')) return;
    logged = true;
    logVirt({ t: stats.t, stage, result, moves: history.length, ms: Date.now() - stats.t, hints: stats.hints, checks: stats.checks, demos: stats.demos, undos: stats.undos });
  };

  async function turn(m: Move, demo = false) {
    if (busy || goal(cube)) return;
    busy = true;
    hint = undefined;
    check = undefined;
    if (demo) stats.demos++;
    say(moveSpoken(m));
    view.showArrow(m);
    await view.animateMove(m, 650);
    history.push(cube);
    made.push(m);
    cube = applyMove(cube, m);
    busy = false;
    tap = undefined;
    if (goal(cube)) { record('done'); say('Giỏi quá! Xong tầng này rồi!', true); }
    else if (picking && phase === 'go' && target && pieceHome(cube, target) && checkStage(stage, cube).prevOk && kept.every((p) => pieceHome(cube, p))) {
      say(`Giỏi quá! Viên ${names(target)} về nhà rồi!`, true);
      say('Con chọn nhà tiếp theo nhé.');
      phase = 'home'; target = undefined; suggest = undefined; plan = { keys: [], moves: [], says: [] };
    }
    render();
  }

  function chooseHome(cs: Color[]) {
    target = cs; kept = stagePieces(stage, cube).filter((p) => pieceHome(cube, p)); phase = 'star'; suggest = undefined; starHint = false; tap = undefined; check = undefined;
    view.onPick = onStarPick;
    say(`Nhà của viên ${names(cs)}: chỗ nằm giữa tâm ${cs.map((c) => COLOR_NAME[c]).join(' và tâm ')}.`, true);
    say(STAR_SAY);
    render();
  }
  function startGo() {
    phase = 'go'; view.onPick = undefined; tap = undefined; starHint = false;
    plan = { keys: [], moves: [], says: [] };
    render();
    const p = pathNow();
    say(`Đưa viên ${names(target!)} về nhà. Có ${p.moves.length} lượt.`);
  }
  /** Bé chạm một ô trên khối: viên đó có hợp nhà không, vì sao. */
  function onStarPick(f: number) {
    if (phase !== 'star' || !target || busy) return;
    const want = target;
    const need = want.map((c) => COLOR_NAME[c]).join(' và ');
    const pc = PIECES.find((p) => p.facelets.includes(f));
    let cols: Color[] = [];
    let ok = false;
    let msg: string;
    if (!pc || pc.facelets.length === 1) msg = `Đây là ô tâm ${COLOR_NAME[cube[f]]}. Tâm không bao giờ đi đâu, tâm chỉ cho biết nhà. Ngôi sao là viên ${want.length === 2 ? 'cạnh có 2' : 'góc có 3'} màu.`;
    else {
      cols = pc.facelets.map((i) => cube[i]);
      const nm = cols.map((c) => COLOR_NAME[c]).join(', ');
      if (cols.length !== want.length) msg = `Đây là viên ${cols.length === 3 ? 'góc có 3 màu' : 'cạnh có 2 màu'}: ${nm}. Nhà này là nhà ${want.length === 2 ? 'cạnh, cần viên 2 màu' : 'góc, cần viên 3 màu'}.`;
      else if (sameSet(cols, want)) { ok = true; msg = `Đúng ngôi sao rồi! Viên này có đủ ${need}.`; }
      else if (stagePieces(stage, cube).some((p) => sameSet(p, cols)) && pieceHome(cube, cols)) msg = `Viên ${nm} đã về nhà của nó rồi. Nhà này cần ${need}.`;
      else msg = `Viên này có màu ${nm}, thiếu màu ${want.filter((c) => !cols.includes(c)).map((c) => COLOR_NAME[c]).join(' và ')}. Nhà cần ${need}.`;
    }
    tap = { ok, cols, msg };
    say(msg, true);
    if (ok) { render(); setTimeout(() => { if (phase === 'star' && target === want) startGo(); }, 1600); return; }
    render();
  }

  function doCheck() {
    stats.checks++;
    const c = checkStage(stage, cube);
    if (picking && phase !== 'go' && !c.finished) {
      const lines = [`✅ Tầng này đã xong ${c.home.length}/4.`];
      const t = !c.prevOk ? 'Tầng trước đang bị xê dịch. Con bấm Hoàn tác để quay lại chỗ còn đúng.' : phase === 'home' ? HOME_SAY : STAR_SAY;
      lines.push((c.prevOk ? '👉 ' : '⚠️ ') + t);
      check = { title: '🔍 Cô kiểm tra', lines };
      say(`Tầng này đã xong ${c.home.length} trên 4.`, true); say(t);
      render(); return;
    }
    pathNow();
    const j = onPlan();
    // đang trên đường "quay ngược về chỗ lệch" thì coi như lệch đường
    const i = j >= 0 && plan.says[j] === OFF_SAY ? -1 : j;
    const tags: SpellTag[] = i >= 0 ? spellTags(plan.moves) : [];
    const inSpell = i >= 0 && !!tags[i] && tags[i]!.i > 0;
    const lines: string[] = [`✅ Tầng này đã xong ${c.home.length}/4.`];
    const sayL: string[] = [`Tầng này đã xong ${c.home.length} trên 4.`];
    if (c.finished) { check = { title: '🎉 Xong tầng này rồi!', lines: [] }; say('Xong tầng này rồi!', true); render(); return; }
    if (!c.prevOk) {
      const t = inSpell ? 'Con đang giữa thần chú. Tầng trước tạm rời nhà là bình thường, làm tiếp cho hết thần chú nhé.'
        : i >= 0 ? 'Tầng trước đang tạm rời nhà nhưng con vẫn đi đúng đường cô tính. Làm tiếp nhé.'
        : 'Tầng trước đang bị xê dịch. Con bấm Hoàn tác để quay lại chỗ còn đúng, hoặc bấm Gợi ý.';
      lines.push((inSpell || i >= 0 ? '🙂 ' : '⚠️ ') + t); sayL.push(t);
    } else if (i >= 0) {
      const t = 'Con đang đi đúng đường.'; lines.push('👍 ' + t); sayL.push(t);
    } else {
      const t = 'Con đi đường khác cô, không sao, các tầng trước vẫn giữ nguyên.'; lines.push('👍 ' + t); sayL.push(t);
    }
    const next = pathNow().says[0];
    if (next) { lines.push('👉 Tiếp theo: ' + next); sayL.push(next); }
    const sn = signNow(stage, cube);
    check = { title: '🔍 Cô kiểm tra', lines, sign: SIGNS[stage].find((x) => x.id === sn) };
    say(sayL[0], true);
    sayL.slice(1).forEach((x) => say(x));
    render();
  }

  function render() {
    clear(root);
    root.classList.toggle('picking-star', phase === 'star');
    const done = goal(cube);
    const { moves: path, says } = done ? { moves: [], says: [] } : pathNow();
    const idx = plan.moves.length - path.length;
    const tags: SpellTag[] = path.length ? spellTags(plan.moves).slice(idx) : [];
    view.setState(cube);
    const hf = (cs: Color[]) => [...homeFacelets(cube, cs).values()];
    const starF = (cs: Color[]) => PIECES.find((p) => p.facelets.length === cs.length && sameSet(p.facelets.map((i) => cube[i]), cs))!.facelets;
    view.setMarks(picking && target && !done ? { home: hf(target), star: phase === 'go' || starHint ? starF(target) : tap && tap.cols.length && !tap.ok ? undefined : tap?.ok ? starF(target) : undefined } : picking && phase === 'home' && suggest && !done ? { home: hf(suggest) } : {});
    view.showArrow(busy ? undefined : hint ?? (isPractice() ? undefined : path[0]));
    const un = done || !path.length ? undefined : unitNow(plan.moves, idx, cube);
    // lượt tiếp theo là quay cả khối: cô nói vì sao (anh Cường 24/12)
    const yw = done || busy ? undefined : yWhy(path[0], stage);
    const yKey = yw ? `${idx}@${plan.keys[0]}` : '';
    if (yw && yKey !== lastY) { lastY = yKey; yw.forEach((x) => say(x)); }
    const goalCard = picking && target && !done
      ? h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Đưa viên ${names(target)} về nhà` },
          h('span', { class: 'gpart' }, icon('star'), pieceIcon(target, 40, phase === 'go' ? 'piece' : 'unknown')), h('span', { class: 'eq' }, '➜'), h('span', { class: 'gpart' }, pieceIcon(target, 40, 'home')))
      : h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Mục tiêu: ${name}` }, goalPic ? goalPic() : h('b', {}, name));
    const left = picking ? stagePieces(stage, cube).filter((p) => !pieceHome(cube, p)) : [];
    const homeRow = h('div', { class: 'homepick', role: 'group', 'aria-label': 'Chọn nhà còn trống' },
      ...stagePieces(stage, cube).map((cs) => {
        const at = pieceHome(cube, cs);
        return h('button', {
          class: 'hpbtn' + (at ? ' on' : '') + (suggest && suggest.join() === cs.join() ? ' hint' : '') + (target && target.join() === cs.join() ? ' sel' : ''),
          'aria-label': at ? `Viên ${names(cs)} đã về nhà` : `Nhà của viên ${names(cs)}`, disabled: at || busy ? true : undefined,
          on: { click: () => chooseHome(cs) },
        }, at ? pieceIcon(cs, 38) : pieceIcon(cs, 38, 'home'), h('small', {}, at ? '✓' : names(cs)));
      }));
    // chọn sao bằng nút (anh Cường 25/12: "cần nút chọn nhà và chọn sao thủ công"): mỗi viên cùng loại chưa về nhà là một nút, ghi chỗ nằm
    const posName = (p: Vec3) => {
      const row = p[1] === 1 ? 'Hàng trên' : p[1] === 0 ? 'Hàng giữa' : 'Hàng dưới';
      const side = [p[2] === 1 ? 'trước' : p[2] === -1 ? 'sau' : '', p[0] === -1 ? 'trái' : p[0] === 1 ? 'phải' : ''].filter(Boolean).join('-');
      return `${row}, ${side}`;
    };
    const starCands = picking && phase === 'star' && target
      ? PIECES.filter((pc) => pc.facelets.length === target!.length).map((pc) => ({ pc, cols: pc.facelets.map((i) => cube[i]) }))
          .filter(({ cols }) => sameSet(cols, target!) || !pieceHome(cube, cols))
          .sort((a, b) => b.pc.pos[1] - a.pc.pos[1] || b.pc.pos[2] - a.pc.pos[2] || a.pc.pos[0] - b.pc.pos[0])
      : [];
    const starRow = h('div', { class: 'homepick starpick', role: 'group', 'aria-label': 'Chọn ngôi sao' },
      ...starCands.map(({ pc, cols }) => h('button', {
        class: 'hpbtn' + (tap && tap.cols.length && sameSet(tap.cols, cols) ? (tap.ok ? ' sel' : ' bad') : '') + (starHint && sameSet(cols, target!) ? ' hint' : ''),
        'aria-label': `Viên ở ${posName(pc.pos)}: ${names(cols)}`, disabled: busy ? true : undefined,
        on: { click: () => onStarPick(pc.facelets[0]) },
      }, pieceIcon(cols, 34), h('small', {}, posName(pc.pos)))));
    const pickTeacher = () => phase === 'home'
      ? teacher('🏠 Chọn nhà', `Còn ${left.length} nhà trống. Con chọn một nhà, rồi tìm ngôi sao hợp nhà đó.`, false)
      : tap ? teacher(tap.ok ? '⭐ Đúng ngôi sao rồi!' : 'Chưa phải ngôi sao', tap.msg, false, {
          cls: tap.ok ? 'ok' : 'bad', replay: () => say(tap!.msg, true),
          pic: h('span', { class: 'tapcmp' }, tap.cols.length ? pieceIcon(tap.cols, 34) : h('b', {}, 'Tâm'), h('b', {}, tap.ok ? '=' : '≠'), pieceIcon(target!, 34, 'home')),
        })
      : teacher('⭐ Tìm ngôi sao', `Tìm viên có màu ${names(target!)}: chạm vào nó trên khối, hoặc bấm nút có viên đó ở dưới. Kéo khối để xem phía sau.`, false);
    // lượt tiếp theo là quay cả khối: hình, việc cần làm và vì sao nằm trong ô của cô, không đè lên khối (anh Cường 26/12)
    const yTeacher = (y: string[]) => {
      const [what, sees] = y[0].split(': ');
      return teacher(what, h('span', {}, h('span', { class: 'wide' }, `${sees[0].toUpperCase()}${sees.slice(1)} `), y[1], h('span', { class: 'wide' }, ` ${y[2]}`)), false, {
        cls: 'y', pic: cubeTurnIcon(path[0]), replay: () => y.forEach((x, k) => say(x, k === 0)),
      });
    };
    root.append(
      topBar(h('span', {}, h('span', { class: 'tpre' }, 'Rubik ảo: '), name), () => { record('quit'); onBack(); }, ...(history.length ? restartBtn(() => { record('quit'); show(virtualStageScreen(stage, onBack, onAgain, onNext, goalPic, start)); }) : [])),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik 3D' }, gl, goalCard,
          picking && phase === 'go' && target && !done ? h('button', { class: 'rehome', 'aria-label': 'Chọn nhà khác', disabled: busy ? true : undefined, on: { click: () => { phase = 'home'; target = undefined; tap = undefined; hint = undefined; plan = { keys: [], moves: [], says: [] }; view.onPick = undefined; say(HOME_SAY, true); render(); } } }, '🏠 ', h('span', { class: 'wide' }, 'Chọn nhà khác'), h('span', { class: 'narrow' }, 'Đổi nhà')) : null, h('div', { class: 'holdmini' }, holdBadge(centerColor(cube, 'U'), centerColor(cube, 'F'), centerColor(cube, 'R'), 'Cầm')),
          ...stageExtras(tags[0], () => meoFor(stage), meoOpen, () => { meoOpen = !meoOpen; check = undefined; render(); }, () => signList(stage, signNow(stage, cube))),
          path[0] && path[0].base === 'z' ? h('button', { 'data-move': 'z2', class: 'flipbtn' + (hint && hint.base === 'z' ? ' hint' : ''), disabled: busy ? true : undefined, on: { click: () => turn(FLIP) } }, '🔄 Lật cả khối') : null,
          check ? h('div', { class: 'meopop' }, h('div', { class: 'card checkcard', on: { click: () => { check = undefined; render(); } } }, h('b', {}, check.title), ...check.lines.map((l) => h('div', {}, l)), h('small', {}, 'Chạm để đóng')), check.sign ? signCard(check.sign, true) : null) : null,
        ),
        h('div', { class: 'col' },
          done
            ? teacher('🎉 Xong tầng!', `${name}: xong rồi. (${history.length} lượt)`, false)
            : picking && phase !== 'go' ? pickTeacher()
            : !path.length ? teacher('Con bấm Hoàn tác nhé', 'Khối đang khác đường cô tính. Bấm Hoàn tác để quay lại.', false)
            : yw ? yTeacher(yw)
            : teacher(un?.title ?? '', `${says[0] ?? ''} Tâm ${COLOR_NAME[centerColor(cube, 'U')]} ở trên, tâm ${COLOR_NAME[centerColor(cube, 'F')]} hướng vào con.`, false),
          picking && phase === 'home' && !done ? homeRow : picking && phase === 'star' && !done ? starRow : done ? h('div', { class: 'unitrow' }) : unitRow(un, cube, (st) => isoCube(st, { size: 62, star: picking && target ? [...(PIECES.find((p) => p.facelets.length === target!.length && sameSet(p.facelets.map((i) => st[i]), target!))?.facelets ?? [])] : undefined }), render),
          h('div', { class: 'pad cpad', role: 'group', 'aria-label': 'Các lượt xoay' },
            ...[...PAD_MOVES.filter((m) => m.base !== 'B'), { base: 'y', turns: 1 } as Move, { base: 'y', turns: -1 } as Move].map((m) => h('button', {
              'data-move': m.base + (m.turns < 0 ? "'" : m.turns === 2 ? '2' : ''), class: 'padbtn' + (hint && hint.base === m.base && hint.turns === m.turns ? ' hint' : ''),
              'aria-label': moveShort(m), disabled: done || busy ? true : undefined, on: { click: () => turn(m) },
            }, m.base === 'y' ? cubeTurnIcon(m) : moveIcon(m), h('span', { class: 'padlbl' }, m.base === 'y' ? (m.turns === 1 ? 'Cả khối ←' : 'Cả khối →') : moveShort(m)), h('b', { class: 'padcode' }, moveCode(m))))),
          done
            ? h('div', { class: 'row' },
                h('button', { class: 'tool grow', on: { click: () => onBack() } }, icon('undo'), h('span', { class: 'padlbl' }, 'Về Bài tập')),
                h('button', { class: 'tool grow', on: { click: onAgain } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '🔀'), h('span', { class: 'padlbl' }, 'Xáo khối mới')),
                onNext ? h('button', { class: 'tool grow hot', on: { click: () => onNext(cube) } }, icon('play'), h('span', { class: 'padlbl' }, 'Tầng tiếp')) : null,
              )
            : picking && phase !== 'go'
            ? h('div', { class: 'row' },
                h('button', { class: 'tool grow', disabled: busy ? true : undefined, on: { click: () => {
                  if (phase === 'star') { phase = 'home'; target = undefined; tap = undefined; view.onPick = undefined; say(HOME_SAY, true); render(); return; }
                  if (history.length) { cube = history.pop()!; made.pop(); stats.undos++; check = undefined; render(); }
                } } }, icon('undo'), h('span', { class: 'padlbl' }, phase === 'star' ? 'Đổi nhà' : 'Hoàn tác')),
                h('button', { class: 'tool grow', disabled: busy ? true : undefined, on: { click: () => {
                  stats.hints++;
                  if (phase === 'home') { suggest = easiestHome(stage, cube, W); render(); if (suggest) say(`Cô gợi ý nhà của viên ${names(suggest)}: ngôi sao của nhà này gần nhà nhất.`, true); }
                  else { starHint = true; render(); say('Ngôi sao đang sáng trên khối. Con chạm vào nó nhé.', true); }
                } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
                h('button', { class: 'tool grow checkbtn', disabled: busy ? true : undefined, on: { click: doCheck } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '🔍'), h('span', { class: 'padlbl' }, 'KIỂM TRA')),
                h('button', { class: 'tool grow', disabled: busy ? true : undefined, on: { click: () => {
                  stats.demos++;
                  if (phase === 'home') { const e = easiestHome(stage, cube, W); if (e) chooseHome(e); }
                  else { tap = { ok: true, cols: target!, msg: `Ngôi sao là viên ${names(target!)}.` }; say(tap.msg, true); startGo(); }
                } } }, icon('play'), h('span', { class: 'padlbl' }, phase === 'home' ? 'Cô chọn nhà' : 'Cô chỉ sao')),
              )
            : h('div', { class: 'row' },
                h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; made.pop(); stats.undos++; hint = undefined; check = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
                h('button', { class: 'tool grow', disabled: busy || !path.length ? true : undefined, on: { click: () => { stats.hints++; hint = path[0]; render(); say(`Thử nút có viền cam: ${moveSpoken(path[0])}`, true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
                h('button', { class: 'tool grow checkbtn', disabled: busy ? true : undefined, on: { click: doCheck } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '🔍'), h('span', { class: 'padlbl' }, 'KIỂM TRA')),
                h('button', { class: 'tool grow', disabled: busy || !path.length ? true : undefined, on: { click: () => turn(path[0], true) } }, icon('play'), h('span', { class: 'padlbl' }, 'Cô làm mẫu')),
              ),
        ),
      ),
    );
  }
  render();
  say(STAGE_SAY[stage], true);
  if (picking) say(HOME_SAY);
  else { const first = pathNow().says[0]; if (first) say(first); }
  return { el: root, dispose: () => { record('quit'); view.dispose(); } };
}

/** Nhật ký các lần chơi Rubik ảo. */
export function virtualLogScreen(onBack: () => void): Screen {
  const list = [...(load().virtLog ?? [])].reverse();
  const fmt = (t: number) => { const d = new Date(t); const p = (n: number) => String(n).padStart(2, '0'); return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`; };
  const dur = (ms: number) => { const s = Math.round(ms / 1000); return s < 60 ? `${s} giây` : `${Math.floor(s / 60)} phút ${s % 60} giây`; };
  const done = list.filter((e) => e.result === 'done').length;
  return {
    el: h('div', { class: 'screen' },
      topBar('Nhật ký Rubik ảo', onBack),
      h('div', { class: 'col scroll' },
        teacher(list.length ? `${list.length} lần chơi, xong ${done} lần` : 'Chưa có lần chơi nào', list.length ? 'Mới nhất ở trên. Gợi ý, Kiểm tra, Cô làm mẫu càng ít là con càng tự làm được.' : 'Con chọn một trong 7 bài Rubik ảo để chơi nhé.', false),
        ...list.map((e) => h('div', { class: 'card vlog' + (e.result === 'done' ? ' ok' : '') },
          h('div', { class: 'vlhead' }, h('b', {}, `${e.result === 'done' ? '✅' : '⏸️'} Bài ${e.stage}: ${STAGE7_NAME[e.stage]}`), h('small', {}, fmt(e.t))),
          h('div', { class: 'vlstats' },
            h('span', {}, `🔄 ${e.moves} lượt`), h('span', {}, `⏱️ ${dur(e.ms)}`), h('span', {}, `💡 ${e.hints}`), h('span', {}, `🔍 ${e.checks}`), h('span', {}, `▶ ${e.demos}`), h('span', {}, `↩ ${e.undos}`)),
          h('small', {}, e.result === 'done' ? 'Xong tầng' : 'Bỏ dở'),
        )),
      ),
    ),
  };
}
