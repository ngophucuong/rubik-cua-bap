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
export interface Sign { id: string; title: string; see: string; hold: string; act: string; code?: string; f2l?: Faces; ll?: LL; view?: 'right' | 'left'; back?: boolean; emoji?: string }

const F1: Sign[] = [
  { id: 'petal', title: 'Cánh hoa đứng trên tâm cùng màu', f2l: { top: '....Y..w.', front: '.r..R..h.', left: '....B....', right: '....G....' },
    see: 'Cánh trắng ở mặt trên, màu bên hông trùng tâm ngay dưới nó.', hold: 'Trắng ở dưới đáy, cánh đó ở phía trước.', act: 'Mặt trước quay 2 lần: cánh rơi xuống nhà.', code: 'F2' },
  { id: 'petal-off', title: 'Màu hông chưa trùng tâm', f2l: { top: '....Y..w.', front: '.g..R..h.', left: '....B....', right: '....G....' },
    see: 'Cánh trắng ở trên nhưng màu bên hông khác tâm ngay dưới.', hold: 'Trắng ở dưới đáy.', act: 'Gạt hàng trên đến khi màu hông trùng tâm, rồi quay 2 lần.', code: 'U … F2' },
  { id: 'side', title: 'Màu trắng nhìn ra ngang', f2l: { top: '....Y..r.', front: '.w..R..h.', left: '....B....', right: '....G....' },
    see: 'Viên có trắng nhưng trắng nhìn ra phía trước, không nhìn lên.', hold: 'Trắng ở dưới đáy.', act: 'Xoay 1 nấc mặt có màu trắng nhìn ra cho viên xuống tầng giữa, rồi đưa lên thành cánh hoa.', code: 'F …' },
];
const F2: Sign[] = [
  { id: 'above-r', title: 'Ô trắng nhìn sang phải: 1 lần', f2l: { top: '....Y...g', front: '..r.R...h', left: '....B....', right: 'w...G.h..' },
    see: 'Góc ngay trên nhà, ô trắng nhìn sang bên phải.', hold: 'Trắng ở dưới đáy, nhà ở góc trước bên phải.', act: 'Thần chú số 1 một lần: góc chui xuống nhà.', code: "R U R' U'" },
  { id: 'above-u', title: 'Ô trắng nhìn lên trên: 3 lần', f2l: { top: '....Y...w', front: '..g.R...h', left: '....B....', right: 'r...G.h..' },
    see: 'Góc ngay trên nhà, ô trắng nhìn lên trên.', hold: 'Trắng ở dưới đáy, nhà ở góc trước bên phải.', act: 'Thần chú số 1 ba lần.', code: "R U R' U' ×3" },
  { id: 'above-f', title: 'Ô trắng nhìn ra trước: 5 lần', f2l: { top: '....Y...r', front: '..w.R...h', left: '....B....', right: 'g...G.h..' },
    see: 'Góc ngay trên nhà, ô trắng nhìn ra phía trước, về phía con.', hold: 'Trắng ở dưới đáy, nhà ở góc trước bên phải.', act: 'Thần chú số 1 năm lần.', code: "R U R' U' ×5" },
  { id: 'not-above', title: 'Góc chưa ở trên nhà', f2l: { top: '....Y.g..', front: 'w...R...h', left: '..r.B....', right: '....G.h..' },
    see: 'Góc có trắng ở tầng trên nhưng chưa nằm trên nhà.', hold: 'Quay cả khối cho nhà ra trước bên phải.', act: 'Gạt hàng trên cho góc nằm ngay trên nhà, rồi lặp thần chú số 1.', code: "U … R U R' U'" },
  { id: 'stuck', title: 'Góc kẹt ở tầng dưới', f2l: { top: '....Y....', front: '....R...w', left: '....B....', right: '....G.g..' },
    see: 'Góc có trắng nằm ở tầng dưới nhưng sai chỗ hoặc trắng không úp xuống.', hold: 'Quay cả khối cho góc đó ra trước bên phải.', act: 'Làm thần chú số 1 một lần: góc lên tầng trên. Rồi làm như góc ở trên.', code: "R U R' U'" },
];
const F3: Sign[] = [
  { id: 't-right', title: 'Chữ T, đỉnh trùng tâm bên phải', f2l: { top: '....Y..g.', front: '.r..Rh...', left: '....B....', right: '...hG....' },
    see: 'Viên không có vàng đứng trên tâm cùng màu thành chữ T. Màu trên đỉnh trùng tâm bên phải.', hold: 'Chữ T ở mặt trước.', act: 'Thần chú sang phải: gạt trên sang trái, thần chú số 1 tay phải, quay cả khối sang trái, thần chú tay trái.', code: "U · R U R' U' · y · L' U' L U" },
  { id: 't-left', view: 'left', title: 'Chữ T, đỉnh trùng tâm bên trái', f2l: { top: '....Y..b.', front: '.r.hR....', left: '....Bh...', right: '....G....' },
    see: 'Chữ T ở mặt trước. Màu trên đỉnh trùng tâm bên trái.', hold: 'Chữ T ở mặt trước.', act: 'Thần chú sang trái: gạt trên sang phải, thần chú tay trái, quay cả khối sang phải, thần chú số 1 tay phải.', code: "U' · L' U' L U · y' · R U R' U'" },
  { id: 'mid-stuck', title: 'Viên kẹt ở tầng giữa', f2l: { top: '....Y....', front: '....Rg...', left: '....B....', right: '...rG....' },
    see: 'Viên tầng giữa nằm sai chỗ hoặc bị lật, không còn viên nào ở trên để làm chữ T.', hold: 'Quay cả khối cho viên đó ra trước bên phải.', act: 'Làm thần chú sang phải 1 lần cho viên lên tầng trên, rồi tìm chữ T.', code: "U · R U R' U' · y · L' U' L U" },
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
  { id: 'adj', back: true, title: '2 cánh cạnh nhau khớp màu', ll: { top: '.Y.YYY.Y.', b: '.O.O', l: '.R.B', r: '.G.G', f: '.B.R' },
    see: '2 cánh nằm cạnh nhau có màu trùng tâm bên dưới.', hold: 'Quay cả khối cho 2 cánh đó ở phía sau và bên phải.', act: 'Thần chú số 5.', code: "R U R' U R U2 R' U" },
  { id: 'opp', back: true, title: '2 cánh đối nhau khớp màu', ll: { top: '.Y.YYY.Y.', b: '.O.O', l: '.G.B', r: '.B.G', f: '.R.R' },
    see: '2 cánh khớp màu nằm đối diện nhau.', hold: 'Cầm sao cũng được.', act: 'Thần chú số 5 một lần, rồi nhìn lại: sẽ có 2 cánh cạnh nhau.', code: "R U R' U R U2 R' U" },
  { id: 'none', back: true, title: 'Chưa thấy 2 cánh khớp', ll: { top: '.Y.YYY.Y.', b: '.B.O', l: '.O.B', r: '.R.G', f: '.G.R' },
    see: 'Chưa có 2 cánh nào trùng tâm.', hold: 'Vàng ở trên.', act: 'Gạt hàng trên đến khi có ít nhất 2 cánh khớp màu tâm.', code: 'U' },
];
const F6: Sign[] = [
  { id: 'one', title: 'Một góc đúng chỗ', ll: { top: '.Y.YYY.Yr', b: '.O.O', l: '.B.B', r: '.GyG', f: '.RgR' },
    see: 'Một góc có đủ 3 màu của 3 tâm quanh nó (vàng nhìn đâu cũng được).', hold: 'Quay cả khối cho góc đó ở trên, bên phải, phía trước.', act: 'Thần chú số 6. Lặp đến khi cả 4 góc đúng chỗ.', code: "U R U' L' U R' U' L" },
  { id: 'none6', title: 'Chưa góc nào đúng chỗ', ll: { top: '.Y.YYY.YB', b: '.O.O', l: '.B.B', r: '.GOG', f: '.RYR' },
    see: 'Không góc nào có đủ 3 màu của 3 tâm quanh nó.', hold: 'Cầm sao cũng được.', act: 'Thần chú số 6 một lần, sẽ có một góc đúng chỗ.', code: "U R U' L' U R' U' L" },
];
const F7: Sign[] = [
  { id: 'flip7', title: 'Vàng đang ở trên: lật xuống đáy', ll: { top: 'YYYYYYYY.', b: 'OOOO', l: 'BBBB', r: '..GG', f: 'RR.R' },
    see: 'Mặt vàng đang ở trên, còn góc vàng chưa xoay đúng.', hold: 'Lật cả khối cho vàng úp xuống đáy, mặt trước vẫn quay về phía con. Từ giờ giữ nguyên tay cầm đến hết!', act: 'Bấm 🔄 Lật cả khối.', code: 'z2' },
  { id: 'right', title: 'Vàng nhìn sang phải: 2 lần', f2l: { top: 'WWWWWWWWW', front: 'RRRRRR..g', right: 'GGGGGGy..', left: 'BBBBBB...' },
    see: 'Góc dưới, trước, phải (ngôi sao): màu vàng nhìn sang bên phải.', hold: 'Vàng úp đáy, mặt trước giữ nguyên. Góc đang làm luôn ở dưới, trước, phải.', act: 'Thần chú số 1 hai lần. Hai tầng trên trông như hỏng là bình thường.', code: "R U R' U' ×2" },
  { id: 'front', title: 'Vàng nhìn ra trước: 4 lần', f2l: { top: 'WWWWWWWWW', front: 'RRRRRR..y', right: 'GGGGGGr..', left: 'BBBBBB...' },
    see: 'Góc dưới, trước, phải (ngôi sao): màu vàng nhìn ra phía trước, về phía con.', hold: 'Vàng úp đáy, mặt trước giữ nguyên. Góc đang làm luôn ở dưới, trước, phải.', act: 'Thần chú số 1 bốn lần. Làm trọn đủ 4 lần dù thấy màu lạ.', code: "R U R' U' ×4" },
  { id: 'next', title: 'Góc này xong: chỉ xoay tầng đáy', f2l: { top: 'WWWWWWWWW', front: 'RRRRRR..r', right: 'GGGGGGg..', left: 'BBBBBB...' },
    see: 'Góc dưới, trước, phải không còn vàng ở trước hay ở phải: vàng đã úp xuống đáy.', hold: 'Giữ nguyên tay cầm, KHÔNG quay cả khối!', act: 'Chỉ xoay tầng đáy một nấc (Dưới sang phải) cho góc tiếp theo vào chỗ ngôi sao, rồi nhìn lại. Đủ 4 góc thì xoay tầng đáy cho khớp màu.', code: 'D' },
];
export const SIGNS: Record<number, Sign[]> = { 1: F1, 2: F2, 3: F3, 4: F4, 5: F5, 6: F6, 7: F7 };
/** Con bị lạc: lỗi hay gặp ở từng bước, mỗi lỗi một hình và cách gỡ (ý từ trang Pure Cube /fix, tự viết lại theo cách giải của app). */
const L1: Sign[] = [
  { id: 'knock', title: 'Lên cánh mới, cánh cũ bị rơi', f2l: { top: '.w.wY....', front: '...wR....', left: '....Bo...', right: '....G....' },
    see: 'Định xoay mặt hông cho cánh trắng lên, nhưng chỗ ngay trên nó đã có cánh trắng khác.', hold: 'Vàng ở trên.', act: 'Trước khi xoay mặt hông, gạt hàng trên cho chỗ đó trống (không có cánh trắng), rồi mới đưa cánh lên.', code: 'U … rồi xoay mặt hông' },
  { id: 'cross-off', title: 'Chữ thập trắng xong mà màu hông lệch', f2l: { top: '....Y....', front: '....R..g.', left: '....B....', right: '....G....' },
    see: 'Mặt trắng ở dưới có dấu cộng, nhưng màu bên hông một cánh khác màu tâm ngay trên nó.', hold: 'Quay cả khối cho cánh lệch ở phía trước.', act: 'Mặt trước quay 2 lần cho cánh lên lại hàng trên. Gạt hàng trên đến khi màu hông trùng tâm, rồi quay mặt đó 2 lần.', code: 'F2 · U … · F2' },
];
const L2: Sign[] = [
  { id: 'corner-off', title: 'Góc trắng úp đáy mà màu hông lệch', f2l: { top: '....Y....', front: '....R...b', left: '....B....', right: '....G.o..' },
    see: 'Trắng đã úp xuống đáy nhưng 2 màu hông của góc khác 2 tâm bên cạnh: góc nằm nhầm nhà.', hold: 'Quay cả khối cho góc đó ra trước bên phải, trắng ở dưới.', act: 'Thần chú số 1 một lần cho góc lên hàng trên. Gạt hàng trên cho góc nằm trên đúng nhà, rồi đếm 1, 3 hay 5 lần như dấu hiệu.', code: "R U R' U' · U … · R U R' U'" },
];
const L3: Sign[] = [
  { id: 'all-yellow', title: 'Hàng trên viên nào cũng có vàng', f2l: { top: '.Y.YYY.Y.', front: '....Rg...', left: '....B....', right: '...rG....' },
    see: 'Không tìm được chữ T vì mọi viên cạnh ở hàng trên đều có vàng. Còn viên tầng giữa nằm sai chỗ hoặc bị lật.', hold: 'Quay cả khối cho viên sai ra trước bên phải.', act: 'Làm thần chú sang phải 1 lần cho viên sai bật lên hàng trên. Rồi gạt hàng trên tìm chữ T ngược.', code: "U · R U R' U' · y · L' U' L U" },
  { id: 'flipped', title: 'Viên vào nhà mà 2 màu bị ngược', f2l: { top: '....Y....', front: '....Rg...', left: '....B....', right: '...rG....' },
    see: 'Viên đã vào tầng giữa nhưng màu nằm ngược: đỏ nhìn sang phải, xanh nhìn ra trước. Thường do nhìn nhầm màu đỉnh, làm nhầm bên.', hold: 'Quay cả khối cho viên đó ra trước bên phải.', act: 'Làm thần chú sang phải 1 lần cho viên lên hàng trên. Tạo lại chữ T ngược, nhìn kỹ màu đỉnh trùng tâm bên nào rồi làm bên đó.', code: "U · R U R' U' · y · L' U' L U" },
];
const L4: Sign[] = [
  { id: 'L-wrong', title: 'Có chữ L mà làm mãi vẫn chữ L', ll: { top: '.Y..YY...', b: '...O', l: '...B', r: '...G', f: '...R' },
    see: 'Chữ L đang ở phía sau bên phải. Cầm thế này thì làm thần chú số 4 bao nhiêu lần cũng vẫn ra chữ L.', hold: 'Gạt hàng trên cho chữ L nằm ở phía sau bên trái.', act: 'Cầm đúng chỗ rồi làm thần chú số 4: ra đường ngang. Làm thêm 1 lần: ra dấu cộng.', code: "U … F R U R' U' F'" },
];
const L5: Sign[] = [
  { id: 'adj-wrong', back: true, title: '2 cánh khớp nằm sai phía', ll: { top: '.Y.YYY.Y.', b: '.G.O', l: '.B.B', r: '.O.G', f: '.R.R' },
    see: '2 cánh khớp màu đang ở phía trước và bên trái. Làm thần chú số 5 lúc này sẽ lạc.', hold: 'Quay cả khối cho 2 cánh khớp ra phía sau và bên phải.', act: 'Cầm đúng rồi mới làm thần chú số 5.', code: "y2 · R U R' U R U2 R' U" },
];
const L7: Sign[] = [
  { id: 'messy', title: 'Hai tầng trên rối tung giữa chừng', f2l: { top: 'WWRWWWWGW', front: 'RRYRRBRR.', right: 'GOGGGGy..', left: 'BBBBBB...' },
    see: 'Đang xoay góc vàng thì mặt trắng và tầng giữa trông như hỏng.', hold: 'Giữ nguyên tay cầm, vàng vẫn úp đáy.', act: 'Bình thường! Làm đủ 2 hoặc 4 lần thần chú cho góc đó, chỉ xoay tầng đáy giữa các góc. Xong cả 4 góc là hai tầng trên tự lành.', code: "R U R' U' · D" },
  { id: 'regrip', emoji: '🙌', title: 'Lỡ quay cả khối hoặc buông tay giữa chừng', see: 'Đang dở một góc thì con xoay cả khối, hoặc đặt khối xuống và quên mặt nào ở trước.', hold: 'Vàng úp đáy, quay lại đúng mặt trước lúc nãy nếu con còn nhớ.', act: 'Nhớ được thì làm tiếp cho đủ số lần. Không nhớ thì vào Con bị lạc – tìm đường về nhà, chụp lại khối để cô tìm đường mới.' },
  { id: 'twisted', emoji: '🧩', title: 'Xong 4 góc mà hai tầng trên vẫn hỏng', see: 'Đã làm hết 4 góc mà mặt trắng chưa lành lại.', hold: '', act: 'Thường là đếm nhầm số lần. Chụp lại khối để cô tìm đường. Nếu chỉ còn đúng 1 góc bị xoay lệch, có thể ai đó đã vặn góc bằng tay: nhờ bố vặn lại cho đúng.' },
];
export const LOST: Record<number, Sign[]> = { 1: L1, 2: L2, 3: L3, 4: L4, 5: L5, 6: [], 7: L7 };


