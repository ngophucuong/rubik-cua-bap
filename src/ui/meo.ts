/**
 * Mẹo theo tầng cho Bài tập tuỳ biến, lấy từ "Sổ mẹo giải Rubik theo tầng" (anh Cường 23/12):
 * mỗi tầng có VỊ TRÍ CHUẨN và CÔNG THỨC; viên đang ở đâu thì đưa về vị trí chuẩn trước, rồi mới xoay công thức.
 * Câu chữ là câu cố định để giọng cô thu sẵn được.
 */
import { applyMove, findPiece, type Color, type CubeState, type Move } from '../core/cube';
import { atHome, homeFacelets } from '../core/custom';
import { type LLModel } from '../core/customLL';
import { FACELETS } from '../core/cube';
import { h } from './dom';
import { say } from '../voice';

export interface Meo { title: string; chuan: string; cong: string; where?: string; how?: string; note?: string; code?: string }

const BASE: Record<number, Meo> = {
  1: { code: "F2 (cánh ở mặt trước)", title: 'Mẹo tầng 1: Chữ thập', chuan: 'Mặt đầu tiên ở dưới. Viên cạnh ở tầng trên, màu mặt đầu nhìn lên (một cánh hoa), màu bên hông trùng tâm ngay dưới.', cong: 'Xoay mặt đó 2 lần: cánh rơi xuống đáy, về nhà.' },
  2: { code: "R U R' U'", title: 'Mẹo tầng 2: Góc', chuan: 'Mặt đầu tiên ở dưới. Góc ở tầng trên, nằm ngay trên nhà của nó, quay cả khối để nhà ở trước bên phải.', cong: 'Lặp thần chú số 1 (Phải lên, Trên sang trái, Phải xuống, Trên sang phải) đến khi góc vào nhà. Luôn là 1, 3 hoặc 5 lần.' },
  3: { code: "sang phải: U · R U R' U' · y · L' U' L U — sang trái: U' · L' U' L U · y' · R U R' U'", title: 'Mẹo tầng 3: Tầng giữa', chuan: 'Nhà ở ngay bên phải hoặc bên trái của tâm cùng màu. Viên ở tầng trên, màu bên hông trùng tâm ngay dưới thành chữ T, chữ T ở mặt trước.', cong: 'Màu trên đỉnh viên trùng tâm bên phải: thần chú sang phải (gạt trên, số 1 tay phải, quay khối sang trái, tay trái). Trùng tâm bên trái: thần chú sang trái (ngược lại). Chỉ cần thần chú số 1 và bản tay trái.' },
  4: { code: "F R U R' U' F'", title: 'Mẹo tầng 4: Chữ thập vàng', chuan: 'Vàng ở trên. Chữ L để ở sau bên trái. Đường thẳng để nằm ngang.', cong: 'Thần chú số 4: Mặt trước quay phải, thần chú số 1, Mặt trước quay trái.' },
  5: { code: "R U R' U R U2 R' U", title: 'Mẹo tầng 4: Khớp cạnh vàng', chuan: 'Gạt hàng trên cho 2 cạnh cạnh nhau khớp màu với tâm, quay cả khối để 2 cạnh đó ở phía sau và bên phải.', cong: 'Thần chú số 5.' },
  6: { code: "U R U' L' U R' U' L", title: 'Mẹo tầng 5: Góc vàng về chỗ', chuan: 'Góc đúng chỗ khi nằm giữa 3 tâm cùng màu, vàng nhìn đâu cũng được. Để góc đã đúng chỗ ở trên bên phải phía trước.', cong: 'Thần chú số 6, lặp đến khi cả 4 góc đúng chỗ.' },
  7: { code: "R U R' U' (2 hoặc 4 lần) · D", title: 'Mẹo tầng 5: Xoay góc vàng', chuan: 'Lật cả khối: vàng úp xuống đáy, mặt trước giữ nguyên đến hết. Góc cần nhìn ở dưới, trước, phải.', cong: 'Vàng nhìn sang phải: thần chú số 1 hai lần. Vàng nhìn ra trước: bốn lần. Không thấy vàng ở trước và phải: góc xong. Giữa các góc chỉ xoay tầng đáy, không quay cả khối. Hai tầng trên trông như hỏng là bình thường.' },
};

/** Khối sau khi lật cho mặt đầu (màu đầu của viên) xuống dưới, như sổ mẹo cầm. */
function flipped(s: CubeState, first: Color): CubeState {
  return s[31] === first ? s : applyMove(s, { base: 'z', turns: 2 } as Move);
}

