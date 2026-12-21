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

/**
 * Chuỗi từ để ghép mảnh giọng thu sẵn: chữ thường, bỏ dấu câu và biểu tượng (⭐ → "ngôi sao", 🏠 → "nhà").
 * PHẢI giống tok() trong scripts/gen-voice.py.
 */
export function voiceTokens(text: string): string[] {
  const s = text.normalize('NFC').toLowerCase().replace(/⭐/g, ' ngôi sao ').replace(/🏠/g, ' nhà ').replace(/×2/g, ' hai lần ');
  return s.replace(/[^\p{L}\p{N}\p{M}\s]/gu, ' ').split(/\s+/).filter(Boolean);
}

/**
 * Phủ một đoạn câu bằng ít mảnh thu sẵn nhất (mỗi mảnh là một dãy từ liền nhau).
 * Trả về danh sách file, hoặc undefined nếu có từ không mảnh nào phủ được.
 */
export function coverWithClips(tokens: string[], frags: Record<string, string>, maxLen = 30): string[] | undefined {
  const n = tokens.length;
  if (!n) return [];
  const best: { cost: number; prev: number; file: string }[] = Array.from({ length: n + 1 }, () => ({ cost: Infinity, prev: -1, file: '' }));
  best[0].cost = 0;
  for (let i = 1; i <= n; i++) {
    for (let j = Math.max(0, i - maxLen); j < i; j++) {
      if (best[j].cost === Infinity) continue;
      const f = frags[tokens.slice(j, i).join(' ')];
      if (f && best[j].cost + 1 < best[i].cost) best[i] = { cost: best[j].cost + 1, prev: j, file: f };
    }
  }
  if (best[n].cost === Infinity) return undefined;
  const out: string[] = [];
  for (let i = n; i > 0; i = best[i].prev) out.unshift(best[i].file);
  return out;
}
