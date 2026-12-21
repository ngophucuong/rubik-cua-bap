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
}

export function say(text: string, force = false) {
  if (!force && !load().settings.voice) return;
  const my = ++token;
  halt();
  const w = window as unknown as { __voiceLog?: string[] };
  if (w.__voiceLog) w.__voiceLog.push(text);
  void (async () => {
    await ready;
    for (const seg of segments(text)) {
      if (my !== token) return;
      const file = clips[voiceKey(seg)];
      if (file && (await playClip(file, my))) continue;
      if (my !== token) return;
      // câu có số, màu…: ghép từ các mảnh thu sẵn
      const parts = coverWithClips(voiceTokens(seg), frags);
      if (parts && parts.length) {
        let ok = true;
        for (const f of parts) {
          if (my !== token) return;
          if (!(await playClip(f, my))) { ok = false; break; }
        }
        if (ok) continue;
      }
      if (my !== token) return;
      await speakTts(seg, my);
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
