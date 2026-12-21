/**
 * Rubik ảo: bé tự bấm lượt xoay để đưa bạn ⭐ về nhà 🏠, không cần cầm Rubik thật.
 * Các bạn đã về nhà giữ màu thật: nếu lượt xoay đẩy bạn ấy ra, bé thấy ngay và phải đưa về lại.
 */
import { applyMove, findPiece, type Color, type CubeState, type Move } from '../core/cube';
import { homeFacelets, pieceHome } from '../core/solver';
import { COLOR_NAME } from '../core/validate';
import { makeHinter, reviewMoves, type PathFor, type Review } from '../core/virtual';
import { load } from '../store';
import { CubeView } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { colorToggle, explainOnTap, pieceIcon, teacher, topBar } from './components';
import { moveIcon, movePad, moveSpoken } from './pad';
import { learnMemo, memoChip } from './memos';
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
  /** chữ trên nút khi xong (mặc định: Rubik thật) */
  realLabel?: string;
  /** gọi một lần khi cô xác nhận xong */
  onWin?: () => void;
  /** làm tiếp nhà khác trên chính khối ảo này (nhận trạng thái hiện tại) */
  onNext?: (state: CubeState) => void;
  nextLabel?: string;
  /** ẩn nút Rubik thật (khi khối ảo đã khác Rubik thật) */
  hideReal?: boolean;
  /** mẹo cần nhớ của bài (nút 💡) */
  memo?: string;
}

