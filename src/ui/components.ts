import type { Color } from '../core/cube';
import { pieceFaces } from '../core/pieceFaces';
import { COLOR_CSS } from '../three/CubeView';
import { say, stopVoice } from '../voice';
import { load, save } from '../store';
import { h, svg } from './dom';
import { icon } from './icons';

export function topBar(title: string | Node, onBack?: () => void, ...right: (Node | null)[]) {
  return h(
    'header',
    { class: 'top' },
    onBack ? h('button', { class: 'round', 'aria-label': 'Quay lại', on: { click: onBack } }, icon('back')) : null,
    h('h1', {}, title),
    ...right,
    // màn có sẵn nút bên phải (vd. chọn cách học) thì nút im lặng nằm chỗ khác để tiêu đề không bị chèn
    right.some(Boolean) ? null : muteButton(),
  );
}

/** Nút im lặng có ở mọi màn: tắt là không phát âm thanh nào nữa (kể cả giọng máy); bật lại thì cô nói một câu để biết. */
export function muteButton(cls = 'round') {
  const btn = h('button', { class: cls + ' mutebtn' });
  const paint = () => {
    const on = load().settings.voice;
    btn.className = cls + ' mutebtn' + (on ? '' : ' on');
    btn.setAttribute('aria-label', on ? 'Tắt tiếng' : 'Bật tiếng');
    btn.replaceChildren(icon(on ? 'speaker' : 'mute'));
  };
  btn.addEventListener('click', () => {
    const d = load();
    d.settings.voice = !d.settings.voice;
    save(d);
    if (!d.settings.voice) stopVoice();
    else say('Đã bật giọng cô.', true);
    paint();
  });
  paint();
  return btn;
}

/** Lời cô: chữ to + nút loa đọc lại. Chữ chỉ là phụ, hình và giọng là chính. */
/** rich: hình thay chữ "Cô", lời giải thích hiện cả trên điện thoại (màn khác ẩn dòng nhỏ), và cách cô nói lại khi bấm loa. */
export function teacher(text: string, sub?: string | Node, autoSay = true, rich?: { cls?: string; pic?: Node; replay: () => void }) {
  const spoken = text + (typeof sub === 'string' && sub ? '. ' + sub : '');
  if (autoSay) setTimeout(() => say(spoken), 60);
  return h(
    'div',
    { class: 'card teacher' + (rich ? ' rich ' + (rich.cls ?? '') : '') },
    rich?.pic ? h('div', { class: 'facepic', 'aria-hidden': 'true' }, rich.pic) : h('div', { class: 'face', 'aria-hidden': 'true' }, 'Cô'),
    h('div', { class: 'grow' }, h('p', {}, text), sub ? h('div', { class: 'sub' }, sub) : null),
    h('button', { class: 'round blue', 'aria-label': 'Nghe cô nói lại', on: { click: () => (rich ? rich.replay() : say(spoken, true)) } }, icon('speaker')),
  );
}

