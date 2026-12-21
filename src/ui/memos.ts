/**
 * "Mẹo cần nhớ": mỗi bài kết bằng một câu ngắn có vần, kèm hình và giọng cô. Bé áp dụng ngay ở lượt thử.
 * "Túi mẹo" gom các mẹo đã học để bé xem lại.
 */
import { parseAlg, type Color } from '../core/cube';
import { load, save } from '../store';
import { say } from '../voice';
import { explainOnTap, pieceIcon, teacher, topBar } from './components';
import { h, svg } from './dom';
import { icon } from './icons';
import { moveIcon } from './pad';
import type { Screen } from './router';

const WG: Color[] = ['W', 'G'];
const WGR: Color[] = ['W', 'G', 'R'];

/** ô tâm: lưới 3×3 chỉ tô ô giữa */
function centerPic() {
  const cells = Array.from({ length: 9 }, (_, i) => `<rect x="${4 + (i % 3) * 19}" y="${4 + Math.floor(i / 3) * 19}" width="16" height="16" rx="3" fill="${i === 4 ? '#E53E3E' : '#D5DBE7'}"/>`).join('');
  return svg(`<svg viewBox="0 0 62 62" width="56" height="56" aria-hidden="true">${cells}<circle cx="31" cy="31" r="11" fill="none" stroke="#FFC21A" stroke-width="3"/></svg>`, 'memopic');
}
const row = (...els: (Element | string)[]) => h('div', { class: 'memorow' }, ...els.map((e) => (typeof e === 'string' ? h('span', { class: 'memosym' }, e) : e)));

export interface Memo { id: string; emoji: string; title: string; rhyme: string; pic: () => Element }

export const MEMOS: Memo[] = [
  { id: 'tam', emoji: '🎯', title: 'Tâm không đổi chỗ', rhyme: 'Tâm thì đứng yên, nhìn tâm biết nhà liền.', pic: () => row(centerPic(), '➜', pieceIcon(['W', 'R'], 48, 'home')) },
  { id: 'canhgoc', emoji: '🧩', title: 'Viên cạnh, viên góc', rhyme: 'Hai màu ở cạnh, ba màu ở góc.', pic: () => row(pieceIcon(WG, 48), '➜', pieceIcon(WG, 44, 'home'), '·', pieceIcon(WGR, 48), '➜', pieceIcon(WGR, 44, 'home')) },
  { id: 'tang', emoji: '🛑', title: 'Tầng không có ⭐ thì ⭐ đứng yên', rhyme: 'Tầng có sao thì sao đi, tầng không có sao thì sao nghỉ.', pic: () => row(moveIcon(parseAlg('U')[0], 48), '⭐➜', '·', moveIcon(parseAlg('D')[0], 48), '⭐✋') },
  { id: 'hoantac', emoji: '↩️', title: 'Lượt ngược để quay lại', rhyme: 'Xoay sai đừng lo, xoay ngược là về.', pic: () => row(moveIcon(parseAlg('R')[0], 48), '+', moveIcon(parseAlg("R'")[0], 48), '=', '✓') },
  { id: 'lat', emoji: '🔄', title: 'Đúng chỗ nhưng bị lật', rhyme: 'Trắng nhìn trắng, xanh nhìn xanh. Lật thì ra, vào lại từ phía kia.', pic: () => row(pieceIcon(WG, 48), '=', pieceIcon(WG, 44, 'home'), '✓') },
  { id: 'tangcho', emoji: '⬇️', title: 'Tầng chờ', rhyme: 'Xuống tầng chờ, đi tới dưới nhà, rồi lên nhà.', pic: () => row('⭐', '⬇️', '➡️', '⬆️', icon('home')) },
  { id: 'roitam', emoji: '🚶', title: 'Rời tạm rồi về', rhyme: 'Bạn nào rời nhà, nhớ đón về nhà.', pic: () => row('🚶', '⭐🏠', '↩️') },
  { id: 'chonnha', emoji: '🏠', title: 'Chọn nhà, tìm bạn', rhyme: 'Nhà cần màu nào, bạn có màu ấy.', pic: () => row(pieceIcon(WG, 44, 'home'), '=', pieceIcon(WG, 48)) },
  { id: 'lentang', emoji: '⭐', title: 'Lên tầng', rhyme: 'Muốn sao lên tầng, xoay tầng có sao.', pic: () => row('⭐', moveIcon(parseAlg('R')[0], 48), '⬆️') },
  { id: 'aothuat', emoji: '🪄', title: 'Ảo thuật 6 lần', rhyme: 'Lên, Trái, Xuống, Phải. Sáu lần là về như cũ.', pic: () => row(moveIcon(parseAlg('R')[0], 40), moveIcon(parseAlg('U')[0], 40), moveIcon(parseAlg("R'")[0], 40), moveIcon(parseAlg("U'")[0], 40), '×6', '=', '✓') },
  { id: 'cobao', emoji: '🗣️', title: 'Cô bảo', rhyme: 'Cô hô tên lượt, con xoay đúng lượt.', pic: () => row('🗣️', '➜', moveIcon(parseAlg('R')[0], 48)) },
  { id: 'xong', emoji: '✋', title: 'Thế nào là xong', rhyme: 'Sao về nhà, bạn cũ ở nhà, mới là xong.', pic: () => row('⭐🏠', '+', '🏠✓', '=', '🎉') },
];
export const memo = (id: string) => MEMOS.find((m) => m.id === id)!;