export function virtualHomeScreen(o: VirtualOpts): Screen {
  const root = h('div', { class: 'screen play' });
  const gl = h('div', { class: 'gl' });
  const view = new CubeView(gl, o.start);
  view.greyOut = load().settings.fullColor !== true;
  view.autoTurn = false;
  view.setFit(2.7);
  const doneAtStart = o.group.filter((p) => p.join() !== o.target.join() && pieceHome(o.start, p));
  const hz = makeHinter(o.start, o.target, o.group, o.pathFor);
  const best = hz.best;
  let cube = o.start;
  let history: CubeState[] = [];
  let moves: Move[] = [];
  let busy = false;
  let hint: Move | undefined;
  let review: Review | undefined;
  let replayToken = 0;

  const out = hz.out;
  const won = hz.won;

  const marksFor = (st: CubeState) => {
    const keep = doneAtStart.flatMap((p) => [...findPiece(st, p)!.faceletOf.values()]);
    view.setMarks({ star: [...findPiece(st, o.target)!.faceletOf.values()], home: [...homeFacelets(st, o.target).values()], focus: [...CENTERS, ...keep] });
  };
  const paint = () => {
    view.setState(cube);
    marksFor(cube);
    view.showArrow(hint);
  };

  async function turn(m: Move) {
    if (busy || review?.won) return;
    busy = true;
    flashToken++;
    hint = undefined;
    review = undefined;
    replayToken++;
    view.showArrow(m);
    await view.animateMove(m, 600);
    history.push(cube);
    moves.push(m);
    cube = applyMove(cube, m);
    busy = false;
    render();
  }

  function render() {
    clear(root);
    paint();
    const n = history.length;
    const w = !!review?.won;
    const kicked = out(cube);
    const pad = review ? reviewPanel(review) : movePad({ hint, onTurn: turn });
    const goal = explainOnTap(h('div', { class: 'card goal ov-goal', role: 'img', 'aria-label': `Đưa bạn ${names(o.target)} về nhà giữa tâm ${o.target.map((c) => COLOR_NAME[c]).join(' và tâm ')}` },
      h('span', { class: 'gpart' }, icon('star'), pieceIcon(o.target, 48)),
      h('span', { class: 'eq', 'aria-hidden': 'true' }, '➜'),
      h('span', { class: 'gpart' }, pieceIcon(o.target, 48, 'home')),
    ), () => `Viên ngôi sao là bạn ${names(o.target)}. Con đưa bạn ấy về nhà, là chỗ nằm giữa tâm ${o.target.map((c) => COLOR_NAME[c]).join(' và tâm ')}. Màu nào của bạn phải nằm cạnh tâm cùng màu.`);
    const kickedRow = kicked.length
      ? explainOnTap(h('div', { class: 'card away ov-kick', 'aria-label': 'Bạn đang tạm rời nhà' },
          h('span', { class: 'kwarn', 'aria-hidden': 'true' }, '🚶'),
          // mỗi bạn: nhà nét đứt bỏ trống, viên của bạn nhảy ra ngoài kèm mũi tên
          ...kicked.map((p) => h('span', { class: 'kout' }, pieceIcon(p, 40, 'home'), h('span', { class: 'kfly' }, '➚'), h('span', { class: 'kpiece' }, pieceIcon(p, 28))))), () => {
          showKicked(kicked);
          const at = reviewMoves(o.start, moves, o.target, o.group, o.pathFor).kicked;
          const when = (p: Color[]) => at.find((k) => k.piece.join() === p.join())?.at;
          return `${kicked.map((p) => `Bạn ${names(p)} đang tạm rời nhà từ lượt số ${when(p)}`).join('. ')}. Rời tạm cũng được, nhưng trước khi xong, con nhớ đưa ${kicked.length > 1 ? 'các bạn ấy' : 'bạn ấy'} về lại nhà nhé. Muốn quay lại thì bấm Hoàn tác.`;
        })
      : null;
    root.append(
      topBar(o.title, () => o.onBack()),
      h('div', { class: 'split' },
        h('section', { class: 'stage3d', 'aria-label': 'Rubik ảo' }, gl, goal, kickedRow, memoChip(o.memo ?? 'xong'), colorToggle(view)),
        h('div', { class: 'col' },
          review
            ? teacher(verdictTitle(review, n), verdictSub(review, n), false)
            : teacher('Con tự xoay Rubik ảo nhé!', `Đưa ⭐ về 🏠, giữ các bạn đã về nhà. Xoay xong thì bấm ✋ Con xong rồi! (${n} lượt)`, false),
          pad,
          review && !w ? h('div', { class: 'row' },
            h('button', { class: 'tool grow', on: { click: () => replay() } }, icon('play'), h('span', { class: 'padlbl' }, 'Xem lại')),
            h('button', { class: 'tool grow hot', on: { click: () => { replayToken++; review = undefined; paint(); render(); } } }, icon('back'), h('span', { class: 'padlbl' }, 'Xoay tiếp')),
          ) : null,
          review ? null : h('div', { class: 'row' },
            h('button', { class: 'tool grow', disabled: n && !busy ? undefined : true, on: { click: () => { cube = history.pop()!; moves.pop(); hint = undefined; render(); } } }, icon('undo'), h('span', { class: 'padlbl' }, 'Hoàn tác')),
            h('button', { class: 'tool grow', disabled: w || busy ? true : undefined, on: { click: () => { hint = hz.hint(cube, moves); render(); say('Thử lượt có mũi tên nhé!', true); } } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '💡'), h('span', { class: 'padlbl' }, 'Gợi ý')),
            h('button', { class: 'tool grow', disabled: n && !busy ? undefined : true, on: { click: () => { cube = o.start; history = []; moves = []; hint = undefined; render(); } } }, icon('replay'), h('span', { class: 'padlbl' }, 'Làm lại')),
            h('button', { class: 'tool grow done', disabled: n && !busy ? undefined : true, on: { click: check } }, h('span', { class: 'bulb', 'aria-hidden': 'true' }, '✋'), h('span', { class: 'padlbl' }, 'Con xong rồi!')),
          ),
          w ? h('div', { class: 'row' },
            h('button', { class: 'tool grow', on: { click: () => replay() } }, icon('play'), h('span', { class: 'padlbl' }, 'Xem lại')),
            h('button', { class: 'tool grow', on: { click: () => { replayToken++; review = undefined; cube = o.start; history = []; moves = []; render(); } } }, icon('replay'), h('span', { class: 'padlbl' }, 'Làm lại')),
            o.hideReal ? null : h('button', { class: 'tool grow' + (o.onNext ? '' : ' hot'), on: { click: () => o.onReal() } }, icon('route'), h('span', { class: 'padlbl' }, o.realLabel ?? 'Rubik thật')),
            o.onNext ? h('button', { class: 'tool grow hot', on: { click: () => o.onNext!(cube) } }, icon('home'), h('span', { class: 'padlbl' }, o.nextLabel ?? 'Nhà tiếp theo')) : null,
          ) : null,
        ),
      ),
    );
  }

  /** Chạm thẻ ⚠️: trên khối 3D chỉ còn các bạn bị đẩy ra (có màu, nhấp nháy) và ngôi nhà trống của họ. */
  let flashToken = 0;
  async function showKicked(kicked: Color[][]) {
    const my = ++flashToken;
    const pieceF = kicked.flatMap((p) => [...findPiece(cube, p)!.faceletOf.values()]);
    const homeF = kicked.flatMap((p) => [...homeFacelets(cube, p).values()]);
    for (let k = 0; k < 6; k++) {
      if (my !== flashToken || busy) return;
      view.setMarks({ home: homeF, focus: k % 2 ? CENTERS : [...CENTERS, ...pieceF] });
      await wait(380);
    }
    view.setMarks({ home: homeF, focus: [...CENTERS, ...pieceF] });
    await wait(1600);
    if (my === flashToken && !busy) marksFor(cube);
  }

  /** Bé bấm "Con xong rồi!": cô xem lại từng lượt và nói đã xong chưa, vì sao. */
  function check() {
    if (busy) return;
    hint = undefined;
    review = reviewMoves(o.start, moves, o.target, o.group, o.pathFor);
    if (review.won) { o.onWin?.(); learnMemo('xong'); }
    render();
    say(verdictSay(review, moves.length), true);
  }

  function verdictTitle(r: Review, n: number) {
    if (r.won) return n <= best ? '🎉 Xong rồi! Đúng đường ngắn nhất!' : '🎉 Xong rồi! Bạn về nhà rồi!';
    if (r.flipped) return 'Chưa xong: bạn ⭐ vào nhà nhưng bị lật';
    if (!r.starHome) return 'Chưa xong: bạn ⭐ chưa về nhà';
    return 'Chưa xong: có bạn rời nhà chưa về';
  }
  function verdictSub(r: Review, n: number) {
    if (r.won) return n <= best ? (o.onNext ? 'Bấm Nhà tiếp theo để đưa bạn khác về nhà nhé!' : 'Giờ làm trên Rubik thật nhé!') : `Con làm ${n} lượt, đường của cô ${best} lượt.`;
    return `Còn khoảng ${r.remaining} lượt nữa. Bấm ▶ Xem lại để xem từng lượt.`;
  }
  function verdictSay(r: Review, n: number) {
    if (r.won) return n <= best ? 'Giỏi quá! Bạn về nhà rồi, đúng đường ngắn nhất!' : `Giỏi quá! Bạn về nhà rồi. Con làm ${n} lượt, đường của cô ${best} lượt. Thử lại xem có đường ngắn hơn không nhé.`;
    const parts: string[] = [];
    if (r.flipped) parts.push(`Bạn ${names(o.target)} vào đúng nhà nhưng bị lật, màu chưa khớp với tâm`);
    else if (!r.starHome) parts.push(`Bạn ${names(o.target)} chưa về nhà`);
    else parts.push(`Bạn ${names(o.target)} về nhà rồi`);
    for (const k of r.kicked) parts.push(`bạn ${names(k.piece)} rời nhà ở lượt số ${k.at} mà chưa được đưa về`);
    return 'Chưa xong con ơi. ' + parts.join('. ') + `. Còn khoảng ${r.remaining} lượt nữa thôi!`;
  }

  /** Bảng cô xem lại: ⭐ và các bạn đã về nhà (✓ / ⚠️ lượt nào), rồi dải các lượt con đã xoay. */
  function reviewPanel(r: Review) {
    const status = (ok: boolean, bad: string) => h('span', { class: 'rstat ' + (ok ? 'ok' : 'bad') }, ok ? '✅' : bad);
    const rows = h('div', { class: 'rrows' },
      explainOnTap(h('div', { class: 'rrow' }, icon('star'), pieceIcon(o.target, 40), h('span', { class: 'rarrow' }, '➜'), pieceIcon(o.target, 40, 'home'), status(r.starHome, r.flipped ? '🔄' : '❌')),
        () => (r.starHome ? `Bạn ${names(o.target)} về nhà rồi, màu khớp với tâm. Đúng rồi!` : r.flipped ? `Bạn ${names(o.target)} vào đúng nhà nhưng bị lật: màu của bạn chưa nằm cạnh tâm cùng màu.` : `Bạn ${names(o.target)} chưa về tới nhà.`)),
      ...doneAtStart.map((p) => {
        const k = r.kicked.find((x) => x.piece.join() === p.join());
        return explainOnTap(h('div', { class: 'rrow' + (k ? ' warn' : '') }, icon('home'), pieceIcon(p, 40), k ? h('span', { class: 'rstat bad' }, '⚠️', h('b', { class: 'rnum' }, String(k.at))) : status(true, '')),
          () => (k ? `Bạn ${names(p)} rời nhà ở lượt số ${k.at} mà chưa được đưa về. Con phải đưa bạn ấy về lại.` : `Bạn ${names(p)} đang ở nhà. Tốt lắm!`));
      }),
    );
    const strip = h('div', { class: 'rstrip', role: 'list', 'aria-label': 'Các lượt con đã xoay' },
      ...moves.map((m, i) => {
        const e = r.events[i];
        const kickedHere = r.kicked.some((k) => k.at === i + 1);
        return explainOnTap(h('div', { class: 'rmove' + (kickedHere ? ' bad' : e.starHome ? ' good' : ''), role: 'listitem', 'data-i': String(i) },
          h('span', { class: 'rnum' }, String(i + 1)),
          moveIcon(m, 34),
          h('span', { class: 'rev' }, e.starHome ? '🏠' : e.kicked.length ? (kickedHere ? '⚠️' : '🚶') : e.back.length ? '↩️' : e.starLeft ? '↗' : ''),
        ), () => `Lượt số ${i + 1}: ${moveSpoken(m)}. ` + (e.starHome ? 'Lượt này đưa bạn ngôi sao về nhà!' : e.kicked.length ? `Lượt này làm bạn ${e.kicked.map((p) => names(p)).join(' và ')} tạm rời nhà.` : e.back.length ? `Lượt này đưa bạn ${e.back.map((p) => names(p)).join(' và ')} về lại nhà.` : e.starLeft ? 'Lượt này làm bạn ngôi sao rời khỏi nhà.' : 'Lượt này di chuyển bạn ngôi sao.'));
      }),
    );
    return h('div', { class: 'card review' }, rows, strip);
  }

  /** Xem lại: khối quay về lúc đầu rồi xoay lại từng lượt của con, ô lượt đang xem sáng lên. */
  async function replay() {
    const my = ++replayToken;
    let st = o.start;
    view.setState(st);
    marksFor(st);
    await wait(500);
    for (let i = 0; i < moves.length; i++) {
      if (my !== replayToken) return;
      root.querySelectorAll('.rmove').forEach((el) => el.classList.toggle('on', el.getAttribute('data-i') === String(i)));
      root.querySelector('.rmove.on')?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      view.showArrow(moves[i]);
      await wait(450);
      if (my !== replayToken) return;
      await view.animateMove(moves[i], 550);
      st = applyMove(st, moves[i]);
      marksFor(st);
      if (r(i)) await wait(700);
    }
    view.showArrow(undefined);
    root.querySelectorAll('.rmove').forEach((el) => el.classList.remove('on'));
    function r(i: number) { return !!review && (review.events[i].starHome || review.events[i].kicked.length > 0); }
  }

  render();
  say(`Con tự xoay Rubik ảo, đưa bạn ${names(o.target)} về nhà nhé!`);
  return { el: root, dispose: () => { replayToken++; view.dispose(); } };
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
