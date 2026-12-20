/**
 * Chụp lại Rubik bằng camera, từng mặt một — chạy hoàn toàn trên máy, không gửi ảnh đi đâu.
 *
 * Luồng (mỗi mặt):
 *  1. Camera + lưới + hình 3D hướng dẫn cầm → bấm "Chụp".
 *  2. Ngay lập tức: ẢNH VỪA CHỤP đặt cạnh 9 Ô CÔ ĐỌC ĐƯỢC. Ô nào sai, chạm vào
 *     ô đó → đổi sang màu đoán tiếp theo (không cần đọc chữ). "Đúng rồi" → mặt sau.
 *  3. Đủ 6 mặt: cân lại để mỗi màu đủ 9 ô, ô nào bị đổi thì nhấp nháy để xem lại,
 *     vẫn có ảnh chụp bên cạnh từng mặt. Hợp lệ → "Đúng rồi, học tiếp".
 * Mặt trắng chụp đầu tiên để cân bằng trắng theo ánh đèn trong nhà.
 */
import { FACES, applyAlg, centerIndex, type Color, type CubeState, type FaceName } from '../core/cube';
import { validateState, COLOR_NAME, type ValidationIssue } from '../core/validate';
import { fixFaceRotations, rotateFaces, rotSource } from '../core/orient';
import { COLOR_CSS } from '../three/CubeView';
import { say } from '../voice';
import { h, clear } from './dom';
import { icon } from './icons';
import { isoCube } from './iso';
import { teacher, topBar, swatch } from './components';
import { balance, classifyAll, classifyFace, medianRGB, type Guess, type RGB } from '../core/colors';
import { colorEditor } from './editor';
import type { Screen } from './router';

const ORDER: FaceName[] = ['U', 'F', 'R', 'B', 'L', 'D'];

/** Cách đưa mặt `f` về phía trước để camera thấy (chỉ để vẽ hình hướng dẫn). */
const SHOW: Record<FaceName, string> = { F: '', R: 'y', B: 'y2', L: "y'", U: "x'", D: 'x' };
const UP_OF: Record<FaceName, FaceName> = { U: 'B', D: 'F', F: 'U', R: 'U', B: 'U', L: 'U' };