/** Mẹo của bài, kèm dòng "viên đang ở đâu → đưa về vị trí chuẩn thế nào" khi biết khối. */
export function meoFor(task: number, s?: CubeState, colors?: Color[], m?: LLModel): Meo {
  const b = { ...BASE[task] };
  if (!s) return b;
  if ((task === 1 || task === 2) && colors) {
    if (s[31] !== colors[0]) b.note = 'Lượt đầu cô bảo lật cả khối cho mặt đầu tiên xuống dưới, như sổ mẹo. Tầng trên, tầng dưới tính sau khi lật.';
    const t = flipped(s, colors[0]);
    if (atHome(t, colors)) return { ...b, where: 'Viên đã ở nhà.', how: 'Không cần làm gì.' };
    const f = findPiece(t, colors)!;
    const p = f.piece.pos;
    const firstFace = FACELETS[f.faceletOf.get(colors[0])!].face;
    if (task === 1) {
      if (p[1] === 1 && firstFace === 'U') return { ...b, where: 'Tầng trên, màu mặt đầu nhìn lên.', how: 'Đã là cánh hoa. Gạt hàng trên cho màu bên hông trùng tâm ngay dưới.' };
      if (p[1] === 1) return { ...b, where: 'Tầng trên, màu mặt đầu nhìn ngang.', how: 'Xoay 1 nấc mặt mà màu đó đang nhìn ra: viên xuống tầng giữa, rồi làm như viên ở tầng giữa.' };
      if (p[1] === 0) return { ...b, where: 'Tầng giữa.', how: 'Gạt hàng trên cho chỗ phía trên viên còn trống. Xoay mặt bên chứa viên cho viên lên trên, màu mặt đầu nhìn lên.' };
      if (firstFace === 'D') return { ...b, where: 'Tầng dưới, đúng màu nhìn xuống nhưng sai chỗ (hoặc bị lật).', how: 'Gạt hàng trên cho chỗ ngay trên viên còn trống, xoay mặt đó 2 lần: viên lên thành cánh hoa.' };
      return { ...b, where: 'Tầng dưới, màu mặt đầu nhìn ngang.', how: 'Xoay 1 nấc mặt mà màu đó đang nhìn ra: viên lên tầng giữa, rồi làm như viên ở tầng giữa.' };
    }
    if (p[1] === 1) return { ...b, where: 'Tầng trên.', how: 'Quay cả khối cho nhà ra trước bên phải, gạt hàng trên cho góc nằm ngay trên nhà.' };
    return { ...b, where: 'Kẹt ở tầng dưới (sai chỗ hoặc lệch màu).', how: 'Quay cả khối cho viên ra trước bên phải, làm thần chú số 1 một lần: viên lên tầng trên. Rồi làm như góc ở tầng trên.' };
  }
  if (task === 3 && colors) {
    if (atHome(s, colors)) return { ...b, where: 'Viên đã ở nhà.', how: 'Không cần làm gì.' };
    const f = findPiece(s, colors)!;
    const hf = homeFacelets(s, colors);
    const same = [...f.faceletOf.values()].sort().join() === [...hf.values()].sort().join();
    if (f.piece.pos[1] === 0) return { ...b, where: same ? 'Đúng chỗ nhưng bị lật.' : 'Kẹt ở tầng giữa, sai chỗ.', how: 'Quay cả khối cho viên ra trước bên phải, làm thần chú sang phải 1 lần: viên lên tầng trên. Rồi làm như viên ở tầng trên.' };
    return { ...b, where: 'Tầng trên, viên không có màu vàng.', how: 'Gạt hàng trên cho thành chữ T, quay cả khối cho chữ T ra trước.' };
  }
  if (task === 4 && m) {
    const up = m.edgeUp; // trước, phải, sau, trái
    const n = up.filter(Boolean).length;
    if (n === 4) return { ...b, where: 'Dấu cộng.', how: 'Xong rồi, sang khớp cạnh.' };
    if (n === 0) return { ...b, where: 'Chỉ có chấm vàng ở giữa.', how: 'Cầm sao cũng được, làm thần chú số 4 một lần: thành chữ L hoặc đường thẳng.' };
    if (up[0] === up[2]) return { ...b, where: 'Đường thẳng.', how: 'Gạt hàng trên cho đường nằm ngang, làm thần chú số 4 một lần.' };
    return { ...b, where: 'Chữ L.', how: 'Gạt hàng trên cho chữ L ở sau bên trái, làm thần chú số 4 hai lần.' };
  }
  if (task === 5 && m) {
    let best = 0, adj = false;
    for (let k = 0; k < 4; k++) {
      const ok = m.edgePiece.map((p, j) => p === (j + k) % 4);
      const c = ok.filter(Boolean).length;
      if (c > best || (c === best && c === 2 && ok.some((x, j) => x && ok[(j + 1) % 4]))) { best = c; adj = ok.some((x, j) => x && ok[(j + 1) % 4]); }
    }
    if (best === 4) return { ...b, where: 'Cả 4 cạnh khớp (sau khi gạt hàng trên).', how: 'Gạt hàng trên là xong.' };
    if (adj) return { ...b, where: '2 cạnh cạnh nhau khớp màu.', how: 'Đặt 2 cạnh đó ở sau và bên phải, làm thần chú số 5 một lần.' };
    return { ...b, where: '2 cạnh đối diện khớp màu.', how: 'Làm thần chú số 5 một lần ở đâu cũng được, rồi tìm lại.' };
  }
  if (task === 6 && m) {
    const n = m.cornerPiece.filter((p, j) => p === j).length;
    if (n === 4) return { ...b, where: 'Cả 4 góc đúng chỗ.', how: 'Xong, sang xoay góc.' };
    if (n === 0) return { ...b, where: 'Chưa góc nào đúng chỗ.', how: 'Làm thần chú số 6 một lần ở đâu cũng được, rồi tìm lại.' };
    return { ...b, where: 'Có 1 góc đúng chỗ.', how: 'Quay cả khối cho góc đó ở trên bên phải phía trước, làm thần chú số 6 đến khi cả 4 góc đúng chỗ.' };
  }
  if (task === 7 && m) {
    const n = m.cornerTwist.filter((t) => t !== 0).length;
    if (!n) return { ...b, where: 'Vàng đã cùng một mặt ở cả 4 góc.', how: 'Xoay tầng vàng cho khớp màu là xong.' };
    return { ...b, where: 'Còn góc có vàng nhìn ra mặt bên.', how: 'Úp vàng xuống đáy. Xoay tầng đáy đưa góc đó vào dưới, trước, phải, làm thần chú số 1 (2 hoặc 4 lần). Làm tiếp góc sau, không quay cả khối.' };
  }
  return b;
}

