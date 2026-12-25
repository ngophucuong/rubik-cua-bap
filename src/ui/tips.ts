/**
 * Mẹo Rubik: các bài ngắn về cách nghĩ nền tảng, mỗi bài là vài cảnh trên Rubik ảo (hình + giọng + chữ),
 * cô làm mẫu rồi bé tự thử. Xếp từ dễ đến khó.
 */
import { PIECES, applyAlg, applyMove, findPiece, parseAlg, solvedState, statesEqual, type Color, type CubeState, type Move } from '../core/cube';
import { crossEdgePaths, crossEdges, homeFacelets, pieceHome } from '../core/solver';
import { flippedCase, leaveBackCase, waitingLayerCase, WG, WGR } from '../core/tips';
import { reviewMoves } from '../core/virtual';
import { COLOR_NAME } from '../core/validate';
import { CubeView } from '../three/CubeView';
import { load, save } from '../store';
import { say } from '../voice';
import { celebrate, colorToggle, pieceIcon, teacher, topBar } from './components';
import { h, clear } from './dom';
import { icon } from './icons';
import { movePad, moveSpoken } from './pad';
import { show, type Screen } from './router';
import { virtualHomeScreen } from './virtualHome';
import { memoBagScreen, memoCard, memoChip } from './memos';
import { layerPracticeScreen } from './layerPractice';

const CENTERS = [4, 13, 22, 31, 40, 49];
/** Thần chú số 1 (tài liệu của anh Cường) và lượt hô của trò Cô bảo */
const SPELL1 = "R U R' U'";
const COBAO = "R U L' U' F R' D F'";
const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join(' – ');
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Scene {
  text: string;
  state: CubeState;
  star?: Color[];
  homeOf?: Color[];
  keep?: Color[][];
  /** tô đủ màu (không xám) */
  full?: boolean;
  demo?: Move[];
  /** lời cô cho từng lượt mẫu */
  note?: (i: number, before: CubeState, after: CubeState) => string;
}
type Try =
  | { kind: 'rule'; text: string; start: CubeState; star?: Color[]; full?: boolean; need: number; check: (prev: CubeState, next: CubeState, start: CubeState, n: number) => { ok: boolean; msg: string; step?: boolean }; hint?: (n: number) => Move | undefined }
  | { kind: 'virtual'; start: CubeState; target: Color[] }
  | { kind: 'tap'; text: string; start: CubeState; need: number; judge: (facelet: number, s: CubeState) => { ok: boolean; msg: string; key?: string } };
interface Tip { id: string; emoji: string; title: string; scenes: () => Scene[]; tryIt: () => Try }

const sameSpot = (a: CubeState, b: CubeState, p: Color[]) => {
  const x = findPiece(a, p)!.faceletOf, y = findPiece(b, p)!.faceletOf;
  return p.every((c) => x.get(c) === y.get(c));
};

