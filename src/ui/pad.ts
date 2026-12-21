/**
 * Bàn xoay bằng hình cho bé chưa đọc chữ: mỗi nút là mặt trước Rubik 3×3 (nhìn từ phía trước, đúng như bé cầm),
 * tô tím đúng cột/hàng/mặt sẽ xoay và một mũi tên to chỉ chiều. Chiều lấy từ moveShort (đã kiểm chứng bằng test),
 * nên hình, chữ, giọng và hoạt hình 3D luôn cùng một chiều.
 */
import type { Move } from '../core/cube';
import { moveSay, moveShort } from '../core/moveText';
import { PAD_MOVES } from '../core/layers';
import { say } from '../voice';
import { h, svg } from './dom';

const PURPLE = '#6D3FD1';
const GREY = '#C9D0DC';
const ARROW = '#FF8A00';

/** SVG 64×64 cho một lượt xoay */
export function moveIcon(m: Move, size = 64): SVGSVGElement {
  const label = moveShort(m);
  const dir = label.slice(-1); // ↑ ↓ ← → ↻ ↺
  const back = label.startsWith('Mặt sau');
  const face = label.startsWith('Mặt trước') || back;
  const col = label.startsWith('Cột phải') ? 2 : label.startsWith('Cột trái') ? 0 : -1;
  const row = label.startsWith('Hàng trên') ? 0 : label.startsWith('Hàng dưới') ? 2 : -1;
  const cell = 16, gap = 3, o = 6; // lưới 3×3 bắt đầu ở (6,6), cạnh 54
  const on = (r: number, c: number) => face || r === row || c === col;
  const parts: string[] = [];
  if (back) {
    // mặt sau: lưới tím nằm phía sau (lệch lên-phải), mặt trước mờ phía trước
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      parts.push(`<rect x="${o + 6 + c * (cell + gap)}" y="${o - 4 + r * (cell + gap)}" width="${cell - 2}" height="${cell - 2}" rx="3" fill="${PURPLE}"/>`);
    // mặt trước chỉ là khung nét đứt phía trước (lệch xuống-trái), để thấy rõ mặt sau tím
    parts.push(`<rect x="${o - 4}" y="${o + 6}" width="54" height="54" rx="6" fill="none" stroke="#8A95B0" stroke-width="2" stroke-dasharray="4 3"/>`);
  } else {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++)
      parts.push(`<rect x="${o + c * (cell + gap)}" y="${o + r * (cell + gap)}" width="${cell}" height="${cell}" rx="3.5" fill="${on(r, c) ? PURPLE : GREY}"/>`);
  }
  const C = o + 27; // tâm lưới
  const stroke = `fill="none" stroke="${ARROW}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"`;
  const outline = `fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"`;
  let path = '';
  if (dir === '↑' || dir === '↓') {
    const x = o + col * (cell + gap) + cell / 2;
    const [y0, y1] = dir === '↑' ? [o + 52, o + 4] : [o + 2, o + 50];
    const s = dir === '↑' ? 1 : -1;
    path = `M${x} ${y0} L${x} ${y1} M${x - 9} ${y1 + 9 * s} L${x} ${y1} L${x + 9} ${y1 + 9 * s}`;
  } else if (dir === '←' || dir === '→') {
    const y = o + row * (cell + gap) + cell / 2;
    const [x0, x1] = dir === '←' ? [o + 52, o + 2] : [o + 2, o + 52];
    const s = dir === '←' ? 1 : -1;
    path = `M${x0} ${y} L${x1} ${y} M${x1 + 9 * s} ${y - 9} L${x1} ${y} L${x1 + 9 * s} ${y + 9}`;
  } else {
    // vòng cung 3/4 quanh tâm, đầu mũi tên theo chiều kim đồng hồ (↻) hoặc ngược (↺)
    const r = 17, cx = back ? C + 2 : C, cy = back ? C : C;
    const cw = dir === '↻';
    // bắt đầu ở bên trái, đi qua trên, kết thúc ở dưới (cw) — ngược lại với ↺
    const a0 = Math.PI, a1 = cw ? Math.PI * 2.5 : -Math.PI * 0.5;
    const p = (a: number) => [cx + r * Math.cos(a), cy + r * Math.sin(a)];
    const [sx, sy] = p(a0), [ex, ey] = p(a1);
    const sweep = cw ? 1 : 0;
    // hướng tiếp tuyến tại điểm cuối
    const tx = cw ? -Math.sin(a1) : Math.sin(a1), ty = cw ? Math.cos(a1) : -Math.cos(a1);
    const nx = -ty, ny = tx;
    const hx1 = ex - tx * 9 + nx * 8, hy1 = ey - ty * 9 + ny * 8, hx2 = ex - tx * 9 - nx * 8, hy2 = ey - ty * 9 - ny * 8;
    path = `M${sx.toFixed(1)} ${sy.toFixed(1)} A${r} ${r} 0 1 ${sweep} ${ex.toFixed(1)} ${ey.toFixed(1)} M${hx1.toFixed(1)} ${hy1.toFixed(1)} L${ex.toFixed(1)} ${ey.toFixed(1)} L${hx2.toFixed(1)} ${hy2.toFixed(1)}`;
  }
  return svg(`<svg viewBox="0 0 66 66" width="${size}" height="${size}" aria-hidden="true">${parts.join('')}<path d="${path}" ${outline}/><path d="${path}" ${stroke}/></svg>`, 'mvicon');
}

const WORD: Record<string, string> = { '↑': 'lên', '↓': 'xuống', '←': 'sang trái', '→': 'sang phải', '↻': 'xoay xuôi kim đồng hồ', '↺': 'xoay ngược kim đồng hồ' };
export const moveSpoken = (m: Move) => { const t = moveShort(m); return t.slice(0, -1).trim() + ' ' + (WORD[t.slice(-1)] ?? ''); };

/** 12 nút xoay bằng hình. Bấm: nói tên lượt rồi gọi onTurn. */
export function movePad(o: { hint?: Move; disabled?: boolean; onTurn: (m: Move) => void }) {
  return h('div', { class: 'pad', role: 'group', 'aria-label': 'Các lượt xoay' },
    ...PAD_MOVES.map((m) =>
      h('button', {
        class: 'padbtn' + (o.hint && o.hint.base === m.base && o.hint.turns === m.turns ? ' hint' : ''),
        'aria-label': moveSay(m),
        disabled: o.disabled ? true : undefined,
        on: { click: () => { say(moveSpoken(m)); o.onTurn(m); } },
      }, moveIcon(m), h('span', { class: 'padlbl' }, moveShort(m))),
    ),
  );
}
