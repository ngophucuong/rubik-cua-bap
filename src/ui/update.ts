/**
 * Báo "Có bản mới" khi app (mở từ màn hình chính) chạy bản cũ.
 * So thời điểm build của bản đang chạy với version.json trên máy chủ (luôn lấy mới, không qua cache).
 */
import { h } from './dom';
import { icon } from './icons';

declare const __APP_VERSION__: string;
declare const __BUILD_TIME__: string;

let shown = false;
let snoozedUntil = 0;

async function latest(): Promise<{ version: string; buildTime: string } | undefined> {
  try {
    const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
    if (!r.ok) return undefined;
    return (await r.json()) as { version: string; buildTime: string };
  } catch {
    return undefined; // mất mạng: dùng tiếp bản đang có
  }
}

async function applyUpdate(btn: HTMLButtonElement) {
  btn.disabled = true;
  btn.textContent = 'Đang cập nhật…';
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) {
      await reg.update();
      const w = reg.installing ?? reg.waiting;
      if (w) {
        // chờ service worker mới cài xong (tối đa 6 giây) rồi tải lại
        await new Promise<void>((res) => {
          const t = setTimeout(res, 6000);
          w.addEventListener('statechange', () => { if (w.state === 'activated') { clearTimeout(t); res(); } });
        });
      }
    }
  } catch {
    /* vẫn tải lại: trang HTML luôn lấy từ mạng trước */
  }
  location.reload();
}

function popup(next: { version: string }) {
  if (shown) return;
  shown = true;
  const btn = h('button', { class: 'big green', on: { click: () => applyUpdate(btn) } }, icon('download'), 'Cập nhật') as HTMLButtonElement;
  const box = h('div', { class: 'updmodal', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Có bản mới' },
    h('div', { class: 'updcard' },
      h('div', { class: 'updicon', 'aria-hidden': 'true' }, '🎁'),
      h('div', { class: 'title' }, 'Có bản mới!'),
      h('p', { class: 'muted', style: 'margin:0' }, `Bản ${__APP_VERSION__} → ${next.version}`),
      btn,
      h('button', { class: 'pill outline', on: { click: () => { box.remove(); shown = false; snoozedUntil = Date.now() + 30 * 60_000; } } }, 'Để sau'),
    ),
  );
  document.body.append(box);
}

export async function checkForUpdate() {
  if (shown || Date.now() < snoozedUntil) return;
  const v = await latest();
  if (v && v.buildTime && v.buildTime !== __BUILD_TIME__) popup(v);
}

/** Kiểm tra khi mở app, khi quay lại app (từ nền) và mỗi 30 phút. */
export function watchForUpdates() {
  checkForUpdate();
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') checkForUpdate(); });
  setInterval(checkForUpdate, 30 * 60_000);
}