const fill = (ch: string) => {
  if (ch === '.' ) return '#D5DAE4';
  if (ch === 'h') return '#FFFFFF';
  return COLOR_CSS[ch.toUpperCase() as Color] ?? '#D5DAE4';
};
type V3 = [number, number, number];
type FaceKey = 'U' | 'F' | 'R' | 'L' | 'B';
/** Ô thứ i (hàng*3+cột) của mặt, theo cách viết dữ liệu: 4 góc trong không gian (x phải, y lên, z trước; khối cạnh 3). */
function quad(fk: FaceKey, i: number): V3[] {
  const r = Math.floor(i / 3), c = i % 3, a = -1.5;
  switch (fk) {
    case 'U': return [[a + c, 1.5, a + r], [a + c + 1, 1.5, a + r], [a + c + 1, 1.5, a + r + 1], [a + c, 1.5, a + r + 1]];
    case 'F': return [[a + c, 1.5 - r, 1.5], [a + c + 1, 1.5 - r, 1.5], [a + c + 1, 0.5 - r, 1.5], [a + c, 0.5 - r, 1.5]];
    case 'R': return [[1.5, 1.5 - r, 1.5 - c], [1.5, 1.5 - r, 0.5 - c], [1.5, 0.5 - r, 0.5 - c], [1.5, 0.5 - r, 1.5 - c]];
    case 'L': return [[-1.5, 1.5 - r, a + c], [-1.5, 1.5 - r, a + c + 1], [-1.5, 0.5 - r, a + c + 1], [-1.5, 0.5 - r, a + c]];
    case 'B': return [[1.5 - c, 1.5 - r, -1.5], [0.5 - c, 1.5 - r, -1.5], [0.5 - c, 0.5 - r, -1.5], [1.5 - c, 0.5 - r, -1.5]];
  }
}
/** Hướng nhìn: 'right' thấy trên-trước-phải; 'left' thấy trên-trái-trước; 'back' thấy trên-sau-trái. */
type View = 'right' | 'left' | 'back';
const ROT: Record<View, (p: V3) => V3> = { right: (p) => p, left: (p) => [p[2], p[1], -p[0]], back: (p) => [-p[0], p[1], -p[2]] };
const VISIBLE: Record<View, FaceKey[]> = { right: ['U', 'F', 'R'], left: ['U', 'L', 'F'], back: ['U', 'B', 'L'] };

