/** Giọng cô: Text-to-speech có sẵn trên máy (tiếng Việt). Không cần mạng. */
import { load } from './store';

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

export function say(text: string, force = false) {
  if (!('speechSynthesis' in window)) return;
  if (!force && !load().settings.voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'vi-VN';
  if (viVoice) u.voice = viVoice;
  u.rate = 0.9;
  u.pitch = 1.15;
  speechSynthesis.speak(u);
}

export function stopVoice() {
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
