/**
 * Câu cô nói trong bài học được ghép từ màu, số lượt, tên thần chú… nên không nằm sẵn trong mã nguồn.
 * Bài này chạy bộ giải trên nhiều khối xáo ngẫu nhiên (cả hai cấp), gom mọi đoạn câu cô sẽ nói,
 * rồi ghi ra scripts/voice-lesson.txt để GitHub thu sẵn giọng (scripts/gen-voice.py).
 * Danh sách bão hoà rất nhanh (khoảng 100 câu), nên 60 khối là đủ.
 */
import { expect, it } from 'vitest';
import { applyAlg, randomScramble, seededRng, solvedState } from '../src/core/cube';
import { planAll } from '../src/core/solver';
import { homeWhy, moveWhy, stepWhy } from '../src/core/explain';
import { moveSay } from '../src/core/moveText';
import { segments, voiceKey } from '../src/voiceSegments';
import { writeFileSync } from 'node:fs';

it('gom câu cô nói trong bài học để thu giọng sẵn', () => {
  const out = new Map<string, string>();
  const r = seededRng(2026);
  for (let k = 0; k < 60; k++) {
    const s0 = applyAlg(solvedState(), randomScramble(25, r));
    for (const lvl of ['basic', 'advanced'] as const) {
      let t = s0;
      for (const p of planAll(t, lvl)) for (const st of p.steps) {
        const texts = [st.say, stepWhy(t, st), st.target ? homeWhy(t, st.target).text : ''];
        for (const m of st.moves) { texts.push(moveSay(m) + '!', moveWhy(t, st, m).text); t = applyAlg(t, [m]); }
        for (const x of texts) for (const seg of segments(x)) if (seg.length > 1) out.set(voiceKey(seg), seg);
      }
    }
  }
  const list = [...out.values()].sort();
  writeFileSync('scripts/voice-lesson.txt', list.join('\n') + '\n');
  expect(list.length).toBeGreaterThan(50);
}, 30000); // gom nhiều bài học: máy CI chậm có lúc quá 5 s