/** Hình nhỏ "cầm như hình": trên / trước / phải. */
export function holdBadge(up: Color, front: Color, right: Color, label = 'Cầm như hình') {
  const el = svg(
    `<svg viewBox="0 0 40 42" role="img" aria-label="Cầm Rubik như hình"><polygon points="20,3 37,12 20,21 3,12" fill="${COLOR_CSS[up]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/><polygon points="3,12 20,21 20,39 3,30" fill="${COLOR_CSS[front]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/><polygon points="20,21 37,12 37,30 20,39" fill="${COLOR_CSS[right]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  );
  return h('div', { class: 'hold' }, el, h('span', {}, label));
}

export function swatch(c: Color, sm = false) {
  return h('span', { class: 'swatch' + (sm ? ' sm' : ''), style: `background:${COLOR_CSS[c]}`, 'aria-hidden': 'true' });
}

export function celebrate(text: string, stars: number, onClose: () => void) {
  say(text);
  const ov = h(
    'div',
    { class: 'celebrate', role: 'dialog', 'aria-label': text },
    h(
      'div',
      { class: 'card' },
      h('div', { class: 'stars-big' }, ...[0, 1, 2].map((i) => icon(i < stars ? 'star' : 'starOutline', ''))),
      h('div', { class: 'teacher' }, h('p', {}, text)),
      h(
        'button',
        {
          class: 'big green',
          on: {
            click: () => {
              ov.remove();
              onClose();
            },
          },
        },
        icon('check'),
        'Tiếp',
      ),
    ),
  );
  document.body.append(ov);
}

// ---------------------------------------------------------------------------
// Viên Rubik 3D nhỏ (hình iso): để bé hình dung "bạn" là một viên, không phải hai ô màu rời
// ---------------------------------------------------------------------------
/** Viên 3D nhỏ. kind 'home': khung nét đứt có ngôi nhà (chỗ trống); 'unknown': viên có dấu ? */
export function pieceIcon(colors: Color[], size = 52, kind: 'piece' | 'home' | 'unknown' = 'piece'): SVGSVGElement {
  const [t, l, r] = pieceFaces(colors);
  const P = { top: [[30, 5], [55, 17.5], [30, 30], [5, 17.5]], left: [[5, 17.5], [30, 30], [30, 56], [5, 43.5]], right: [[30, 30], [55, 17.5], [55, 43.5], [30, 56]] } as const;
  const inset = (q: readonly (readonly number[])[], k = 0.78) => {
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    return q.map((p) => `${(cx + (p[0] - cx) * k).toFixed(1)},${(cy + (p[1] - cy) * k).toFixed(1)}`).join(' ');
  };
  const pts = (q: readonly (readonly number[])[]) => q.map((p) => p.join(',')).join(' ');
  const fill = (c?: Color) => (kind === 'unknown' ? '#F1F4FA' : c ? COLOR_CSS[c] : '#3A4050');
  let body: string;
  if (kind === 'home') {
    // chỗ trống: khung nét đứt, mỗi mặt nhạt theo màu tâm bên cạnh (trắng thì xám nhạt), ngôi nhà ở mặt trên
    const tint = (c?: Color) => (!c ? '#fff' : c === 'W' ? '#E3E7EF' : COLOR_CSS[c]);
    body = [[t, 'top'], [l, 'left'], [r, 'right']].map(([c, f]) => `<polygon points="${pts(P[f as 'top'])}" fill="${tint(c as Color | undefined)}" fill-opacity="${c && c !== 'W' ? 0.45 : 1}" stroke="#2F6FEB" stroke-width="2" stroke-dasharray="4 3" stroke-linejoin="round"/>`).join('') +
      `<g transform="translate(30 17.5)"><circle r="9" fill="#fff" stroke="#2F6FEB" stroke-width="2"/><path d="M-4.5 0.5 L0 -4 L4.5 0.5 M-3.2 -0.5 V4.5 H3.2 V-0.5" fill="none" stroke="#2F6FEB" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></g>`;
  } else {
    body = `<polygon points="5,17.5 30,5 55,17.5 55,43.5 30,56 5,43.5" fill="#1B1F2A" stroke="#1B1F2A" stroke-width="3" stroke-linejoin="round"/>` +
      [[t, 'top'], [l, 'left'], [r, 'right']].map(([c, f]) => `<polygon points="${inset(P[f as 'top'])}" fill="${fill(c as Color | undefined)}" stroke="${kind === 'unknown' ? '#8A95B0' : 'none'}" stroke-width="1.5" stroke-linejoin="round"/>`).join('') +
      (kind === 'unknown' ? `<text x="30" y="38" text-anchor="middle" font-size="22" font-weight="900" fill="#8A95B0" font-family="Nunito, sans-serif">?</text>` : '');
  }
  return svg(`<svg viewBox="0 0 60 61" width="${size}" height="${size}" aria-hidden="true">${body}</svg>`, 'piece3d');
}

/**
 * Chạm vào một hình (thẻ mục tiêu, thẻ bị đẩy ra…) thì cô giải thích: bong bóng chữ hiện ngay dưới hình và đọc to.
 * Giọng luôn đọc vì bé chủ động hỏi.
 */
export function explainOnTap<T extends HTMLElement>(el: T, text: () => string): T {
  el.classList.add('tapexplain');
  el.setAttribute('role', 'button');
  el.setAttribute('tabindex', '0');
  const show = (ev: Event) => {
    ev.stopPropagation();
    const t = text();
    document.querySelectorAll('.bubble').forEach((b) => b.remove());
    const r = el.getBoundingClientRect();
    const b = h('div', { class: 'bubble', role: 'status' }, h('span', { class: 'bface', 'aria-hidden': 'true' }, 'Cô'), h('span', {}, t));
    document.body.append(b);
    const bw = Math.min(340, window.innerWidth - 24);
    b.style.width = bw + 'px';
    b.style.left = Math.max(12, Math.min(window.innerWidth - bw - 12, r.left + r.width / 2 - bw / 2)) + 'px';
    b.style.top = r.bottom + 8 + 'px';
    const close = () => { b.remove(); document.removeEventListener('pointerdown', close, true); };
    setTimeout(() => document.addEventListener('pointerdown', close, true), 50);
    setTimeout(close, Math.max(4000, t.length * 90));
    say(t, true);
  };
  el.addEventListener('click', show);
  el.addEventListener('keydown', (e) => { if ((e as KeyboardEvent).key === 'Enter') show(e); });
  return el;
}


/**
 * Nút 👁 trên khung 3D: chuyển giữa Rubik đủ màu và Rubik xám (chỉ tô các viên cần xem).
 * Lựa chọn được nhớ cho cả app (giống công tắc trong Góc bố mẹ).
 */
export function colorToggle(view: { setGreyOut(v: boolean): void }, after?: (full: boolean) => void): HTMLElement {
  const isFull = () => load().settings.fullColor === true;
  const btn = h('button', { class: 'chip colortog' }) as HTMLButtonElement;
  const paint = () => {
    const full = isFull();
    btn.className = 'chip colortog' + (full ? ' full' : '');
    btn.setAttribute('aria-pressed', String(full));
    btn.setAttribute('aria-label', full ? 'Đang đủ màu. Chạm để chỉ tô màu cần xem' : 'Đang chỉ tô màu cần xem. Chạm để xem đủ màu');
    btn.replaceChildren(h('span', { 'aria-hidden': 'true' }, full ? '🌈' : '🔍'), h('span', { class: 'padlbl' }, full ? 'Đủ màu' : 'Màu cần xem'));
  };
  btn.addEventListener('click', () => {
    const d = load();
    d.settings.fullColor = !isFull();
    save(d);
    const full = d.settings.fullColor === true;
    view.setGreyOut(!full);
    paint();
    say(full ? 'Rubik đủ màu.' : 'Chỉ tô màu các bạn cần xem.', true);
    after?.(full);
  });
  paint();
  return btn;
}
