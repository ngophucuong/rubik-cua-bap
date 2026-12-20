/**
 * Chụp lại Rubik bằng camera, từng mặt một, có hình 3D hướng dẫn cầm.
 * Nhận diện màu đơn giản, chạy hoàn toàn trên máy (không gửi ảnh đi đâu):
 *  - Lấy màu trung bình ở 9 ô của khung lưới.
 *  - Sau khi chụp đủ 6 mặt, gán mỗi ô vào màu của TÂM gần nhất (tâm biết trước màu).
 *  - Mở lưới sửa màu để bố mẹ/bé chỉnh, rồi kiểm tra hợp lệ.
 */
import { FACES, applyAlg, centerIndex, type Color, type CubeState, type FaceName } from '../core/cube';
import { validateState } from '../core/validate';
import { COLOR_CSS } from '../three/CubeView';
import { say } from '../voice';
import { COLOR_NAME } from '../core/validate';
import { h, clear } from './dom';
import { icon } from './icons';
import { isoCube } from './iso';
import { teacher, topBar, swatch } from './components';
import { classify } from '../core/colors';
import { colorEditor } from './editor';
import type { Screen } from './router';

const ORDER: FaceName[] = ['F', 'R', 'B', 'L', 'U', 'D'];

/** Cách đưa mặt `f` về phía trước để camera thấy (chỉ để vẽ hình hướng dẫn). */
const SHOW: Record<FaceName, string> = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };

export function captureScreen(expected: CubeState, onBack: () => void, onDone: (s: CubeState) => void): Screen {
  const root = h('div', { class: 'screen' });
  const samples: (number[] | undefined)[] = new Array(54);
  let k = 0;
  let stream: MediaStream | undefined;
  const video = h('video', { class: 'cam', autoplay: true, playsinline: true, muted: true });
  const flash = h('div', { class: 'camflash' });
  const camBox = h('div', { class: 'camwrap' }, video, h('div', { class: 'camgrid', 'aria-hidden': 'true' }, ...Array.from({ length: 9 }, () => h('div'))), flash);

  const stop = () => stream?.getTracks().forEach((t) => t.stop());

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream;
      await video.play().catch(() => {});
    } catch {
      renderEditor('Không mở được camera. Con nhờ bố mẹ chạm vào từng ô để tô màu nhé.');
    }
  }

  /** 6 ô nhỏ cho thấy đã chụp mặt nào (màu thật vừa chụp). */
  function facesStrip() {
    return h(
      'div',
      { class: 'faces6', 'aria-label': `Đã chụp ${k} trên 6 mặt` },
      ...ORDER.map((f, i) => {
        const fi = FACES.indexOf(f);
        const done = i < k;
        return h(
          'div',
          { class: 'mini' + (i === k ? ' now' : '') + (done ? '' : ' empty') },
          ...Array.from({ length: 9 }, (_, j) => {
            const smp = samples[fi * 9 + j];
            const bg = done && smp ? `rgb(${smp.map((v) => Math.round(v)).join(',')})` : j === 4 ? COLOR_CSS[expected[centerIndex(f)]] : '#D5DAE3';
            return h('span', { style: `background:${bg}` });
          }),
        );
      }),
    );
  }

  function snap() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) {
      say('Camera chưa sẵn sàng, con chờ một chút nhé', true);
      return;
    }
    const c = document.createElement('canvas');
    c.width = vw; c.height = vh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(video, 0, 0);
    // Khung camera là hình vuông, video phủ kín (object-fit: cover), lưới chiếm 76% ở giữa (inset 12%).
    const box = camBox.getBoundingClientRect();
    const scale = Math.max(box.width / vw, box.height / vh);
    const side = (box.width * 0.76) / scale;
    const x0 = vw / 2 - side / 2, y0 = vh / 2 - side / 2;
    const fi = FACES.indexOf(ORDER[k]);
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 3; col++) {
        const cx = x0 + (col + 0.5) * (side / 3), cy = y0 + (r + 0.5) * (side / 3);
        const w = Math.max(2, Math.round(side / 10));
        const d = g.getImageData(Math.round(cx - w / 2), Math.round(cy - w / 2), w, w).data;
        let R = 0, G = 0, B = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
        samples[fi * 9 + r * 3 + col] = [R / n, G / n, B / n];
      }
    flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => flash.classList.remove('on')));
    k++;
    if (k >= 6) {
      stop();
      const centers = FACES.map((F) => expected[centerIndex(F)]);
      showResult(classify(samples as number[][], centers));
    } else {
      say(`Chụp xong mặt ${k}. Giờ tới mặt ${k + 1} nhé!`);
      render();
    }
  }

  function render() {
    clear(root);
    const f = ORDER[k];
    const centerC = expected[centerIndex(f)];
    const upFace: FaceName = f === 'U' ? 'B' : f === 'D' ? 'F' : 'U';
    const upC = expected[centerIndex(upFace)];
    const guide = applyAlg(expected, SHOW[f]); // khối đã xoay để mặt cần chụp ở phía trước
    root.append(
      topBar(`Chụp mặt ${k + 1}/6`, () => { stop(); onBack(); }),
      h(
        'div',
        { class: 'split' },
        h('section', { class: 'card col', style: 'align-items:stretch' }, camBox, facesStrip(), h('button', { class: 'big blue', on: { click: snap } }, icon('camera'), `Chụp mặt ${k + 1}`)),
        h(
          'div',
          { class: 'col' },
          teacher(`Quay mặt có tâm ${COLOR_NAME[centerC]} vào camera`, `Tâm ${COLOR_NAME[upC]} ở phía trên. Cho Rubik nằm vừa trong khung lưới.`),
          h('div', { class: 'card row', style: 'justify-content:center' }, isoCube(guide, { size: 150, label: 'Cầm Rubik như hình' }), h('div', { class: 'col', style: 'align-items:center;gap:6px' }, swatch(centerC), h('span', { class: 'muted' }, 'nhìn vào camera'), swatch(upC, true), h('span', { class: 'muted' }, 'ở trên'))),
          h('div', { class: 'row' },
            k > 0 ? h('button', { class: 'pill outline grow', on: { click: () => { k--; render(); } } }, icon('undo'), 'Chụp lại mặt vừa rồi') : null,
            h('button', { class: 'pill outline grow', on: { click: () => { stop(); renderEditor('Chạm vào từng ô để tô màu nhé.'); } } }, icon('palette'), 'Tô màu bằng tay'),
          ),
        ),
      ),
    );
    video.play().catch(() => {});
  }

  /** Sau mặt thứ 6: cho xem kết quả, một nút chính "Đúng rồi" để đi tiếp. */
  function showResult(guess: Color[]) {
    clear(root);
    const v = validateState(guess);
    const back = applyAlg(guess, "x2 y'"); // 3 mặt còn lại: dưới (trên hình), trái (trước), sau (phải)
    const views = h('div', { class: 'card row wrap', style: 'justify-content:center' },
      h('div', { class: 'cap col', style: 'align-items:center;gap:4px' }, isoCube(guess, { size: 170, label: 'Mặt trên, trước, phải' }), h('span', { class: 'muted' }, 'Trên · trước · phải')),
      h('div', { class: 'cap col', style: 'align-items:center;gap:4px' }, isoCube(back, { size: 170, label: 'Mặt dưới, trái, sau' }), h('span', { class: 'muted' }, 'Dưới · trái · sau')),
    );
    if (v.ok) {
      root.append(
        topBar('Cô đọc được Rubik rồi!', () => { stop(); onBack(); }),
        teacher('Rubik của con giống hình này không?', 'Đúng thì bấm nút xanh để học tiếp'),
        views,
        h('button', { class: 'big green', on: { click: () => onDone(guess) } }, icon('check'), 'Đúng rồi, học tiếp'),
        h('div', { class: 'row' },
          h('button', { class: 'pill outline grow', on: { click: () => renderEditor('Chạm màu ở bảng, rồi chạm ô sai để sửa nhé.', guess) } }, icon('palette'), 'Sửa màu'),
          h('button', { class: 'pill outline grow', on: { click: restart } }, icon('camera'), 'Chụp lại từ đầu'),
        ),
      );
    } else {
      root.append(
        topBar('Có vài ô cô đọc chưa đúng', () => { stop(); onBack(); }),
        teacher('Có vài ô cô đọc chưa đúng. Nhờ bố mẹ sửa giúp nhé!', 'Ô nhấp nháy là ô cô nghi bị sai'),
        h('div', { class: 'row' }, h('button', { class: 'pill outline grow', on: { click: restart } }, icon('camera'), 'Chụp lại từ đầu')),
        h('div', { class: 'card scroll' }, colorEditor(guess, (s) => onDone(s), { doneLabel: 'Đúng rồi, học tiếp', showIssues: true })),
      );
    }
  }

  function restart() {
    k = 0;
    samples.fill(undefined);
    render();
    start();
  }

  function renderEditor(msg: string, guess?: Color[]) {
    clear(root);
    root.append(topBar('Sửa màu', () => { stop(); onBack(); }), teacher(msg), h('div', { class: 'card scroll' }, colorEditor(guess ?? expected, (s) => onDone(s), { doneLabel: 'Đúng rồi, học tiếp', showIssues: true })));
  }

  if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
    render();
    start();
  } else renderEditor('Máy này không có camera. Chạm vào từng ô để tô màu nhé.');
  return { el: root, dispose: stop };
}
