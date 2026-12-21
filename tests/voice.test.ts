import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { segments, voiceKey } from '../src/voiceSegments';
import { moveSpoken } from '../src/core/moveText';
import { PAD_MOVES } from '../src/core/layers';

describe('giọng thu sẵn', () => {
  it('tách câu và khoá', () => {
    expect(segments('Rubik có 6 ô tâm: ô ở giữa mỗi mặt. Tâm đứng yên!')).toEqual(['Rubik có 6 ô tâm', 'ô ở giữa mỗi mặt.', 'Tâm đứng yên!']);
    expect(voiceKey('  Giỏi  quá! ')).toBe('giỏi quá');
  });
  it('tên 12 lượt xoay có trong danh sách thu giọng', () => {
    const extra = readFileSync('scripts/voice-extra.txt', 'utf8').split('\n').map(voiceKey);
    for (const m of PAD_MOVES) expect(extra).toContain(voiceKey(moveSpoken(m)));
  });
});