/** Khối 3D (nhìn chéo từ trên) của một dấu hiệu. */
function isoSvg(faces: Partial<Record<FaceKey, string>>, view: View, size: number, label?: string): string {
  const k = 13, cx = 3 * k * 0.866 + 4, cy = 3.2 * k;
  const pr = (p0: V3) => { const p = ROT[view](p0); return [cx + (p[0] - p[2]) * 0.866 * k, cy - p[1] * k * 1.0 + (p[0] + p[2]) * 0.5 * k] as const; };
  let body = '';
  // thân khối màu đen
  for (const fk of VISIBLE[view]) {
    const q = [quad(fk, 0)[0], quad(fk, 2)[1], quad(fk, 8)[2], quad(fk, 6)[3]].map(pr);
    body += `<polygon points="${q.map((x) => x.join(',')).join(' ')}" fill="#1B1F2A" stroke="#1B1F2A" stroke-width="3" stroke-linejoin="round"/>`;
  }
  const marks: string[] = [];
  for (const fk of VISIBLE[view]) {
    const str = faces[fk] ?? '.........';
    for (let i = 0; i < 9; i++) {
      const ch = str[i] ?? '.';
      const q = quad(fk, i);
      const m: V3 = [0, 1, 2].map((d) => q.reduce((t, p) => t + p[d], 0) / 4) as V3;
      const ins = q.map((p) => p.map((v, d) => m[d] + (v - m[d]) * 0.8) as V3).map(pr);
      const pts = ins.map((x) => x.join(',')).join(' ');
      const home = ch === 'h';
      const star = ch !== '.' && !home && ch === ch.toLowerCase();
      body += `<polygon points="${pts}" fill="${fill(ch)}" stroke="${home ? '#2F6FEB' : 'none'}" stroke-width="1.4"${home ? ' stroke-dasharray="2.5 1.8"' : ''} stroke-linejoin="round"/>`;
      const [mx, my] = pr(m);
      if (star) marks.push(`<polygon points="${pts}" fill="none" stroke="#E8590C" stroke-width="2.2" stroke-linejoin="round"/><text x="${mx}" y="${my + 3.2}" text-anchor="middle" font-size="9" fill="#FFC21A" stroke="#7A2E00" stroke-width="0.7" paint-order="stroke">★</text>`);
      if (home) marks.push(`<path transform="translate(${mx} ${my}) scale(0.75)" d="M-5 1 L0 -4.5 L5 1 M-3.5 0 V5 H3.5 V0" fill="none" stroke="#2F6FEB" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`);
    }
  }
  const W = 2 * cx, H = 6.4 * k + (label ? 12 : 0);
  const lab = label ? `<text x="${cx}" y="${H - 2}" text-anchor="middle" font-size="9.5" font-weight="800" fill="#55607A" font-family="Nunito, sans-serif">${label}</text>` : '';
  return `<svg viewBox="0 0 ${W.toFixed(1)} ${H.toFixed(1)}" width="${size}" style="max-width:100%;height:auto">${body}${marks.join('')}${lab}</svg>`;
}
const rev = (x: string) => x.split('').reverse().join('');
/** Tầng trên (dữ liệu nhìn từ trên xuống) thành các mặt 3D; 2 tầng dưới đã xong nên tô màu tâm. */
function llFaces(L: LL): Partial<Record<FaceKey, string>> {
  const side = (row: string, c: string) => row + c.repeat(6);
  return { U: L.top, F: side(L.f.slice(0, 3), L.f[3]), R: side(rev(L.r.slice(0, 3)), L.r[3]), B: side(rev(L.b.slice(0, 3)), L.b[3]), L: side(L.l.slice(0, 3), L.l[3]) };
}
/** Hình của một dấu hiệu: khối 3D. Bước 5 cần thấy cả 4 mặt nên vẽ thêm khối nhìn từ phía sau. */
export function signSvg(sg: Sign, size = 120): HTMLElement {
  let html = '';
  if (sg.ll) {
    const f = llFaces(sg.ll);
    html = sg.back ? isoSvg(f, 'right', size * 0.75, 'phía trước') + isoSvg(f, 'back', size * 0.75, 'quay ra sau') : isoSvg(f, 'right', size);
  } else if (sg.f2l) {
    const F = sg.f2l;
    html = isoSvg({ U: F.top, F: F.front, R: F.right, L: F.left }, sg.view ?? 'right', size);
  }
  const el = h('span', { class: 'signpic' + (sg.back ? ' two' : ''), 'aria-hidden': 'true' });
  if (!html && sg.emoji) { el.textContent = sg.emoji; el.classList.add('emo'); return el; }
  el.innerHTML = html;
  return el;
}

