// Gom các câu cố định trong mã nguồn (chuỗi tiếng Việt không có phần thay đổi) thành danh sách đoạn để thu giọng sẵn.
// Cách tách đoạn PHẢI giống src/voiceSegments.ts (dùng chung hàm đó).
import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { segments } from '../src/voiceSegments.ts';

const VI = /[àáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ]/i;
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (p.endsWith('.ts')) files.push(p); } };
walk('src');
/** Quét mã nguồn, trả về mọi chuỗi: mỗi chuỗi là danh sách phần tĩnh (template có ${} thì nhiều phần). */
function literals(src) {
  const res = [];
  let i = 0;
  const readQuoted = (q) => { let t = ''; i++; while (i < src.length && src[i] !== q && src[i] !== '\n') { if (src[i] === '\\') { t += src[i + 1]; i += 2; } else t += src[i++]; } i++; return t; };
  const readTemplate = () => {
    const parts = ['']; i++;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { parts[parts.length - 1] += src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; readExpr(); parts.push(''); continue; }
      parts[parts.length - 1] += src[i++];
    }
    i++;
    res.push(parts);
  };
  const readExpr = () => {
    let depth = 1;
    while (i < src.length && depth > 0) {
      const c = src[i];
      if (c === "'" || c === '"') res.push([readQuoted(c)]);
      else if (c === '`') readTemplate();
      else { if (c === '{') depth++; else if (c === '}') depth--; i++; }
    }
  };
  while (i < src.length) {
    const c = src[i];
    if (c === "'" || c === '"') res.push([readQuoted(c)]);
    else if (c === '`') readTemplate();
    else i++;
  }
  return res;
}
const out = new Set();
const frags = new Set(); // mọi phần tĩnh của chuỗi (kể cả mảnh dính số, màu) để ghép giọng
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  // '…', "…", `…` — với template, lấy từng phần tĩnh giữa các ${} (kể cả template lồng nhau)
  for (const parts of literals(src)) {
    parts.forEach((p, pi) => {
      if (!VI.test(p)) return;
      const whole = parts.length === 1;
      const segs = segments(p);
      for (const s of segs) if (VI.test(s) && !/[<>{}=()]/.test(s)) frags.add(s.replace(/^[\s,.:;!?…–-]+|[\s,.:;!?…–-]+$/gu, ''));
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
// mảnh ghép: phần tĩnh của các câu có chỗ thay đổi, tách thêm ở dấu phẩy
const fl = new Set();
for (const f of frags) { if (!f) continue; fl.add(f); for (const x of f.split(/[,:;]\s*/)) if (x.trim()) fl.add(x.trim()); }
writeFileSync('scripts/voice-frag.txt', [...fl].sort().join('\n') + '\n');
console.log(`${list.length} đoạn, ${fl.size} mảnh ghép`);
