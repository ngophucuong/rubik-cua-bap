import '@fontsource/nunito/700.css';
import '@fontsource/nunito/800.css';
import '@fontsource/nunito/900.css';
import './styles.css';
import { isUnlocked, appGate } from './ui/gates';
import { homeScreen } from './ui/screens';
import { show } from './ui/router';
import { watchForUpdates } from './ui/update';

function start() {
  if (!isUnlocked()) show(appGate(() => show(homeScreen())));
  else show(homeScreen());
}
start();

// PWA: đăng ký service worker để chạy offline (chỉ bản build)
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
    watchForUpdates();
  });
}