/** Một thẻ dấu hiệu: hình + 3 câu "thấy / cầm / làm". Chạm thì cô đọc. */
export function signCard(sg: Sign, now = false, lost = false): HTMLElement {
  const read = () => { say(sg.title, true); say('Con thấy: ' + sg.see); if (sg.hold) say('Cầm: ' + sg.hold); say((lost ? 'Cách gỡ: ' : 'Làm: ') + sg.act); };
  return h('div', { class: 'card sign' + (lost ? ' lost' : '') + (now ? ' now' : '') + (sg.back ? ' wide' : ''), role: 'button', tabindex: '0', 'aria-label': sg.title, on: { click: read } },
    signSvg(sg, sg.back ? 210 : 120),
    h('div', { class: 'signtxt' },
      h('b', {}, (now ? '👉 ' : '') + sg.title),
      h('div', {}, h('span', { class: 'mk' }, '👀 '), sg.see),
      sg.hold ? h('div', {}, h('span', { class: 'mk' }, '✋ '), sg.hold) : null,
      h('div', {}, h('span', { class: 'mk' }, lost ? '🛠️ ' : '✨ '), sg.act),
      sg.code ? h('code', {}, sg.code) : null,
    ));
}
/** Các thẻ dấu hiệu của một bước; dấu hiệu đang thấy lên đầu, có 👉. */
export function signList(stage: number, now?: string): HTMLElement {
  const list = [...SIGNS[stage]].sort((a, b) => Number(b.id === now) - Number(a.id === now));
  return h('div', {}, h('div', { class: 'signs' }, h('div', { class: 'signhead' }, '🔎 Dấu hiệu: con thấy hình gì? Cầm thế nào? Làm gì?'), ...list.map((sg) => signCard(sg, sg.id === now))), lostList(stage));
}

