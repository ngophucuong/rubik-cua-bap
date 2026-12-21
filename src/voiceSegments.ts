/**
 * Tách lời cô thành các đoạn (câu, vế sau dấu hai chấm) để phát đoạn nào có sẵn file giọng thu trước,
 * đoạn nào không có thì đọc bằng giọng máy. Dùng chung cho app và script thu giọng.
 */
export function segments(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+|:\s+|\s+[–-]\s+(?=[A-ZÀ-Ỹ])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Khoá tra file: bỏ dấu câu cuối, gộp khoảng trắng, chữ thường. */
export function voiceKey(seg: string): string {
  return seg.replace(/[\s]+/g, ' ').trim().replace(/[.!?…,:;]+$/u, '').trim().toLowerCase();
}
