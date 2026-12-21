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
    const parts = ['']; const exprs = []; i++;
    while (i < src.length && src[i] !== '`') {
      if (src[i] === '\\') { parts[parts.length - 1] += src[i + 1]; i += 2; continue; }
      if (src[i] === '$' && src[i + 1] === '{') { i += 2; const a = i; readExpr(); exprs.push(src.slice(a, i - 1)); parts.push(''); continue; }
      parts[parts.length - 1] += src[i++];
    }
    i++;
    parts.exprs = exprs;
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

// Câu có chỗ thay đổi nhưng giá trị đếm được (tên bạn, màu, số nhỏ): thu sẵn NGUYÊN CÂU cho từng giá trị,
// để cô đọc liền một hơi thay vì ghép mảnh.
const C = ['trắng', 'vàng', 'đỏ', 'cam', 'xanh lá', 'xanh dương'];
const OPP = { 'trắng': 'vàng', 'vàng': 'trắng', 'đỏ': 'cam', 'cam': 'đỏ', 'xanh lá': 'xanh dương', 'xanh dương': 'xanh lá' };
const pieces = [];
for (const a of C) for (const b of C) if (a !== b && OPP[a] !== b) {
  pieces.push([a, b]);
  for (const c of C) if (c !== a && c !== b && OPP[c] !== a && OPP[c] !== b) pieces.push([a, b, c]);
}
function domain(e) {
  e = e.trim();
  if (/friendName\(/.test(e)) return pieces.map((p) => 'bạn ' + p.join('–'));
  if (/join\(' và tâm '\)/.test(e)) return pieces.map((p) => p.join(' và tâm '));
  if (/\bnames\(|COLOR_\w*\[c\]\)\.join/.test(e)) return pieces.map((p) => p.join(' – '));
  if (/^COLOR_\w*\[[^\]]+\]$/.test(e)) return C;
  const R = (a, b) => Array.from({ length: b - a + 1 }, (_, k) => String(a + k));
  if (/^(goal|cur|curGoal|want|stage|st|doneGoal|next|g|st\.id)$/.test(e)) return R(1, 7);
  if (/^(k \+ 1|i \+ 1)$/.test(e)) return R(1, 10);
  if (/^(n|spells|need|best|moves|count|r\.remaining|history\.length|task\.best)$/.test(e)) return R(0, 30);
  if (/^[\w.!]+\.length$/.test(e)) return R(0, 10);
  return undefined;
}
const have = new Set([...out].map((x) => x.toLowerCase()));
const variants = new Set();
let skipped = 0;
for (const f of files) {
  const src = readFileSync(f, 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '');
  for (const parts of literals(src)) {
    if (parts.length < 2 || !parts.some((p) => VI.test(p))) continue;
    const doms = parts.exprs.map(domain);
    if (doms.some((d) => !d)) { skipped++; continue; }
    const total = doms.reduce((a, d) => a * d.length, 1);
    if (total > 1000) { skipped++; continue; }
    const rec = (k, acc) => {
      if (k === doms.length) {
        for (const seg of segments(acc + parts[k])) if (VI.test(seg) && !/[<>{}=()]/.test(seg) && !have.has(seg.toLowerCase())) variants.add(seg);
        return;
      }
      for (const v of doms[k]) rec(k + 1, acc + parts[k] + v);
    };
    rec(0, '');
  }
}
// chỉ giữ đoạn có chứa giá trị thay đổi (đoạn tĩnh đã có trong voice-lines.txt)
writeFileSync('scripts/voice-variants.txt', [...variants].sort().join('\n') + '\n');
console.log(`${list.length} đoạn, ${fl.size} mảnh ghép, ${variants.size} câu biến thể (bỏ qua ${skipped} mẫu không đếm được)`);