/** Thẻ mẹo: chạm để cô đọc từng câu. */
export function meoCard(meo: Meo, compact = false): HTMLElement {
  const read = () => { if (meo.note) say(meo.note, true); say(meo.chuan, !meo.note); say(meo.cong); if (meo.where) say(meo.where); if (meo.how) say(meo.how); };
  return h('div', { class: 'card meo' + (compact ? ' compact' : ''), role: 'button', tabindex: '0', on: { click: read } },
    h('b', {}, '💡 ' + meo.title),
    meo.note ? h('div', { class: 'meonote' }, '🔄 ' + meo.note) : null,
    h('div', {}, h('span', { class: 'mk' }, '📍 Vị trí chuẩn: '), meo.chuan),
    h('div', {}, h('span', { class: 'mk' }, '✨ Công thức: '), meo.cong),
    meo.code ? h('div', { class: 'meocode' }, h('span', { class: 'mk' }, '🔤 Ký hiệu: '), h('code', {}, meo.code)) : null,
    meo.where ? h('div', { class: 'meocase' }, h('span', { class: 'mk' }, '⭐ Viên đang ở: '), meo.where, ' ', h('span', { class: 'mk' }, '➜ '), meo.how ?? '') : null,
    h('div', { class: 'meolegend' }, ...LEGEND.map(([c, t]) => h('span', {}, h('code', {}, c), ' ', t))),
  );
}
/** Bảng ký hiệu chuẩn ↔ tên lượt theo tài liệu (nhìn từ phía trước). */
const LEGEND: [string, string][] = [
  ['R', 'Phải lên'], ["R'", 'Phải xuống'], ['L', 'Trái xuống'], ["L'", 'Trái lên'], ['U', 'Trên sang trái'], ["U'", 'Trên sang phải'],
  ['D', 'Dưới sang phải'], ["D'", 'Dưới sang trái'], ['F', 'Mặt trước quay phải'], ["F'", 'Mặt trước quay trái'], ['y', 'Quay cả khối sang trái'], ['2', 'làm 2 lần'],
];

/**
 * Vì sao phải cầm lại khối bằng y / y' (anh Cường 24/12: giải thích cho bé). Nói đúng lúc lượt tiếp theo là quay cả khối.
 * Tầng 1–3: theo mẹo của tầng (nhà ra trước). Tầng 4–7: thần chú luôn làm ở mặt trước và mặt phải.
 */
export const Y_WHAT: Record<string, string> = {
  y: 'Quay cả khối sang trái: mặt bên phải ra trước mặt con.',
  "y'": 'Quay cả khối sang phải: mặt bên trái ra trước mặt con.',
};
export const Y_WHY: Record<number, string> = {
  1: 'Vì sao? Để nhà của ngôi sao ra ngay trước mặt con. Mẹo đưa viên về nhà chỉ làm ở mặt trước.',
  2: 'Vì sao? Để nhà của viên góc ra góc trước bên phải. Thần chú số 1 chỉ đưa viên vào góc trước bên phải.',
  3: 'Vì sao? Để chữ T ra ngay trước mặt con. Thần chú sang phải, sang trái chỉ làm ở mặt trước.',
  4: 'Vì sao? Để chỗ cần sửa ra đúng chỗ thần chú làm việc. Thần chú luôn làm ở mặt trước và mặt phải.',
};
export const Y_SAFE = 'Quay cả khối thì không viên nào rời nhà, con chỉ cầm khối theo hướng khác thôi.';
/** Câu giải thích khi lượt tiếp theo là y / y'. */
export function yWhy(m: { base: string; turns: number } | undefined, stage: number): string[] | undefined {
  if (!m || m.base !== 'y') return undefined;
  return [Y_WHAT[m.turns === 1 ? 'y' : "y'"], Y_WHY[Math.min(stage, 4)], Y_SAFE];
}
