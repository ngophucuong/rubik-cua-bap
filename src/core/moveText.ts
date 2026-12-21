/**
 * Lời nói cho từng phép xoay, theo đúng hướng cầm (nhìn từ phía trước).
 * Kiểm chứng chiều bằng tests/cube.test.ts ("Chiều xoay khớp với cách cầm thật").
 */
import type { Move } from './cube';

const TEXT: Record<string, string> = {
  R: 'Cột bên phải: đẩy LÊN trên',
  "R'": 'Cột bên phải: kéo XUỐNG dưới',
  L: 'Cột bên trái: kéo XUỐNG dưới',
  "L'": 'Cột bên trái: đẩy LÊN trên',
  U: 'Tầng trên: quay sang TRÁI',
  "U'": 'Tầng trên: quay sang PHẢI',
  D: 'Tầng dưới: quay sang PHẢI',
  "D'": 'Tầng dưới: quay sang TRÁI',
  F: 'Mặt trước: quay THEO chiều kim đồng hồ',
  "F'": 'Mặt trước: quay NGƯỢC chiều kim đồng hồ',
  B: 'Mặt sau: quay về phía bên TRÁI ở trên cùng',
  "B'": 'Mặt sau: quay về phía bên PHẢI ở trên cùng',
  z2: 'Lật cả khối Rubik: trên thành dưới',
  x: 'Lật cả khối ra sau',
  y: 'Quay cả khối sang trái',
};

export function moveSay(m: Move): string {
  if (m.base === 'z' && m.turns === 2) return TEXT.z2;
  const k = m.base + (m.turns === -1 ? "'" : '');
  const t = TEXT[k] ?? k;
  return m.turns === 2 ? t + ', HAI lần' : t + ', một lần';
}

const SHORT: Record<string, string> = {
  R: 'Cột phải ↑', "R'": 'Cột phải ↓', L: 'Cột trái ↓', "L'": 'Cột trái ↑',
  U: 'Hàng trên ←', "U'": 'Hàng trên →', D: 'Hàng dưới →', "D'": 'Hàng dưới ←',
  F: 'Mặt trước ↻', "F'": 'Mặt trước ↺', B: 'Mặt sau ↺', "B'": 'Mặt sau ↻',
  y: 'Quay cả khối ←', "y'": 'Quay cả khối →', x: 'Lật cả khối ra sau', "x'": 'Lật cả khối ra trước', z: 'Nghiêng cả khối ↻', "z'": 'Nghiêng cả khối ↺',
};

/** Nhãn ngắn kèm mũi tên cho thẻ Hành trình (nhìn từ phía trước, cùng chiều với moveSay). */
export function moveShort(m: Move): string {
  if (m.base === 'z' && m.turns === 2) return 'Lật cả khối';
  const k = m.base + (m.turns === -1 ? "'" : '');
  const t = SHORT[k] ?? k;
  return m.turns === 2 ? t + ' ×2' : t;
}


/** Tên lượt để cô đọc (giống nhãn trên nút). Danh sách này có trong scripts/voice-extra.txt để thu giọng sẵn. */
const WORD: Record<string, string> = { '↑': 'lên', '↓': 'xuống', '←': 'sang trái', '→': 'sang phải', '↻': 'xoay xuôi kim đồng hồ', '↺': 'xoay ngược kim đồng hồ' };
export const moveSpoken = (m: Move) => { const t = moveShort(m); return t.slice(0, -1).trim() + ' ' + (WORD[t.slice(-1)] ?? ''); };
