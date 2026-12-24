/**
 * Dấu hiệu nhận biết bằng hình (anh Cường 24/12: "Làm cho bé Bắp nhìn hình và hiểu").
 * Mỗi bước có vài dấu hiệu: con thấy hình gì → cầm thế nào → đọc thần chú nào. Đối chiếu với bộ giải (src/core/solver.ts)
 * và "Sổ mẹo theo tầng". Hình vẽ bằng ô màu: chữ in hoa = màu, chữ thường = ngôi sao (viên cần đưa), h = nhà, . = không cần để ý.
 */
import type { Color, CubeState } from '../core/cube';
import { signNow } from '../core/signNow';
export { signNow };
import { COLOR_CSS } from '../three/CubeView';
import { h } from './dom';
import { say } from '../voice';

type Faces = { top: string; front?: string; left?: string; right?: string };
/** Tầng trên nhìn từ trên xuống: mặt trên + hàng trên và tâm của 4 mặt bên (b, l, r, f: 3 ô hàng trên rồi tâm, theo hình vẽ). */
type LL = { top: string; b: string; l: string; r: string; f: string };
export interface Sign { id: string; title: string; see: string; hold: string; act: string; code?: string; f2l?: Faces; ll?: LL }

const F1: Sign[] = [
  { id: 'petal', title: 'Cánh hoa đứng trên tâm cùng màu', f2l: { top: '....Y..w.', front: '.r..R..h.', left: '....B....', right: '....G....' },
    see: 'Cánh trắng ở mặt trên, màu bên hông trùng tâm ngay dưới nó.', hold: 'Trắng ở dưới đáy, cánh đó ở phía trước.', act: 'Mặt trước quay 2 lần: cánh rơi xuống nhà.', code: 'F2' },
  { id: 'petal-off', title: 'Màu hông chưa trùng tâm', f2l: { top: '....Y..w.', front: '.g..R..h.', left: '....B....', right: '....G....' },
    see: 'Cánh trắng ở trên nhưng màu bên hông khác tâm ngay dưới.', hold: 'Trắng ở dưới đáy.', act: 'Gạt hàng trên đến khi màu hông trùng tâm, rồi quay 2 lần.', code: 'U … F2' },
  { id: 'side', title: 'Màu trắng nhìn ra ngang', f2l: { top: '....Y..r.', front: '.w..R..h.', left: '....B....', right: '....G....' },
    see: 'Viên có trắng nhưng trắng nhìn ra phía trước, không nhìn lên.', hold: 'Trắng ở dưới đáy.', act: 'Xoay 1 nấc mặt có màu trắng nhìn ra cho viên xuống tầng giữa, rồi đưa lên thành cánh hoa.', code: 'F …' },
];
const F2: Sign[] = [
  { id: 'above', title: 'Góc nằm ngay trên nhà', f2l: { top: '....Y...g', front: '..w.R...h', left: '....B....', right: 'r...G.h..' },
    see: 'Góc có màu trắng ở tầng trên, nằm ngay trên nhà của nó.', hold: 'Trắng ở dưới đáy, nhà ở góc trước bên phải.', act: 'Lặp thần chú số 1 đến khi góc vào nhà, trắng úp xuống đáy (1, 3 hoặc 5 lần).', code: "R U R' U'" },
  { id: 'not-above', title: 'Góc chưa ở trên nhà', f2l: { top: '....Y.g..', front: 'w...R...h', left: '..r.B....', right: '....G.h..' },
    see: 'Góc có trắng ở tầng trên nhưng chưa nằm trên nhà.', hold: 'Quay cả khối cho nhà ra trước bên phải.', act: 'Gạt hàng trên cho góc nằm ngay trên nhà, rồi lặp thần chú số 1.', code: "U … R U R' U'" },
  { id: 'stuck', title: 'Góc kẹt ở tầng dưới', f2l: { top: '....Y....', front: '....R...w', left: '....B....', right: '....G.g..' },
    see: 'Góc có trắng nằm ở tầng dưới nhưng sai chỗ hoặc trắng không úp xuống.', hold: 'Quay cả khối cho góc đó ra trước bên phải.', act: 'Làm thần chú số 1 một lần: góc lên tầng trên. Rồi làm như góc ở trên.', code: "R U R' U'" },
];
const F3: Sign[] = [
  { id: 't-right', title: 'Chữ T, đỉnh trùng tâm bên phải', f2l: { top: '....Y..g.', front: '.r..Rh...', left: '....B....', right: '...hG....' },
    see: 'Viên không có vàng đứng trên tâm cùng màu thành chữ T. Màu trên đỉnh trùng tâm bên phải.', hold: 'Chữ T ở mặt trước.', act: 'Thần chú sang phải.', code: "U R U' R' U' F' U F" },
  { id: 't-left', title: 'Chữ T, đỉnh trùng tâm bên trái', f2l: { top: '....Y..b.', front: '.r.hR....', left: '....Bh...', right: '....G....' },
    see: 'Chữ T ở mặt trước. Màu trên đỉnh trùng tâm bên trái.', hold: 'Chữ T ở mặt trước.', act: 'Thần chú sang trái.', code: "U' L' U L U F U' F'" },
  { id: 'mid-stuck', title: 'Viên kẹt ở tầng giữa', f2l: { top: '....Y....', front: '....Rg...', left: '....B....', right: '...rG....' },
    see: 'Viên tầng giữa nằm sai chỗ hoặc bị lật, không còn viên nào ở trên để làm chữ T.', hold: 'Quay cả khối cho viên đó ra trước bên phải.', act: 'Làm thần chú sang phải 1 lần cho viên lên tầng trên, rồi tìm chữ T.', code: "U R U' R' U' F' U F" },
];
const F4: Sign[] = [
  { id: 'dot', title: 'Chỉ có chấm vàng', ll: { top: '....Y....', b: '...O', l: '...B', r: '...G', f: '...R' },
    see: 'Mặt trên chỉ có chấm vàng ở giữa.', hold: 'Vàng ở trên, cầm sao cũng được.', act: 'Thần chú số 4 một lần, rồi nhìn lại.', code: "F R U R' U' F'" },
  { id: 'L', title: 'Chữ L', ll: { top: '.Y.YY....', b: '...O', l: '...B', r: '...G', f: '...R' },
    see: 'Vàng ở giữa và 2 cánh cạnh nhau thành chữ L.', hold: 'Gạt hàng trên cho chữ L ở phía sau bên trái, đúng như hình.', act: 'Thần chú số 4: thành đường ngang. Làm thêm 1 lần nữa.', code: "F R U R' U' F'" },
  { id: 'line', title: 'Đường thẳng', ll: { top: '...YYY...', b: '...O', l: '...B', r: '...G', f: '...R' },
    see: 'Vàng thành một đường thẳng qua giữa.', hold: 'Gạt hàng trên cho đường nằm ngang (trái sang phải).', act: 'Thần chú số 4 một lần.', code: "F R U R' U' F'" },
  { id: 'cross', title: 'Dấu cộng: xong!', ll: { top: '.Y.YYY.Y.', b: '...O', l: '...B', r: '...G', f: '...R' },
    see: 'Có dấu cộng vàng.', hold: '', act: 'Xong chữ thập vàng, sang bước sau.' },
];
const F5: Sign[] = [
  { id: 'adj', title: '2 cánh cạnh nhau khớp màu', ll: { top: '.Y.YYY.Y.', b: '.O.O', l: '.R.B', r: '.G.G', f: '.B.R' },
    see: '2 cánh nằm cạnh nhau có màu trùng tâm bên dưới.', hold: 'Quay cả khối cho 2 cánh đó ở phía sau và bên phải.', act: 'Thần chú số 5.', code: "R U R' U R U2 R' U" },
  { id: 'opp', title: '2 cánh đối nhau khớp màu', ll: { top: '.Y.YYY.Y.', b: '.O.O', l: '.G.B', r: '.B.G', f: '.R.R' },
    see: '2 cánh khớp màu nằm đối diện nhau.', hold: 'Cầm sao cũng được.', act: 'Thần chú số 5 một lần, rồi nhìn lại: sẽ có 2 cánh cạnh nhau.', code: "R U R' U R U2 R' U" },
  { id: 'none', title: 'Chưa thấy 2 cánh khớp', ll: { top: '.Y.YYY.Y.', b: '.B.O', l: '.O.B', r: '.R.G', f: '.G.R' },
    see: 'Chưa có 2 cánh nào trùng tâm.', hold: 'Vàng ở trên.', act: 'Gạt hàng trên đến khi có ít nhất 2 cánh khớp màu tâm.', code: 'U' },
];
const F6: Sign[] = [
  { id: 'one', title: 'Một góc đúng chỗ', ll: { top: '.Y.YYY.Yr', b: '.O.O', l: '.B.B', r: '.GyG', f: '.RgR' },
    see: 'Một góc có đủ 3 màu của 3 tâm quanh nó (vàng nhìn đâu cũng được).', hold: 'Quay cả khối cho góc đó ở trên, bên phải, phía trước.', act: 'Thần chú số 6. Lặp đến khi cả 4 góc đúng chỗ.', code: "U R U' L' U R' U' L" },
  { id: 'none6', title: 'Chưa góc nào đúng chỗ', ll: { top: '.Y.YYY.YB', b: '.O.O', l: '.B.B', r: '.GOG', f: '.RYR' },
    see: 'Không góc nào có đủ 3 màu của 3 tâm quanh nó.', hold: 'Cầm sao cũng được.', act: 'Thần chú số 6 một lần, sẽ có một góc đúng chỗ.', code: "U R U' L' U R' U' L" },
];
const F7: Sign[] = [
  { id: 'twist', title: 'Góc trước-phải chưa có vàng ở trên', ll: { top: 'YYYYYYYYg', b: 'OOOO', l: 'BBBB', r: 'GGrG', f: 'RRyR' },
    see: 'Góc ở trên, bên phải, phía trước: màu vàng chưa nhìn lên.', hold: 'Góc đó ở trên, bên phải, phía trước.', act: 'Lặp thần chú số 7 đến khi vàng nhìn lên (2 hoặc 4 lần). Hai tầng dưới trông như hỏng là bình thường.', code: "R' D' R D" },
  { id: 'next', title: 'Góc này xong, còn góc khác', ll: { top: 'YYYYYYbYY', b: 'OOOO', l: 'BBrB', r: 'GGGG', f: 'yRRR' },
    see: 'Góc trước-phải đã có vàng nhìn lên, còn góc khác chưa.', hold: 'Giữ nguyên tay cầm, không quay cả khối!', act: 'Chỉ gạt hàng trên cho góc chưa xong vào chỗ trên, bên phải, phía trước, rồi lặp thần chú số 7.', code: 'U' },
];
export const SIGNS: Record<number, Sign[]> = { 1: F1, 2: F2, 3: F3, 4: F4, 5: F5, 6: F6, 7: F7 };