export const TIPS: Tip[] = [
  {
    id: 'cobao', emoji: '🗣️', title: 'Cô bảo',
    scenes: () => {
      const s = solvedState();
      const demo = parseAlg("R U' F");
      return [
        { text: 'Trò chơi Cô bảo: cô hô tên lượt, con bấm đúng nút đó và xoay Rubik thật theo.', state: s, full: true, demo, note: (i) => `Cô bảo: ${moveSpoken(demo[i])}!` },
      ];
    },
    tryIt: () => {
      const seq = parseAlg(COBAO);
      return {
        kind: 'rule', text: `Cô bảo: ${moveSpoken(seq[0])}!`, start: solvedState(), full: true, need: seq.length,
        check: (a, b, _st, n) => {
          const want = seq[n - 1];
          if (!statesEqual(applyMove(a, want), b)) return { ok: false, msg: `Chưa đúng rồi. Bấm Hoàn tác nhé. Cô bảo: ${moveSpoken(want)}!` };
          return { ok: true, msg: n < seq.length ? `Đúng! Cô bảo: ${moveSpoken(seq[n])}!` : 'Đúng hết rồi! Con giỏi quá!' };
        },
      };
    },
  },
  {
    id: 'aothuat', emoji: '🪄', title: 'Ảo thuật 6 lần',
    scenes: () => {
      const s = solvedState();
      const spell = parseAlg(SPELL1);
      return [
        { text: 'Thần chú số 1: Lên – Trái – Xuống – Phải. Đây là thần chú quan trọng nhất.', state: s, full: true, demo: spell, note: (i) => moveSpoken(spell[i]) },
        { text: 'Làm thần chú 6 lần liền nhau, Rubik về y như lúc đầu. Như ảo thuật!', state: s, full: true, demo: Array.from({ length: 6 }, () => spell).flat(), note: (i) => `Lần ${Math.floor(i / 4) + 1}${i === 23 ? ': về như cũ!' : ''}` },
      ];
    },
    tryIt: () => {
      const spell = parseAlg(SPELL1);
      return {
        kind: 'rule', text: 'Con đọc thần chú số 1 sáu lần nhé: Lên – Trái – Xuống – Phải.', start: solvedState(), full: true, need: 6,
        hint: (n) => spell[n % 4],
        check: (a, b, st, n) => {
          const want = spell[(n - 1) % 4];
          if (!statesEqual(applyMove(a, want), b)) return { ok: false, msg: `Chưa đúng. Lượt cần làm là ${moveSpoken(want)}. Bấm Hoàn tác rồi thử lại nhé!` };
          if (n % 4 !== 0) return { ok: true, step: true, msg: `Đúng! Tiếp theo: ${moveSpoken(spell[n % 4])}.` };
          const k = n / 4;
          if (statesEqual(b, st)) return { ok: true, msg: 'Về y như lúc đầu! Ảo thuật thành công!' };
          return { ok: true, msg: `Xong lần ${k}! Còn ${6 - k} lần nữa.` };
        },
      };
    },
  },
  {
    id: 'tam', emoji: '🎯', title: 'Tâm không đổi chỗ',
    scenes: () => {
      const s = solvedState();
      const demo = parseAlg("R U F' L D B'");
      return [
        { text: 'Rubik có 6 ô tâm: ô ở giữa mỗi mặt.', state: s },
        { text: 'Xem nè: xoay mặt nào, tâm cũng đứng yên!', state: s, demo, note: () => 'Tâm vẫn ở chỗ cũ' },
        { text: 'Tâm đứng yên nên tâm cho biết nhà: nhà trắng–đỏ luôn ở giữa tâm trắng và tâm đỏ.', state: applyAlg(s, demo), homeOf: ['W', 'R'] },
      ];
    },
    tryIt: () => ({
      kind: 'tap', text: 'Chạm vào 3 ô tâm trên Rubik nhé.', start: applyAlg(solvedState(), "R U F' D"), need: 3,
      judge: (f, s) => {
        if (f % 9 === 4) return { ok: true, key: String(f), msg: `Đúng! Ô tâm ${COLOR_NAME[s[f]]}.` };
        const pc = PIECES.find((p) => p.facelets.includes(f))!;
        return { ok: false, msg: `Đây là viên ${pc.kind === 'edge' ? 'cạnh' : 'góc'}, nó đi được. Tâm là ô ở giữa mặt.` };
      },
    }),
  },
  {
    id: 'canhgoc', emoji: '🧩', title: 'Viên cạnh, viên góc',
    scenes: () => {
      const s = solvedState();
      const demo = parseAlg("R U F D'");
      return [
        { text: 'Viên cạnh có 2 màu, nằm giữa 2 tâm.', state: s, star: WG },
        { text: 'Xoay thế nào, viên cạnh vẫn ở chỗ cạnh.', state: s, star: WG, demo, note: () => 'Vẫn ở chỗ cạnh' },
        { text: 'Viên góc có 3 màu, nằm ở góc.', state: s, star: WGR },
        { text: 'Viên góc luôn ở chỗ góc.', state: s, star: WGR, demo, note: () => 'Vẫn ở chỗ góc' },
        { text: 'Nên bạn 2 màu chỉ về nhà cạnh, bạn 3 màu chỉ về nhà góc.', state: s, star: WG, homeOf: WG },
      ];
    },
    tryIt: () => ({
      kind: 'tap', text: 'Nhà góc cần viên góc. Chạm vào 3 viên góc (có 3 màu).', start: applyAlg(solvedState(), "R U F' L D"), need: 3,
      judge: (f, s) => {
        if (f % 9 === 4) return { ok: false, msg: 'Đây là ô tâm, ở giữa mặt. Viên góc nằm ở góc, có 3 màu.' };
        const pc = PIECES.find((p) => p.facelets.includes(f))!;
        const cols = pc.facelets.map((i) => COLOR_NAME[s[i]]).join(', ');
        return pc.kind === 'corner' ? { ok: true, key: pc.facelets.join(), msg: `Đúng! Viên góc có 3 màu: ${cols}.` } : { ok: false, msg: `Đây là viên cạnh, chỉ có 2 màu: ${cols}. Viên góc có 3 màu.` };
      },
    }),
  },
  {
    id: 'tang', emoji: '🛑', title: 'Tầng không có ⭐ thì ⭐ đứng yên',
    scenes: () => {
      const s = solvedState();
      return [
        { text: '⭐ đang ở tầng trên, mặt trước.', state: s, star: WG },
        { text: 'Xoay tầng không có ⭐: ⭐ đứng yên.', state: s, star: WG, demo: parseAlg('D B'), note: () => 'Tầng này không có ⭐, ⭐ đứng yên' },
        { text: 'Xoay mặt có ⭐: ⭐ đi theo!', state: applyAlg(s, 'D B'), star: WG, demo: parseAlg('F'), note: () => 'Mặt trước có ⭐, ⭐ đi theo' },
      ];
    },
    tryIt: () => ({
      kind: 'rule', text: 'Bấm 3 lượt mà ⭐ vẫn đứng yên.', start: solvedState(), star: WG, need: 3,
      check: (a, b) => (sameSpot(a, b, WG) ? { ok: true, msg: 'Đúng! Tầng đó không có ⭐.' } : { ok: false, msg: 'Lượt này có ⭐ nên ⭐ đi mất. Bấm Hoàn tác, thử lượt khác.' }),
    }),
  },
  {
    id: 'hoantac', emoji: '↩️', title: 'Lượt ngược để quay lại',
    scenes: () => {
      const s = solvedState();
      return [
        { text: 'Xoay một lượt rồi xoay ngược lại: về như cũ.', state: s, full: true, demo: parseAlg("R R'"), note: (i) => (i === 0 ? 'Phải lên' : 'Phải xuống: về như cũ!') },
        { text: 'Xoay cùng một mặt 4 lần cũng về như cũ.', state: s, full: true, demo: parseAlg('U U U U'), note: (i) => `Lần ${i + 1}${i === 3 ? ': về như cũ!' : ''}` },
      ];
    },
    tryIt: () => ({
      kind: 'rule', text: 'Bấm một lượt, rồi tìm lượt đưa Rubik về như cũ. Làm 2 lần.', start: solvedState(), full: true, need: 2,
      check: (_a, b, st) => (statesEqual(b, st) ? { ok: true, msg: 'Về như cũ rồi! Giỏi quá.' } : { ok: false, msg: 'Giờ bấm lượt ngược lại xem!' }),
    }),
  },
  {
    id: 'lat', emoji: '🔄', title: 'Đúng chỗ nhưng bị lật',
    scenes: () => {
      const { state, fix } = flippedCase();
      const keep = crossEdges(state).filter((e) => e.join() !== WG.join());
      return [
        { text: 'Bạn ⭐ ở đúng chỗ nhà, nhưng màu trắng không nằm cạnh tâm trắng: bị lật!', state, star: WG, homeOf: WG, keep },
        { text: 'Cô đưa bạn ra, rồi vào lại cho đúng chiều.', state, star: WG, homeOf: WG, keep, demo: fix, note: (_i, _b, a) => (pieceHome(a, WG) ? 'Vào đúng chiều rồi!' : 'Đưa bạn ra để xoay lại') },
      ];
    },
    tryIt: () => ({ kind: 'virtual', start: flippedCase().state, target: WG }),
  },
  {
    id: 'tangcho', emoji: '⬇️', title: 'Tầng chờ: xuống dưới rồi lên nhà',
    scenes: () => {
      const { state, target, moves } = waitingLayerCase(1 + Math.floor(Math.random() * 9));
      const keep = crossEdges(state).filter((e) => pieceHome(state, e));
      const note = (_i: number, b: CubeState, a: CubeState) => {
        const pb = findPiece(b, target)!.piece.pos, pa = findPiece(a, target)!.piece.pos;
        if (pieceHome(a, target)) return 'Lên nhà! 🏠';
        if (pa[1] === -1 && pb[1] !== -1) return 'Xuống tầng chờ ⬇️';
        if (pa[1] === -1) return 'Đi vòng tầng chờ tới ngay dưới nhà';
        return 'Trả lại mặt vừa xoay';
      };
      return [
        { text: 'Bạn ⭐ cần về nhà 🏠. Mẹo: xuống tầng dưới cùng (tầng chờ) trước.', state, star: target, homeOf: target, keep },
        { text: 'Ở tầng chờ, xoay tầng dưới tới ngay dưới nhà, rồi đưa lên.', state, star: target, homeOf: target, keep, demo: moves, note },
      ];
    },
    tryIt: () => { const c = waitingLayerCase(20 + Math.floor(Math.random() * 30)); return { kind: 'virtual', start: c.state, target: c.target }; },
  },
  {
    id: 'roitam', emoji: '🚶', title: 'Rời tạm rồi về',
    scenes: () => {
      const { state, target, moves } = leaveBackCase(1 + Math.floor(Math.random() * 9));
      const group = crossEdges(state);
      const keep = group.filter((e) => pieceHome(state, e));
      const r = reviewMoves(state, moves, target, group, (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? []);
      const note = (i: number) => {
        const e = r.events[i];
        if (e.starHome && e.back.length) return `⭐ về nhà, bạn ${e.back.map(names).join(', ')} cũng về lại ↩️`;
        if (e.starHome) return '⭐ về nhà 🏠';
        if (e.back.length) return `Bạn ${e.back.map(names).join(', ')} về lại nhà ↩️`;
        if (e.kicked.length) return `Bạn ${e.kicked.map(names).join(', ')} rời tạm 🚶`;
        return 'Đưa ⭐ tới gần nhà';
      };
      return [
        { text: 'Có khi muốn ⭐ về nhà, phải cho một bạn đã về nhà rời đi một chút.', state, star: target, homeOf: target, keep },
        { text: 'Xem cô làm: bạn rời tạm 🚶, ⭐ vào nhà 🏠, rồi bạn về lại ↩️.', state, star: target, homeOf: target, keep, demo: moves, note },
        { text: 'Nhớ nhé: bạn nào rời tạm thì phải đưa về trước khi xong!', state: applyAlg(state, moves), star: target, homeOf: target, keep },
      ];
    },
    tryIt: () => { const c = leaveBackCase(20 + Math.floor(Math.random() * 30)); return { kind: 'virtual', start: c.state, target: c.target }; },
  },
];

function markDone(id: string) {
  const d = load();
  d.tipsDone = [...new Set([...(d.tipsDone ?? []), id])];
  save(d);
}

export function tipsListScreen(onBack: () => void): Screen {
  const done = new Set(load().tipsDone ?? []);
  const el = h('div', { class: 'screen' },
    topBar('Hiểu Rubik', onBack),
    teacher('Học điều cơ bản trước nhé! Mỗi bài: cô làm mẫu, rồi con thử. Cuối cùng có bài đưa ngôi sao lên tầng và túi mẹo con đã học.'),
    h('div', { class: 'grid-tiles tips' },
      ...TIPS.map((t, i) => h('button', { class: 'tile' + (done.has(t.id) ? ' done' : ''), 'aria-label': `Mẹo ${i + 1}: ${t.title}${done.has(t.id) ? ' (đã xong)' : ''}`, on: { click: () => show(tipScreen(i, onBack)) } },
        h('span', { class: 'num' }, String(i + 1)),
        done.has(t.id) ? h('span', { class: 'tbadge ok' }, icon('check')) : null,
        h('span', { class: 'tipemoji', 'aria-hidden': 'true' }, t.emoji),
        h('span', {}, t.title))),
      // gộp vào Hiểu Rubik (anh Cường 25/12 chọn làm gọn menu): bài lên tầng và túi mẹo
      h('button', { class: 'tile', 'aria-label': 'Đưa ngôi sao lên tầng (cạnh, góc)', on: { click: () => show(layerPracticeScreen(() => show(tipsListScreen(onBack)))) } },
        h('span', { class: 'num', style: 'background:#2FA34A' }, '★'), icon('star', 'iso'), h('span', {}, 'Đưa ngôi sao lên tầng (cạnh, góc)')),
      h('button', { class: 'tile', 'aria-label': 'Túi mẹo', on: { click: () => show(memoBagScreen(() => show(tipsListScreen(onBack)))) } },
        h('span', { class: 'num', style: 'background:#2FA34A' }, '★'), h('span', { class: 'tipemoji', 'aria-hidden': 'true' }, '🎒'), h('span', {}, `Túi mẹo (${(load().memos ?? []).length})`)),
    ),
  );
  return { el };
}

export function tipScreen(idx: number, listBack: () => void): Screen {
  const tip = TIPS[idx];
  const scenes = tip.scenes();
  const back = () => show(tipsListScreen(listBack));
  const root = h('div', { class: 'screen play' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, scenes[0].state);
  view.autoTurn = false;
  view.setFit(2.7);
  let k = 0;
  let token = 0;
  const caption = h('div', { class: 'tipcap', 'aria-live': 'polite' });

  const marks = (st: CubeState, sc: { star?: Color[]; homeOf?: Color[]; keep?: Color[][]; full?: boolean }) => {
    view.greyOut = !sc.full && load().settings.fullColor !== true;
    const keepF = (sc.keep ?? []).flatMap((p) => [...findPiece(st, p)!.faceletOf.values()]);
    view.setMarks({
      star: sc.star ? [...findPiece(st, sc.star)!.faceletOf.values()] : undefined,
      home: sc.homeOf ? [...homeFacelets(st, sc.homeOf).values()] : undefined,
      focus: sc.full ? undefined : [...CENTERS, ...keepF],
    });
  };

  async function play(sc: Scene) {
    const my = ++token;
    view.setState(sc.state);
    marks(sc.state, sc);
    view.showArrow(undefined);
    caption.textContent = '';
    if (!sc.demo) return;
    await wait(1400);
    let st = sc.state;
    for (let i = 0; i < sc.demo.length; i++) {
      if (my !== token) return;
      const m = sc.demo[i];
      view.showArrow(m);
      caption.textContent = moveSpoken(m);
      await wait(700);
      if (my !== token) return;
      await view.animateMove(m, 700);
      const nx = applyMove(st, m);
      marks(nx, sc);
      const n = sc.note?.(i, st, nx);
      if (n) { caption.textContent = n; say(n); }
      st = nx;
      await wait(1300);
    }
    view.showArrow(undefined);
  }

  function render() {
    clear(root);
    // cảnh cuối: thẻ "Mẹo cần nhớ" (trên khối là trạng thái của cảnh trước)
    const isMemo = k === scenes.length;
    const sc = scenes[Math.min(k, scenes.length - 1)];
    const last = isMemo;
    root.append(
      topBar(`${tip.emoji} ${tip.title}`, () => { token++; back(); }),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik ảo' }, gl,
          h('div', { class: 'tipdots', 'aria-hidden': 'true' }, ...[...scenes, null].map((_, i) => h('span', { class: 'dot' + (i === k ? ' on' : i < k ? ' done' : '') + (i === scenes.length ? ' memo' : '') }))),
          sc.star ? h('div', { class: 'card goal ov-goal tipgoal' }, h('span', { class: 'gpart' }, icon('star'), pieceIcon(sc.star, 40)), sc.homeOf ? h('span', { class: 'gpart' }, '➜', pieceIcon(sc.homeOf, 40, 'home')) : null) : null,
          caption, sc.full ? null : colorToggle(view)),
        h('div', { class: 'col' },
          isMemo ? memoCard(tip.id) : teacher(sc.text, undefined, true),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: k === 0 ? true : undefined, on: { click: () => { k--; render(); } } }, icon('back'), h('span', { class: 'padlbl' }, 'Trước')),
            h('button', { class: 'tool grow', disabled: sc.demo && !isMemo ? undefined : true, on: { click: () => play(sc) } }, icon('replay'), h('span', { class: 'padlbl' }, 'Xem lại')),
            last
              ? h('button', { class: 'tool grow hot', on: { click: () => { token++; startTry(); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '✋'), h('span', { class: 'padlbl' }, 'Con thử'))
              : h('button', { class: 'tool grow hot', on: { click: () => { k++; render(); } } }, icon('play'), h('span', { class: 'padlbl' }, 'Tiếp')),
          ),
        ),
      ),
    );
    if (isMemo) { token++; view.setState(sc.demo ? applyAlg(sc.state, sc.demo) : sc.state); marks(sc.demo ? applyAlg(sc.state, sc.demo) : sc.state, sc); view.showArrow(undefined); caption.textContent = ''; }
    else play(sc);
  }

  function finish() {
    markDone(tip.id);
    celebrate(`Con xong mẹo “${tip.title}” rồi!`, 3, () => (idx + 1 < TIPS.length ? show(tipScreen(idx + 1, listBack)) : back()));
  }

  function startTry() {
    const t = tip.tryIt();
    if (t.kind === 'virtual') {
      show(virtualHomeScreen({
        title: `${tip.emoji} Con thử`,
        start: t.start,
        target: t.target,
        group: crossEdges(t.start),
        pathFor: (st, p) => crossEdgePaths(st, p, 1)[0]?.moves ?? [],
        onBack: () => show(tipScreen(idx, listBack)),
        onWin: () => markDone(tip.id),
        realLabel: idx + 1 < TIPS.length ? 'Bài tiếp' : 'Xong',
        memo: tip.id,
        onReal: () => (idx + 1 < TIPS.length ? show(tipScreen(idx + 1, listBack)) : back()),
      }));
      return;
    }
    if (t.kind === 'tap') return show(tapScreen(t, tip, () => show(tipScreen(idx, listBack)), finish));
    show(ruleScreen(t, tip, () => show(tipScreen(idx, listBack)), finish));
  }

  render();
  return { el: root, dispose: () => { token++; view.dispose(); } };
}

