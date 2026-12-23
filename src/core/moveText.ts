/**
 * Lời nói cho từng phép xoay, theo đúng hướng cầm (nhìn từ phía trước).
 * Kiểm chứng chiều bằng tests/cube.test.ts ("Chiều xoay khớp với cách cầm thật").
 */
import type { Move } from './cube';

// Tên lượt theo tài liệu "Hướng dẫn giải Rubik 3x3 cho bé" của anh Cường (21/12/2026).
const TEXT: Record<string, string> = {
  R: 'Phải lên: đẩy cột bên phải lên trên',
  "R'": 'Phải xuống: kéo cột bên phải xuống dưới',
  L: 'Trái xuống: kéo cột bên trái xuống dưới',
  "L'": 'Trái lên: đẩy cột bên trái lên trên',
  U: 'Trên sang trái: gạt hàng trên cùng sang trái',
  "U'": 'Trên sang phải: gạt hàng trên cùng sang phải',
  D: 'Dưới sang phải: gạt hàng dưới cùng sang phải',
  "D'": 'Dưới sang trái: gạt hàng dưới cùng sang trái',
  F: 'Mặt trước quay phải: xoay cả mặt trước như kim đồng hồ',
  "F'": 'Mặt trước quay trái: xoay cả mặt trước ngược kim đồng hồ',
  B: 'Mặt sau: hàng trên cùng của mặt sau đi về bên TRÁI',
  "B'": 'Mặt sau: hàng trên cùng của mặt sau đi về bên PHẢI',
  z2: 'Lật cả khối như xoay vô lăng nửa vòng: trên thành dưới, mặt trước vẫn nhìn vào con',
  x: 'Lật cả khối ra sau',
  y: 'Quay cả khối sang trái',
  "y'": 'Quay cả khối sang phải',
};

export function moveSay(m: Move): string {
  if (m.base === 'z' && m.turns === 2) return TEXT.z2;
  const k = m.base + (m.turns === -1 ? "'" : '');
  const t = TEXT[k] ?? k;
  return m.turns === 2 ? t + ', HAI lần' : t + ', một lần';
}

const SHORT: Record<string, string> = {
  R: 'Phải ↑', "R'": 'Phải ↓', L: 'Trái ↓', "L'": 'Trái ↑',
  U: 'Trên ←', "U'": 'Trên →', D: 'Dưới →', "D'": 'Dưới ←',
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
const WORD: Record<string, string> = { '↑': 'lên', '↓': 'xuống', '←': 'sang trái', '→': 'sang phải', '↻': 'quay phải', '↺': 'quay trái' };
export const moveSpoken = (m: Move) => { const t = moveShort(m); return t.slice(0, -1).trim() + ' ' + (WORD[t.slice(-1)] ?? ''); };

/** Ký hiệu chuẩn quốc tế (R, U', F2…), anh Cường 23/12: "viết thêm các ký hiệu chuẩn". */
export const moveCode = (m: Move): string => m.base + (m.turns === 2 ? '2' : m.turns === -1 ? "'" : '');
