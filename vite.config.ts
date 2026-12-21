import { defineConfig, type Plugin } from 'vite';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync('./package.json', 'utf8')) as { version: string };
const buildTime = new Date().toISOString();

/** Sinh service worker sau khi build: cache toàn bộ file để chạy offline. */
function serviceWorker(): Plugin {
  return {
    name: 'rubik-sw',
    apply: 'build',
    generateBundle(_opts, bundle) {
      const files = ['./', ...Object.keys(bundle).map((f) => './' + f), './manifest.webmanifest', './icon-192.png', './icon-512.png', './apple-touch-icon.png'];
      const unique = [...new Set(files)].filter((f) => !f.endsWith('.map'));
      const cacheName = `rubik-cua-bap-${pkg.version}-${buildTime}`;
      const src = `// Tự sinh khi build — không sửa tay
const CACHE = ${JSON.stringify(cacheName)};
const FILES = ${JSON.stringify(unique)};
const VOICE = 'rubik-cua-bap-voice';
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE && k !== VOICE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  // Trang HTML: ưu tiên mạng để nhận bản mới, mất mạng thì dùng bản đã lưu
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then((r) => { const cp = r.clone(); caches.open(CACHE).then((c) => c.put('./', cp)); return r; }).catch(() => caches.match('./')));
    return;
  }
  const path = new URL(req.url).pathname;
  // Giọng cô thu sẵn: mp3 đặt tên theo nội dung nên lưu mãi; index.json ưu tiên mạng
  if (path.includes('/voice/')) {
    if (path.endsWith('.mp3')) {
      e.respondWith(caches.open(VOICE).then((c) => c.match(req).then((hit) => hit || fetch(req).then((r) => { if (r.ok) c.put(req, r.clone()); return r; }))));
    } else {
      e.respondWith(fetch(req).then((r) => { const cp = r.clone(); if (r.ok) caches.open(VOICE).then((c) => c.put(req, cp)); return r; }).catch(() => caches.open(VOICE).then((c) => c.match(req))));
    }
    return;
  }
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source: src });
      this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version: pkg.version, buildTime }, null, 2) });
    },
  };
}

export default defineConfig({
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __BUILD_TIME__: JSON.stringify(buildTime),
  },
  build: { target: 'es2020', sourcemap: false, chunkSizeWarningLimit: 1200 },
  plugins: [serviceWorker()],
  test: { environment: 'node' },
} as never);
