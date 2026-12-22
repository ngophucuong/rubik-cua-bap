/**
 * Giọng cô.
 * - Câu cố định: phát file mp3 thu sẵn (giọng tự nhiên, sinh lúc build bằng scripts/gen-voice.py).
 * - Câu chưa có file (hoặc chưa tải được): đọc bằng giọng có sẵn trên máy (tiếng Việt).
 * Câu dài được tách thành từng đoạn (src/voiceSegments.ts) để ghép file thu sẵn với giọng máy.
 */
import { load } from './store';
import { coverWithClips, segments, voiceKey, voiceTokens } from './voiceSegments';

let viVoice: SpeechSynthesisVoice | undefined;
function pickVoice() {
  if (!('speechSynthesis' in window)) return;
  const vs = speechSynthesis.getVoices();
  viVoice = vs.find((v) => v.lang?.toLowerCase().startsWith('vi')) ?? viVoice;
}
if ('speechSynthesis' in window) {
  pickVoice();
  speechSynthesis.addEventListener?.('voiceschanged', pickVoice);
}

const BASE = './voice/';
let clips: Record<string, string> = {};
let frags: Record<string, string> = {};
const ready: Promise<void> = fetch(BASE + 'index.json', { cache: 'no-cache' })
  .then((r) => (r.ok ? r.json() : null))
  .then((j) => { if (j && j.files) clips = j.files; if (j && j.frags) frags = j.frags; })
  .catch(() => {});

let audio: HTMLAudioElement | null = null;
function player(): HTMLAudioElement | null {
  if (typeof Audio === 'undefined') return null;
  if (!audio) { audio = new Audio(); audio.preload = 'auto'; }
  return audio;
}
// iPhone/iPad chỉ cho phát âm thanh sau lần chạm đầu tiên: "mở khoá" bằng một tiếng câm.
const SILENT = 'data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjYwLjE2LjEwMAAAAAAAAAAAAAAA//NwwAAAAAAAAAAAAEluZm8AAAAPAAAABgAAAykAWlpaWlpaWlpaWlpaWlpaWnt7e3t7e3t7e3t7e3t7e3t7nJycnJycnJycnJycnJycnL29vb29vb29vb29vb29vb293t7e3t7e3t7e3t7e3t7e3t7/////////////////////AAAAAExhdmM2MC4zMQAAAAAAAAAAAAAAACQCowAAAAAAAAMpso+sIAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsRbAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQMSkAAADSAAAAABVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NCxKMAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVTEFNRTMuMTAwVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV//NAxKQAAANIAAAAAFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVX/80LEowAAA0gAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVU=';
let unlocked = false;
function unlock() {
  if (unlocked) return;
  unlocked = true;
  const a = player();
  if (!a) return;
  a.src = SILENT;
  a.play().catch(() => { unlocked = false; });
}
if (typeof window !== 'undefined') window.addEventListener('pointerdown', unlock, { capture: true });

let token = 0;

// ---------------------------------------------------------------------------
// Phát liền mạch bằng Web Audio: tải trước mọi file của câu, cắt khoảng lặng đầu/cuối,
// rồi xếp lịch nối tiếp nhau trên cùng một đồng hồ (không chờ tải giữa các mảnh).
// ---------------------------------------------------------------------------
type AC = AudioContext;
let ctx: AC | null = null;
function audioCtx(): AC | null {
  if (ctx) return ctx;
  // iPhone/iPad: Web Audio mặc định bị tắt khi gạt nút im lặng của máy. Khai báo đây là "phát nội dung"
  // (như video, nhạc) để giọng cô vẫn nghe được (Safari 16.4+). Máy cũ hơn: dùng thẻ <audio> bên dưới.
  try { const n = navigator as unknown as { audioSession?: { type: string } }; if (n.audioSession) n.audioSession.type = 'playback'; } catch { /* bỏ qua */ }
  const C = (window as unknown as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
    ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!C) return null;
  try { ctx = new C(); } catch { ctx = null; }
  return ctx;
}
function unlockCtx() {
  const c = audioCtx();
  if (!c) return;
  if (c.state !== 'running') void c.resume().catch(() => {});
  // iOS: phát một bộ đệm câm trong lần chạm để mở tiếng
  try { const b = c.createBuffer(1, 1, 22050); const src = c.createBufferSource(); src.buffer = b; src.connect(c.destination); src.start(0); } catch { /* bỏ qua */ }
}
if (typeof window !== 'undefined') window.addEventListener('pointerdown', unlockCtx, { capture: true });

/** Cắt khoảng lặng đầu/cuối, chừa lại một chút cho tự nhiên. */
function trimSilence(c: AC, b: AudioBuffer, pad = 0.03): AudioBuffer {
  const d = b.getChannelData(0);
  const th = 0.012;
  let a = 0, z = d.length - 1;
  while (a < d.length && Math.abs(d[a]) < th) a++;
  while (z > a && Math.abs(d[z]) < th) z--;
  if (a >= z) return b;
  const p = Math.floor(pad * b.sampleRate);
  a = Math.max(0, a - p); z = Math.min(d.length - 1, z + p);
  const out = c.createBuffer(b.numberOfChannels, z - a + 1, b.sampleRate);
  for (let ch = 0; ch < b.numberOfChannels; ch++) out.copyToChannel(b.getChannelData(ch).subarray(a, z + 1), ch);
  return out;
}