const fill = (ch: string) => {
  if (ch === '.' ) return '#D5DAE4';
  if (ch === 'h') return '#FFFFFF';
  return COLOR_CSS[ch.toUpperCase() as Color] ?? '#D5DAE4';
};
function sticker(x: number, y: number, w: number, hh: number, ch: string): string {
  if (ch === '_') return '';
  const star = ch !== '.' && ch !== 'h' && ch === ch.toLowerCase();
  let out = `<rect x="${x}" y="${y}" width="${w}" height="${hh}" rx="2.5" fill="${fill(ch)}" stroke="${ch === 'h' ? '#2F6FEB' : '#1B1F2A'}" stroke-width="${ch === 'h' ? 1.6 : 1.2}"${ch === 'h' ? ' stroke-dasharray="3 2"' : ''}/>`;
  const cx = x + w / 2, cy = y + hh / 2, k = Math.min(w, hh) / 16;
  if (ch === 'h') out += `<path transform="translate(${cx} ${cy}) scale(${k})" d="M-5 1 L0 -4.5 L5 1 M-3.5 0 V5 H3.5 V0" fill="none" stroke="#2F6FEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`;
  if (star) out += `<rect x="${x - 1.4}" y="${y - 1.4}" width="${w + 2.8}" height="${hh + 2.8}" rx="3.5" fill="none" stroke="#E8590C" stroke-width="2.4"/><text x="${x + w + 1}" y="${y + 4.5}" text-anchor="middle" font-size="9" fill="#FFC21A" stroke="#E8590C" stroke-width="0.9" paint-order="stroke">★</text>`;
  return out;
}
function face(x: number, y: number, c: number, s9: string): string {
  let o = '';
  for (let i = 0; i < 9; i++) o += sticker(x + (i % 3) * c, y + Math.floor(i / 3) * c, c - 2, c - 2, s9[i] ?? '.');
  return o;
}
/** Hình của một dấu hiệu (SVG). */
export function signSvg(sg: Sign, size = 120): HTMLElement {
  let body = '', vb = '';
  if (sg.ll) {
    const c = 18, t = 11, o = 2 * t + 6, L = sg.ll;
    body += face(o, o, c, L.top);
    // hàng trên của mặt sau (trên hình), trước (dưới), trái, phải; rồi ô tâm ngay ngoài
    for (let i = 0; i < 3; i++) {
      body += sticker(o + i * c, o - t - 2, c - 2, t - 1, L.b[i]);
      body += sticker(o + i * c, o + 3 * c + 1, c - 2, t - 1, L.f[i]);
      body += sticker(o - t - 2, o + i * c, t - 1, c - 2, L.l[i]);
      body += sticker(o + 3 * c + 1, o + i * c, t - 1, c - 2, L.r[i]);
    }
    body += sticker(o + c, o - 2 * t - 3, c - 2, t - 1, L.b[3]) + sticker(o + c, o + 3 * c + t + 2, c - 2, t - 1, L.f[3]);
    body += sticker(o - 2 * t - 3, o + c, t - 1, c - 2, L.l[3]) + sticker(o + 3 * c + t + 2, o + c, t - 1, c - 2, L.r[3]);
    const W = 2 * o + 3 * c;
    body += `<text x="${W / 2}" y="${W + 12}" text-anchor="middle" font-size="10" font-weight="800" fill="#55607A" font-family="Nunito, sans-serif">▲ phía con</text>`;
    vb = `0 0 ${W} ${W + 16}`;
  } else if (sg.f2l) {
    const c = 16, F = sg.f2l, W = 9 * c + 4;
    body += face(3 * c + 2, 0, c, F.top);
    body += face(0, 3 * c + 2, c, F.left ?? '.........') + face(3 * c + 2, 3 * c + 2, c, F.front ?? '.........') + face(6 * c + 4, 3 * c + 2, c, F.right ?? '.........');
    body += `<text x="${3 * c + 2 + 1.5 * c}" y="${6 * c + 14}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#55607A" font-family="Nunito, sans-serif">mặt trước</text>`;
    body += `<text x="${1.5 * c}" y="${6 * c + 14}" text-anchor="middle" font-size="9" fill="#55607A" font-family="Nunito, sans-serif">trái</text><text x="${7.5 * c + 4}" y="${6 * c + 14}" text-anchor="middle" font-size="9" fill="#55607A" font-family="Nunito, sans-serif">phải</text>`;
    body += `<text x="${3 * c - 2}" y="${1.5 * c + 4}" text-anchor="end" font-size="9" fill="#55607A" font-family="Nunito, sans-serif">trên</text>`;
    vb = `0 0 ${W} ${6 * c + 18}`;
  }
  const el = h('span', { class: 'signpic', 'aria-hidden': 'true' });
  el.innerHTML = `<svg viewBox="${vb}" width="${size}" style="max-width:100%;height:auto">${body}</svg>`;
  return el;
}