/** Bé tự thử một mẹo: bấm nút xoay, cô nói ngay lượt đó đúng ý mẹo chưa. Đủ số lần thì xong. */
function ruleScreen(t: Extract<Try, { kind: 'rule' }>, tip: Tip, onBack: () => void, onDone: () => void): Screen {
  const root = h('div', { class: 'screen play' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, t.start);
  view.autoTurn = false;
  view.setFit(2.7);
  view.greyOut = !t.full && load().settings.fullColor !== true;
  let cube = t.start;
  let history: CubeState[] = [];
  let count = 0;
  let busy = false;
  const toast = h('div', { class: 'tiptoast', 'aria-live': 'polite' });

  const paint = () => {
    view.setState(cube);
    view.setMarks({ star: t.star ? [...findPiece(cube, t.star)!.faceletOf.values()] : undefined, focus: t.full ? undefined : CENTERS });
  };

  async function turn(m: Move) {
    if (busy || count >= t.need) return;
    busy = true;
    view.showArrow(m);
    await view.animateMove(m, 600);
    view.showArrow(undefined);
    const prev = cube;
    history.push(cube);
    cube = applyMove(cube, m);
    const r = t.check(prev, cube, t.start, history.length);
    if (r.ok && !r.step) count++;
    busy = false;
    render();
    toast.textContent = (r.ok ? '✅ ' : '👉 ') + r.msg;
    toast.className = 'tiptoast ' + (r.ok ? 'ok' : 'try');
    say(r.msg, true);
    if (count >= t.need) setTimeout(onDone, 1200);
  }

  function render() {
    clear(root);
    paint();
    root.append(
      topBar(`${tip.emoji} Con thử`, onBack),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik ảo' }, gl,
          h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Đã đúng ${count} trên ${t.need}` }, ...Array.from({ length: t.need }, (_, i) => h('span', { class: 'tstar' + (i < count ? ' on' : '') }, '★'))),
          memoChip(tip.id), t.full ? null : colorToggle(view),
          toast),
        h('div', { class: 'col' },
          teacher(t.text, undefined, history.length === 0),
          movePad({ onTurn: turn, hint: t.hint?.(history.length) }),
          h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: history.length && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; toast.textContent = ''; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', on: { click: () => { cube = t.start; history = []; toast.textContent = ''; render(); } } }, icon('replay'), h('span', { class: 'padlbl' }, 'Làm lại')),
          ),
        ),
      ),
    );
  }
  render();
  return { el: root, dispose: () => view.dispose() };
}

/** Bé tự thử bằng cách chạm vào Rubik đủ màu (có thể xoay khối để nhìn): cô nói ngay chạm đúng chưa, vì sao. */
function tapScreen(t: Extract<Try, { kind: 'tap' }>, tip: Tip, onBack: () => void, onDone: () => void): Screen {
  const root = h('div', { class: 'screen play' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, t.start);
  view.autoTurn = false;
  view.setFit(2.7);
  view.greyOut = false;
  const found = new Map<string, number[]>();
  const toast = h('div', { class: 'tiptoast', 'aria-live': 'polite' });
  const stars = h('div', { class: 'card goal ov-goal' });
  const paint = () => {
    view.setMarks({ star: [...found.values()].flat() });
    clear(stars);
    stars.append(...Array.from({ length: t.need }, (_, i) => h('span', { class: 'tstar' + (i < found.size ? ' on' : '') }, '★')));
  };
  view.onPick = (f) => {
    if (found.size >= t.need) return;
    const r = t.judge(f, t.start);
    const pc = PIECES.find((p) => p.facelets.includes(f));
    if (r.ok && r.key) { found.set(r.key, pc ? [...pc.facelets] : [f]); }
    toast.textContent = (r.ok ? '✅ ' : '👉 ') + r.msg;
    toast.className = 'tiptoast ' + (r.ok ? 'ok' : 'try');
    say(r.msg, true);
    paint();
    if (found.size >= t.need) setTimeout(onDone, 1400);
  };
  root.append(
    topBar(`${tip.emoji} Con thử`, onBack),
    h('div', { class: 'split' },
      h('section', { class: 'stage3d', 'aria-label': 'Rubik ảo, chạm vào để chọn' }, gl, stars, memoChip(tip.id), toast),
      h('div', { class: 'col' },
        teacher(t.text, 'Kéo để xoay khối nhìn các mặt, chạm nhẹ để chọn.', true),
        h('div', { class: 'card hunthint' }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '👆'), h('span', {}, 'Chạm vào khối 3D')),
      ),
    ),
  );
  paint();
  return { el: root, dispose: () => view.dispose() };
}
