import type { Color } from '../core/cube';
import { COLOR_CSS } from '../three/CubeView';
import { say } from '../voice';
import { h, svg } from './dom';
import { icon } from './icons';

export function topBar(title: string, onBack?: () => void, ...right: (Node | null)[]) {
  return h(
    'header',
    { class: 'top' },
    onBack ? h('button', { class: 'round', 'aria-label': 'Quay lại', on: { click: onBack } }, icon('back')) : null,
    h('h1', {}, title),
    ...right,
  );
}

/** Lời cô: chữ to + nút loa đọc lại. Chữ chỉ là phụ, hình và giọng là chính. */
export function teacher(text: string, sub?: string, autoSay = true) {
  if (autoSay) setTimeout(() => say(text + (sub ? '. ' + sub : '')), 60);
  return h(
    'div',
    { class: 'card teacher' },
    h('div', { class: 'face', 'aria-hidden': 'true' }, 'Cô'),
    h('div', { class: 'grow' }, h('p', {}, text), sub ? h('div', { class: 'sub' }, sub) : null),
    h('button', { class: 'round blue', 'aria-label': 'Nghe cô nói lại', on: { click: () => say(text + (sub ? '. ' + sub : ''), true) } }, icon('speaker')),
  );
}

/** Hình nhỏ "cầm như hình": trên / trước / phải. */
export function holdBadge(up: Color, front: Color, right: Color) {
  const el = svg(
    `<svg viewBox="0 0 40 42" role="img" aria-label="Cầm Rubik như hình"><polygon points="20,3 37,12 20,21 3,12" fill="${COLOR_CSS[up]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/><polygon points="3,12 20,21 20,39 3,30" fill="${COLOR_CSS[front]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/><polygon points="20,21 37,12 37,30 20,39" fill="${COLOR_CSS[right]}" stroke="#1B1F2A" stroke-width="2.5" stroke-linejoin="round"/></svg>`,
  );
  return h('div', { class: 'hold' }, el, h('span', {}, 'Cầm như hình'));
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