export function learnMemo(id: string) {
  const d = load();
  if (d.memos?.includes(id)) return;
  d.memos = [...(d.memos ?? []), id];
  save(d);
}

/** Thẻ lớn "💡 Mẹo cần nhớ" (cuối mỗi bài) */
export function memoCard(id: string, autoSay = true) {
  const m = memo(id);
  learnMemo(id);
  const text = `Mẹo cần nhớ: ${m.rhyme} Con nói theo cô nhé!`;
  if (autoSay) setTimeout(() => say(text), 80);
  return h('div', { class: 'card memo' },
    h('div', { class: 'memohead' }, h('span', { 'aria-hidden': 'true' }, '💡'), h('b', {}, 'Mẹo cần nhớ')),
    m.pic(),
    h('p', { class: 'rhyme' }, m.rhyme),
    h('button', { class: 'round blue', 'aria-label': 'Nghe cô đọc mẹo', on: { click: () => say(m.rhyme, true) } }, icon('speaker')),
  );
}

/** Nút 💡 nhỏ trên màn chơi: chạm để nghe lại mẹo */
export function memoChip(id: string) {
  const m = memo(id);
  return explainOnTap(h('div', { class: 'memochip', 'aria-label': 'Mẹo cần nhớ' }, '💡'), () => `Mẹo: ${m.rhyme}`);
}

/** Túi mẹo: các mẹo đã học (chưa học thì là dấu ?) */
export function memoBagScreen(onBack: () => void): Screen {
  const learned = new Set(load().memos ?? []);
  const el = h('div', { class: 'screen' },
    topBar('🎒 Túi mẹo', onBack),
    teacher(`Con đã có ${learned.size} mẹo. Chạm vào mẹo để nghe cô đọc nhé!`),
    h('div', { class: 'col scroll memobag' },
      ...MEMOS.map((m) => learned.has(m.id)
        ? h('button', { class: 'card memo small', 'aria-label': `${m.title}: ${m.rhyme}`, on: { click: () => say(m.rhyme, true) } },
            h('div', { class: 'memohead' }, h('span', { 'aria-hidden': 'true' }, m.emoji), h('b', {}, m.title)), m.pic(), h('p', { class: 'rhyme' }, m.rhyme))
        : h('div', { class: 'card memo small locked', 'aria-label': 'Mẹo chưa học' }, h('div', { class: 'memohead' }, h('span', { 'aria-hidden': 'true' }, '❔'), h('b', {}, m.title)), h('p', { class: 'rhyme' }, 'Học bài để nhận mẹo này'))),
    ),
  );
  return { el };
}