/** Một thẻ dấu hiệu: hình + 3 câu "thấy / cầm / làm". Chạm thì cô đọc. */
export function signCard(sg: Sign, now = false): HTMLElement {
  const read = () => { say(sg.title, true); say('Con thấy: ' + sg.see); if (sg.hold) say('Cầm: ' + sg.hold); say('Làm: ' + sg.act); };
  return h('div', { class: 'card sign' + (now ? ' now' : ''), role: 'button', tabindex: '0', 'aria-label': sg.title, on: { click: read } },
    signSvg(sg, sg.ll ? 110 : 150),
    h('div', { class: 'signtxt' },
      h('b', {}, (now ? '👉 ' : '') + sg.title),
      h('div', {}, h('span', { class: 'mk' }, '👀 '), sg.see),
      sg.hold ? h('div', {}, h('span', { class: 'mk' }, '✋ '), sg.hold) : null,
      h('div', {}, h('span', { class: 'mk' }, '✨ '), sg.act),
      sg.code ? h('code', {}, sg.code) : null,
    ));
}
/** Các thẻ dấu hiệu của một bước; dấu hiệu đang thấy lên đầu, có 👉. */
export function signList(stage: number, now?: string): HTMLElement {
  const list = [...SIGNS[stage]].sort((a, b) => Number(b.id === now) - Number(a.id === now));
  return h('div', { class: 'signs' }, h('div', { class: 'signhead' }, '🔎 Dấu hiệu: con thấy hình gì? Cầm thế nào? Làm gì?'), ...list.map((sg) => signCard(sg, sg.id === now)));
}

