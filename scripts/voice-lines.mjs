// Gom các câu cố định trong mã nguồn (chuỗi tiếng Việt không có phần thay đổi) thành danh sách đoạn để thu giọng sẵn.
// Cách tách đoạn PHẢI giống src/voiceSegments.ts (dùng chung hàm đó).
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { segments } from '../src/voiceSegments.ts';

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts')) files.push(p); } };
walk('src');
const out = new Set();
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  // '…', "…", `…` — với template, lấy từng phần tĩnh giữa các ${}
  const re = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"|`((?:[^`\\]|\\.)*)`/g;
  let m;
  while ((m = re.exec(src))) {
    const raw = m[1] ?? m[2] ?? m[3] ?? '';
    const parts = m[3] !== undefined ? raw.split(/\$\{[^}]*\}/) : [raw];
    parts.forEach((p, pi) => {
      if (!VI.test(p)) return;
      const whole = parts.length === 1;
      const segs = segments(p);
      segs.forEach((s, i) => {
        if (s.length < 4 || !VI.test(s) || /[<>{}=()]/.test(s)) return;
        if (whole) { out.add(s); return; }
        // trong template: chỉ lấy đoạn không dính phần thay đổi (số, màu…) — phần đó để giọng máy đọc
        const cleanStart = pi === 0 || i > 0;
        const cleanEnd = pi === parts.length - 1 || i < segs.length - 1;
        if (cleanStart && cleanEnd && /^[A-ZÀ-Ỹ🎉⭐]/u.test(s)) out.add(s);
      });
    });
  }
}
const list = [...out].sort();
writeFileSync('scripts/voice-lines.txt', list.join('\n') + '\n');
console.log(`${list.length} đoạn`);