export function captureScreen(expected: CubeState, onBack: () => void, onDone: (s: CubeState) => void): Screen {
  const root = h('div', { class: 'screen' });
  const samples: (RGB | undefined)[] = new Array(54);
  const photos: (HTMLCanvasElement | undefined)[] = new Array(6);
  const colors: Color[] = [...expected];
  const guesses: (Guess | undefined)[] = new Array(54);
  const tapped = new Set<number>();
  let k = 0;
  let turned: FaceName[] = [];
  let stream: MediaStream | undefined;
  const video = h('video', { class: 'cam', autoplay: true, playsinline: true, muted: true });
  const flash = h('div', { class: 'camflash' });
  const camBox = h('div', { class: 'camwrap' }, video, h('div', { class: 'camgrid', 'aria-hidden': 'true' }, ...Array.from({ length: 9 }, () => h('div'))), flash);
  const centerOf = (f: FaceName) => expected[centerIndex(f)];
  const stop = () => stream?.getTracks().forEach((t) => t.stop());

  async function start() {
    if (stream) return;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 } }, audio: false });
      video.srcObject = stream;
      await video.play().catch(() => {});
    } catch {
      renderEditor('Không mở được camera. Nhờ bố mẹ chạm vào từng ô để đổi màu nhé.');
    }
  }

  function strip() {
    return h('div', { class: 'faces6', 'aria-label': `Đã chụp ${k} trên 6 mặt` }, ...ORDER.map((f, i) => {
      const fi = FACES.indexOf(f);
      return h('div', { class: 'mini' + (i === k ? ' now' : '') + (i < k ? '' : ' empty') }, ...Array.from({ length: 9 }, (_, j) => h('span', { style: `background:${i < k || j === 4 ? COLOR_CSS[colors[fi * 9 + j]] : '#D5DAE3'}` })));
    }));
  }

  function snap() {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) { say('Camera chưa sẵn sàng, con chờ một chút nhé', true); return; }
    const c = document.createElement('canvas');
    c.width = vw; c.height = vh;
    const g = c.getContext('2d', { willReadFrequently: true })!;
    g.drawImage(video, 0, 0);
    // Khung camera vuông, video phủ kín (object-fit: cover), lưới chiếm 76% ở giữa.
    const box = camBox.getBoundingClientRect();
    const scale = Math.max(box.width / vw, box.height / vh);
    const side = (box.width * 0.76) / scale;
    const x0 = vw / 2 - side / 2, y0 = vh / 2 - side / 2;
    const f = ORDER[k];
    const fi = FACES.indexOf(f);
    const face: RGB[] = [];
    for (let r = 0; r < 3; r++)
      for (let col = 0; col < 3; col++) {
        const cx = x0 + (col + 0.5) * (side / 3), cy = y0 + (r + 0.5) * (side / 3);
        const w = Math.max(3, Math.round(side / 9));
        face.push(medianRGB(g.getImageData(Math.round(cx - w / 2), Math.round(cy - w / 2), w, w).data));
      }
    // ảnh cắt đúng vùng lưới để so với kết quả
    const ph = document.createElement('canvas');
    ph.width = ph.height = 240;
    ph.getContext('2d')!.drawImage(c, x0, y0, side, side, 0, 0, 240, 240);
    photos[fi] = ph;
    face.forEach((v, j) => (samples[fi * 9 + j] = v));
    // đoán ngay mặt này với các tâm đã biết
    const known: Partial<Record<Color, RGB>> = {};
    for (const F of FACES) { const s = samples[FACES.indexOf(F) * 9 + 4]; if (s) known[centerOf(F)] = s; }
    classifyFace(face, centerOf(f), known).forEach((gs, j) => { guesses[fi * 9 + j] = gs; colors[fi * 9 + j] = j === 4 ? centerOf(f) : gs.ranked[0]; tapped.delete(fi * 9 + j); });
    flash.classList.add('on');
    requestAnimationFrame(() => requestAnimationFrame(() => flash.classList.remove('on')));
    renderCheck();
  }

  /** Lưới 3x3 chạm để đổi màu; bên cạnh là ảnh thật. */
  function faceGrid(fi: number, cell: number, blink: Set<number> = new Set()) {
    const grid = h('div', { class: 'tapgrid', style: `--c:${cell}px`, role: 'group', 'aria-label': 'Chạm vào ô sai để đổi màu' });
    for (let j = 0; j < 9; j++) {
      const i = fi * 9 + j;
      const btn = h('button', {
        class: 'tapcell' + (blink.has(i) ? ' bad' : '') + (j === 4 ? ' center' : ''),
        style: `background:${COLOR_CSS[colors[i]]}`,
        'aria-label': `Ô ${j + 1}: ${COLOR_NAME[colors[i]]}. Chạm để đổi màu`,
        disabled: j === 4 ? true : undefined,
        on: { click: () => {
          const order = guesses[i]?.ranked ?? (['W', 'Y', 'O', 'R', 'G', 'B'] as Color[]);
          const cur = order.indexOf(colors[i]);
          colors[i] = order[(cur + 1) % order.length];
          tapped.add(i);
          blink.delete(i);
          btn.style.background = COLOR_CSS[colors[i]];
          btn.classList.remove('bad');
          btn.setAttribute('aria-label', `Ô ${j + 1}: ${COLOR_NAME[colors[i]]}. Chạm để đổi màu`);
        } },
      });
      grid.append(btn);
    }
    return grid;
  }

  function compare(fi: number, cell: number, blink?: Set<number>) {
    const ph = photos[fi];
    const img = ph ? (() => { const c = document.createElement('canvas'); c.width = c.height = 240; c.getContext('2d')!.drawImage(ph, 0, 0); c.className = 'photo'; c.style.width = c.style.height = `${cell * 3 + 12}px`; return c; })() : h('div');
    return h('div', { class: 'compare-face' },
      h('div', { class: 'col', style: 'align-items:center;gap:4px' }, icon('camera'), img),
      h('div', { class: 'arrowsm', 'aria-hidden': 'true' }, '→'),
      h('div', { class: 'col', style: 'align-items:center;gap:4px' }, h('span', { class: 'muted', style: 'font-size:14px' }, 'Cô đọc'), faceGrid(fi, cell, blink)),
    );
  }

  function renderLive() {
    clear(root);
    const f = ORDER[k];
    const centerC = centerOf(f);
    const upC = centerOf(UP_OF[f]);
    root.append(
      topBar(`Chụp mặt ${k + 1}/6`, () => { stop(); onBack(); }),
      h('div', { class: 'split' },
        h('section', { class: 'card col', style: 'align-items:stretch' }, camBox, strip(), h('button', { class: 'big blue', on: { click: snap } }, icon('camera'), `Chụp mặt ${k + 1}`)),
        h('div', { class: 'col' },
          teacher(`Quay mặt có tâm ${COLOR_NAME[centerC]} vào camera`, `Tâm ${COLOR_NAME[upC]} ở phía trên. Cho Rubik nằm vừa khung lưới, chỗ sáng, không chói.`),
          h('div', { class: 'card row', style: 'justify-content:center' }, isoCube(applyAlg(expected, SHOW[f]), { size: 150, label: 'Cầm Rubik như hình' }), h('div', { class: 'col', style: 'align-items:center;gap:6px' }, swatch(centerC), h('span', { class: 'muted' }, 'nhìn vào camera'), swatch(upC, true), h('span', { class: 'muted' }, 'ở trên'))),
          h('button', { class: 'pill outline', on: { click: () => { stop(); renderEditor('Chạm vào từng ô để đổi màu nhé.'); } } }, icon('palette'), 'Tô màu bằng tay'),
        ),
      ),
    );
    video.play().catch(() => {});
  }

  function renderCheck() {
    clear(root);
    const fi = FACES.indexOf(ORDER[k]);
    say('Con so ảnh với các ô cô đọc nhé. Ô nào sai, con chạm vào ô đó để đổi màu.');
    root.append(
      topBar(`Kiểm tra mặt ${k + 1}/6`, () => { stop(); onBack(); }),
      teacher('Ô nào khác ảnh, con chạm vào để đổi màu', 'Chạm nhiều lần cho tới khi đúng màu', false),
      h('div', { class: 'card', style: 'display:flex;justify-content:center' }, compare(fi, Math.max(30, Math.min(64, Math.floor((Math.min(window.innerWidth, 900) - 110) / 7))))),
      h('div', { class: 'row' },
        h('button', { class: 'pill outline grow', on: { click: () => renderLive() } }, icon('camera'), 'Chụp lại'),
        h('button', { class: 'big green grow', on: { click: () => { k++; if (k >= 6) { stop(); finish(); } else renderLive(); } } }, icon('check'), 'Đúng rồi'),
      ),
    );
  }

  /** Đủ 6 mặt: cân lại các ô chưa chạm để mỗi màu đủ 9 ô, rồi tự xoay mặt bị cầm lệch. */
  function finish() {
    const centers = FACES.map((F) => centerOf(F));
    const all = classifyAll(samples as RGB[], centers);
    const before = [...colors];
    balance(colors, all.guesses, (i) => i % 9 === 4 || tapped.has(i));
    for (let i = 0; i < 54; i++) if (i % 9 !== 4 && !tapped.has(i)) guesses[i] = { ...all.guesses[i], ranked: [colors[i], ...all.guesses[i].ranked.filter((c) => c !== colors[i])] };
    const changed = new Set<number>();
    for (let i = 0; i < 54; i++) if (before[i] !== colors[i]) changed.add(i);
    autoTurn();
    renderResult(changed);
  }

  /** Bé cầm lệch 90/180 độ: màu đúng nhưng ghép sai. Thử xoay từng mặt cho khối hợp lệ. */
  function autoTurn(): boolean {
    if (validateState(colors).ok) return true;
    const fix = fixFaceRotations(colors);
    if (!fix) return false;
    const q = fix.rots;
    colors.splice(0, 54, ...rotateFaces(colors, q));
    const g2 = rotateFaces(guesses, q), s2 = rotateFaces(samples, q);
    g2.forEach((x, i) => (guesses[i] = x));
    s2.forEach((x, i) => (samples[i] = x));
    const tapIdx = [...tapped];
    tapped.clear();
    for (const i of tapIdx) {
      const f = Math.floor(i / 9), src = rotSource(q[f]);
      tapped.add(f * 9 + src.indexOf(i % 9));
    }
    FACES.forEach((F, f) => {
      if (!q[f]) return;
      const ph = photos[f];
      if (ph) {
        const c = document.createElement('canvas');
        c.width = c.height = 240;
        const g = c.getContext('2d')!;
        g.translate(120, 120);
        g.rotate((q[f] * Math.PI) / 2);
        g.drawImage(ph, -120, -120);
        photos[f] = c;
      }
      if (!turned.includes(F)) turned.push(F);
    });
    return true;
  }

  /** Giải thích bằng hình vì sao khối chưa đúng: các màu của viên không có thật, gạch chéo. */
  function whyCard(issue: ValidationIssue) {
    const cs = issue.facelets.length && issue.facelets.length <= 3 ? issue.facelets.map((i) => colors[i]) : [];
    return h('div', { class: 'card row', style: 'justify-content:center;gap:12px;flex-wrap:wrap' },
      cs.length
        ? h('div', { class: 'row', style: 'gap:4px;position:relative' }, ...cs.map((c) => swatch(c)), h('span', { class: 'nox', 'aria-hidden': 'true' }, '✕'))
        : h('span', { class: 'nox', 'aria-hidden': 'true', style: 'position:static' }, '✕'),
      h('span', { class: 'muted', style: 'max-width:420px' }, issue.message),
    );
  }

  function renderResult(blink: Set<number>) {
    clear(root);
    const v = validateState(colors);
    // Khối hợp lệ thì không nhấp nháy gì nữa: hợp lệ là bằng chứng mạnh rằng màu đúng.
    const bad = v.ok ? new Set<number>() : new Set<number>([...blink, ...v.issues.flatMap((x) => x.facelets)].filter((i) => i % 9 !== 4));
    const turnedNote = turned.length ? `Con cầm hơi lệch ${turned.length} mặt, cô đã tự xoay lại cho khớp rồi.` : undefined;
    const cell = Math.max(26, Math.min(34, Math.floor((window.innerWidth - 120) / 7)));
    root.append(
      topBar(v.ok ? 'Cô đọc xong rồi!' : bad.size ? 'Sửa các ô nhấp nháy' : 'Rubik chưa khớp', () => { stop(); onBack(); }),
      teacher(v.ok ? 'Rubik của con đúng như hình này rồi!' : 'Ô nhấp nháy có thể sai. So với ảnh, chạm vào ô để đổi màu.', v.ok ? turnedNote : 'Nếu khó quá, bấm Chụp lại từ đầu.'),
      ...(v.ok ? [] : [whyCard(v.issues[0])]),
      h('div', { class: 'card scroll' }, h('div', { class: 'faces-review' }, ...ORDER.map((f) => {
        const el = compare(FACES.indexOf(f), cell, bad);
        if (turned.includes(f)) el.prepend(h('span', { class: 'turned', title: 'Cô đã xoay lại mặt này' }, '↻'));
        return el;
      }))),
      h('div', { class: 'row' },
        h('button', { class: 'pill outline grow', on: { click: restart } }, icon('camera'), 'Chụp lại từ đầu'),
        h('button', { class: 'big green grow', on: { click: () => {
          if (autoTurn()) { const r = validateState(colors); if (r.ok) { onDone([...colors]); return; } }
          say('Vẫn còn ô chưa đúng. Con xem hình viên bị gạch nhé.', true);
          renderResult(new Set());
        } } }, icon('check'), 'Đúng rồi, học tiếp'),
      ),
    );
    if (v.ok && turned.length) say(turnedNote!);
    else if (!v.ok) say('Có vài ô cô chưa chắc. Con so với ảnh và chạm vào ô nhấp nháy để đổi màu nhé.');
  }

  function restart() {
    k = 0;
    samples.fill(undefined);
    photos.fill(undefined);
    tapped.clear();
    turned = [];
    colors.splice(0, 54, ...expected);
    renderLive();
    start();
  }

  function renderEditor(msg: string) {
    clear(root);
    root.append(topBar('Sửa màu', () => { stop(); onBack(); }), teacher(msg), h('div', { class: 'card scroll' }, colorEditor(colors, (s) => onDone(s), { doneLabel: 'Đúng rồi, học tiếp', showIssues: true })));
  }

  if (typeof navigator.mediaDevices?.getUserMedia === 'function') {
    renderLive();
    start();
  } else renderEditor('Máy này không có camera. Chạm vào từng ô để đổi màu nhé.');
  return { el: root, dispose: stop };
}