const STAGE_TITLE: Record<number, string> = {
  1: '1. Chữ thập trắng', 2: '2. Góc trắng', 3: '3. Tầng giữa', 4: '4. Chữ thập vàng', 5: '5. Khớp màu cánh vàng', 6: '6. Góc vàng về chỗ', 7: '7. Xoay góc vàng',
};
/** Màn xem tất cả dấu hiệu của 7 bước. */
export function signsScreen(onBack: () => void, topBar: (t: string, b: () => void) => HTMLElement, teacher: (a: string, b: string, s: boolean) => HTMLElement) {
  return {
    el: h('div', { class: 'screen signscreen' },
      topBar('Dấu hiệu nhận biết', onBack),
      h('div', { class: 'col scroll' },
        teacher('Nhìn hình, biết làm gì', 'Mỗi bước: con thấy hình gì, cầm thế nào, rồi đọc thần chú nào. Chạm vào thẻ để cô đọc. ⭐ là viên cần đưa, 🏠 là nhà, ô xám là chỗ không cần để ý.', false),
        ...[1, 2, 3, 4, 5, 6, 7].flatMap((st) => [h('div', { class: 'signstage' }, STAGE_TITLE[st] + (st <= 3 ? ' (trắng ở dưới)' : ' (vàng ở trên)')), h('div', { class: 'signgrid' }, ...SIGNS[st].map((sg) => signCard(sg)))]),
      ),
    ),
  };
}