const bufCache = new Map<string, Promise<AudioBuffer | null>>();
function loadBuf(file: string): Promise<AudioBuffer | null> {
  const c = audioCtx();
  if (!c) return Promise.resolve(null);
  let p = bufCache.get(file);
  if (p) { bufCache.delete(file); bufCache.set(file, p); return p; }
  p = fetch(BASE + file)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('tải lỗi'))))
    .then((ab) => new Promise<AudioBuffer>((res, rej) => c.decodeAudioData(ab, res, rej)))
    .then((b) => trimSilence(c, b))
    .catch(() => { bufCache.delete(file); return null; });
  bufCache.set(file, p);
  while (bufCache.size > 80) bufCache.delete(bufCache.keys().next().value!);
  return p;
}

let sources: AudioBufferSourceNode[] = [];
function stopSources() {
  for (const s of sources) { try { s.stop(); } catch { /* đã dừng */ } }
  sources = [];
}

/** Khoảng nghỉ giữa hai câu (giữa các mảnh trong một câu thì không nghỉ). */
const SENTENCE_GAP = 0.22;

function playClip(file: string, my: number): Promise<boolean> {
  const a = player();
  if (!a) return Promise.resolve(false);
  return new Promise((res) => {
    let done = false;
    const end = (ok: boolean) => { if (done) return; done = true; a.onended = a.onerror = null; res(ok); };
    a.onended = () => end(true);
    a.onerror = () => end(false);
    a.src = BASE + file;
    a.play().catch(() => end(false));
    // phòng khi trình duyệt không báo ended
    setTimeout(() => end(true), 20000);
    const check = () => { if (my !== token) end(true); else if (!done) setTimeout(check, 150); };
    setTimeout(check, 150);
  });
}

function speakTts(text: string, my: number): Promise<void> {
  if (!('speechSynthesis' in window)) return Promise.resolve();
  return new Promise((res) => {
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'vi-VN';
    if (viVoice) u.voice = viVoice;
    u.rate = 0.9;
    u.pitch = 1.15;
    let done = false;
    const end = () => { if (!done) { done = true; res(); } };
    u.onend = end;
    u.onerror = end;
    speechSynthesis.speak(u);
    setTimeout(end, 4000 + text.length * 120);
    const check = () => { if (my !== token) end(); else if (!done) setTimeout(check, 150); };
    setTimeout(check, 150);
  });
}

function halt() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  if (audio && !audio.paused) audio.pause();
  stopSources();
}

/** Mỗi đoạn câu: danh sách file (1 file nguyên câu, hoặc vài mảnh), hoặc không có thì giọng máy. */
function planOf(text: string): { seg: string; files?: string[] }[] {
  return segments(text).map((seg) => {
    const file = clips[voiceKey(seg)];
    if (file) return { seg, files: [file] };
    const parts = coverWithClips(voiceTokens(seg), frags);
    return parts && parts.length ? { seg, files: parts } : { seg };
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Đang tắt tiếng (chế độ im lặng của app): không phát bất kỳ âm thanh nào. */
export const muted = () => !load().settings.voice;

export function say(text: string, _now = false) {
  if (muted()) return;
  const my = ++token;
  halt();
  const w = window as unknown as { __voiceLog?: string[] };
  if (w.__voiceLog) w.__voiceLog.push(text);
  void (async () => {
    await ready;
    if (my !== token) return;
    const plan = planOf(text);
    let c = audioCtx();
    // iOS có thể để Web Audio ở trạng thái "interrupted" (sau khi khoá màn hình, có cuộc gọi…): thử mở lại,
    // không được thì phát bằng thẻ <audio> như cách cũ, để không bao giờ câm lặng.
    if (c && c.state !== 'running') {
      await Promise.race([c.resume().catch(() => {}), wait(300)]);
      if ((c.state as string) !== 'running') c = null;
    }
    if (my !== token) return;
    // tải trước tất cả file của câu cùng lúc
    const bufs = c ? plan.map((p) => (p.files ? Promise.all(p.files.map(loadBuf)) : Promise.resolve(null))) : [];
    let at = 0; // thời điểm (đồng hồ Web Audio) phần đã xếp lịch phát xong
    for (let k = 0; k < plan.length; k++) {
      if (my !== token) return;
      const p = plan[k];
      if (c && p.files) {
        const bs = await bufs[k];
        if (my !== token) return;
        if (bs && bs.every(Boolean)) {
          let t = Math.max(c.currentTime + 0.02, at ? at + SENTENCE_GAP : 0);
          for (const b of bs as AudioBuffer[]) {
            const src = c.createBufferSource();
            src.buffer = b;
            src.connect(c.destination);
            src.start(t);
            sources.push(src);
            t += b.duration;
          }
          at = t;
          continue;
        }
      }
      // không có Web Audio hoặc tải lỗi: chờ phần đang phát xong rồi dùng cách cũ
      if (c && at > c.currentTime) await wait((at - c.currentTime) * 1000);
      at = 0;
      if (my !== token) return;
      let ok = false;
      if (p.files) {
        ok = true;
        for (const f of p.files) { if (my !== token) return; if (!(await playClip(f, my))) { ok = false; break; } }
      }
      if (!ok && my === token) await speakTts(p.seg, my);
    }
  })();
}

export function stopVoice() {
  token++;
  halt();
}

/** Cho trang kiểm tra: đoạn nào có giọng thu sẵn. */
export function voiceCoverage(text: string): { seg: string; clip: boolean; pieces?: number }[] {
  return segments(text).map((seg) => {
    if (clips[voiceKey(seg)]) return { seg, clip: true, pieces: 1 };
    const p = coverWithClips(voiceTokens(seg), frags);
    return { seg, clip: !!p, pieces: p?.length };
  });
}
