/**
 * Chụp lại Rubik bằng camera, từng mặt một, có hình 3D hướng dẫn cầm.
 * Nhận diện màu đơn giản, chạy hoàn toàn trên máy (không gửi ảnh đi đâu):
 *  - Lấy màu trung bình ở 9 ô của khung lưới.
 *  - Sau khi chụp đủ 6 mặt, gán mỗi ô vào màu của TÂM gần nhất (tâm biết trước màu).
 *  - Mở lưới sửa màu để bố mẹ/bé chỉnh, rồi kiểm tra hợp lệ.
 */
import { FACES, FACE_FRAMES, applyAlg, centerIndex, type Color, type CubeState, type FaceName } from '../core/cube';
import { COLOR_NAME } from '../core/validate';
import { h, clear } from './dom';
import { icon } from './icons';
import { isoCube } from './iso';
import { teacher, topBar, swatch } from './components';
import { colorEditor } from './editor';
import type { Screen } from './router';

const ORDER: FaceName[] = ['F', 'R', 'B', 'L', 'U', 'D'];

/** Cách đưa mặt `f` về phía trước để camera thấy (chỉ để vẽ hình hướng dẫn). */
const SHOW: Record<FaceName, string> = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };

function rgbToLab([r, g, b]: number[]): number[] {
  const f = (c: number) => {
    c /= 255;
    return c > 0.04045 ? Math.pow((c + 0.055) / 1.055, 2.4) : c / 12.92;
  };
  const R = f(r), G = f(g), B = f(b);
  let x = (R * 0.4124 + G * 0.3576 + B * 0.1805) / 0.95047;
  let y = R * 0.2126 + G * 0.7152 + B * 0.0722;
  let z = (R * 0.0193 + G * 0.1192 + B * 0.9505) / 1.08883;
  const t = (v: number) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116);
  x = t(x); y = t(y); z = t(z);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}

/** Gán màu: mỗi ô vào tâm gần nhất trong không gian Lab. Xuất ra để kiểm thử. */
export function classify(samples: number[][], centerColors: Color[]): Color[] {
  const labs = samples.map(rgbToLab);
  const refs = centerColors.map((c, fi) => ({ c, lab: labs[fi * 9 + 4] }));
  return labs.map((l) => {
    let best = refs[0];
    let bd = Infinity;
    for (const r of refs) {
      const d = (l[0] - r.lab[0]) ** 2 * 0.5 + (l[1] - r.lab[1]) ** 2 + (l[2] - r.lab[2]) ** 2;
      if (d < bd) { bd = d; best = r; }
    }
    return best.c;
  });
}

export function captureScreen(expected: CubeState, onBack: () => void, onDone: (s: CubeState) => void): Screen {
  const root = h('div', { class: 'screen' });
  const samples: number[][] = new Array(54);
  let k = 0;
  let stream: MediaStream | undefined;
  const video = h('video', { class: 'cam', autoplay: true, playsinline: true, muted: true });

  const stop = () => stream?.getTracks().forEach((t) => t.stop());

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream;
      render();
    } catch {
      renderEditor('Không mở được camera. Con nhờ bố mẹ chạm vào từng ô để tô màu nhé.');
    }
  }

  function snap() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) return;
    const c = document.createElement('canvas');
    c.width = vw; c.height = vh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(video, 0, 0);
    // khung lưới: hình vuông 70% chiều cao, ở giữa (khớp CSS .camgrid, video object-fit: cover)
    const box = video.getBoundingClientRect();
    const scale = Math.max(box.width / vw, box.height / vh);
    const side = (box.height * 0.7) / scale;
    const x0 = vw / 2 - side / 2, y0 = vh / 2 - side / 2;
    const f = ORDER[k];
    const fi = FACES.indexOf(f);
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 3; col++) {
        const cx = x0 + (col + 0.5) * (side / 3), cy = y0 + (r + 0.5) * (side / 3);
        const d = g.getImageData(Math.round(cx - side / 18), Math.round(cy - side / 18), Math.round(side / 9), Math.round(side / 9)).data;
        let R = 0, G = 0, B = 0, n = 0;
        for (let i = 0; i < d.length; i += 4) { R += d[i]; G += d[i + 1]; B += d[i + 2]; n++; }
        samples[fi * 9 + r * 3 + col] = [R / n, G / n, B / n];
      }
    k++;
    if (k >= 6) {
      stop();
      const centers = FACES.map((F) => expected[centerIndex(F)]);
      const result = classify(samples, centers);
      renderEditor('Cô đoán màu như hình. Ô nào sai thì chạm để sửa nhé.', result);
    } else render();
  }

  function render() {
    clear(root);
    const f = ORDER[k];
    const fr = FACE_FRAMES[f];
    void fr;
    const centerC = expected[centerIndex(f)];
    const upFace: FaceName = f === 'U' ? 'B' : f === 'D' ? 'F' : 'U';
    const upC = expected[centerIndex(upFace)];
    // hình hướng dẫn: khối đã xoay để mặt cần chụp ở phía trước
    const guide = applyAlg(expected, SHOW[f]);
    root.append(
      topBar(`Chụp mặt ${k + 1}/6`, () => { stop(); onBack(); }),
      h(
        'div',
        { class: 'split' },
        h('section', { class: 'stage3d', style: 'padding:12px' }, h('div', { class: 'camwrap' }, video, h('div', { class: 'camgrid', 'aria-hidden': 'true' }, ...Array.from({ length: 9 }, () => h('div'))))),
        h(
          'div',
          { class: 'col' },
          teacher(`Quay mặt có tâm ${COLOR_NAME[centerC]} vào camera`, `Tâm ${COLOR_NAME[upC]} ở phía trên. Đặt Rubik vừa khung lưới.`),
          h('div', { class: 'card row', style: 'justify-content:center' }, isoCube(guide, { size: 170, label: 'Cầm Rubik như hình' }), h('div', { class: 'col', style: 'align-items:center' }, swatch(centerC), h('span', { class: 'muted' }, 'nhìn vào camera'), swatch(upC, true), h('span', { class: 'muted' }, 'ở trên'))),
          h('button', { class: 'big blue', on: { click: snap } }, icon('camera'), 'Chụp'),
          h('button', { class: 'pill outline', on: { click: () => { stop(); renderEditor('Chạm vào từng ô để tô màu nhé.'); } } }, icon('palette'), 'Tô màu bằng tay'),
        ),
      ),
    );
  }

  function renderEditor(msg: string, guess?: Color[]) {
    clear(root);
    root.append(topBar('Kiểm tra màu', () => { stop(); onBack(); }), teacher(msg), h('div', { class: 'card scroll' }, colorEditor(guess ?? expected, (s) => onDone(s), { doneLabel: 'Xong rồi' })));
  }

  if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
    render();
    start();
  } else renderEditor('Máy này không có camera. Chạm vào từng ô để tô màu nhé.');
  return { el: root, dispose: stop };
}