/** Phần "Con bị lạc?" của một bước: lỗi hay gặp và cách gỡ. */
export function lostList(stage: number): HTMLElement | null {
  const list = LOST[stage] ?? [];
  if (!list.length) return null;
  return h('div', { class: 'signs lostlist' }, h('div', { class: 'signhead lost' }, '😟 Con bị lạc? Lỗi hay gặp và cách gỡ'), ...list.map((sg) => signCard(sg, false, true)));
}

const STAGE_TITLE: Record<number, string> = {
  1: '1. Chữ thập trắng', 2: '2. Góc trắng', 3: '3. Tầng giữa', 4: '4. Chữ thập vàng', 5: '5. Khớp màu cánh vàng', 6: '6. Góc vàng về chỗ', 7: '7. Xoay góc vàng',
};
/** Màn xem tất cả dấu hiệu của 7 bước. */
export function signsScreen(onBack: () => void, topBar: (t: string, b: () => void) => HTMLElement, teacher: (a: string, b: string, s: boolean) => HTMLElement, openFlow?: (st: number) => void) {
  return {
    el: h('div', { class: 'screen signscreen' },
      topBar('Dấu hiệu và chỗ hay lạc', onBack),
      h('div', { class: 'col scroll' },
        teacher('Nhìn hình, biết làm gì', 'Mỗi bước: con thấy hình gì, cầm thế nào, rồi đọc thần chú nào. Chạm vào thẻ để cô đọc. ⭐ là viên cần đưa, 🏠 là nhà, ô xám là chỗ không cần để ý. Hình khối nhìn chéo từ trên xuống, mặt trước quay về phía con.', false),
        ...[1, 2, 3, 4, 5, 6, 7].flatMap((st) => [h('div', { class: 'signstage' }, STAGE_TITLE[st] + (st <= 3 ? ' (trắng ở dưới)' : st === 7 ? ' (lật cho vàng úp xuống đáy)' : ' (vàng ở trên)')), openFlow && (st === 2 || st === 3) ? h('button', { class: 'big green signflowbtn', on: { click: () => openFlow(st) } }, '▶ Cô hỏi – con chọn hình giống khối') : null, h('div', { class: 'signgrid' }, ...SIGNS[st].map((sg) => signCard(sg))), (LOST[st] ?? []).length ? h('div', { class: 'signstage lost' }, '😟 Con bị lạc ở bước ' + st + '?') : null, (LOST[st] ?? []).length ? h('div', { class: 'signgrid' }, ...LOST[st].map((sg) => signCard(sg, false, true))) : null]),
      ),
    ),
  };
}
