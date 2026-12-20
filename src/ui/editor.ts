/**
 * Nhập / sửa màu Rubik (bố mẹ). Lưới 6 mặt theo đúng hướng cầm:
 *        [U]
 *   [L]  [F]  [R]  [B]
 *        [D]
 * Tâm cố định theo hướng cầm đã chọn. Có hoàn tác, kiểm tra hợp lệ, tô sáng ô nghi vấn.
 */
import { COLORS, FACES, type Color, type CubeState, type FaceName } from '../core/cube';
import { validateState, COLOR_NAME } from '../core/validate';
import { COLOR_CSS } from '../three/CubeView';
import { h, clear } from './dom';
import { icon } from './icons';

const LAYOUT: (FaceName | null)[][] = [
  [null, 'U', null, null],
  ['L', 'F', 'R', 'B'],
  [null, 'D', null, null],
];
const FACE_LABEL: Record<FaceName, string> = { U: 'Trên', D: 'Dưới', F: 'Trước', B: 'Sau', L: 'Trái', R: 'Phải' };

export function colorEditor(initial: CubeState, onDone: (s: CubeState) => void, opts: { highlightFace?: FaceName; doneLabel?: string; showIssues?: boolean } = {}) {
  let s: Color[] = [...initial];
  const undo: Color[][] = [];
  let paint: Color | null = null; // chưa chọn màu: chạm ô là đổi sang màu kế tiếp
  let bad = new Set<number>(opts.showIssues ? validateState(initial).issues.flatMap((x) => x.facelets) : []);
  const wrap = h('div', { class: 'col' });

  const render = () => {
    clear(wrap);
    const pal = h(
      'div',
      { class: 'palette', role: 'group', 'aria-label': 'Chọn màu để tô' },
      ...COLORS.map((c) =>
        h('button', {
          class: paint === c ? 'on' : '',
          style: `background:${COLOR_CSS[c]}`,
          'aria-label': 'Màu ' + COLOR_NAME[c],
          'aria-pressed': String(paint === c),
          on: { click: () => { paint = paint === c ? null : c; render(); } },
        }),
      ),
    );
    const net = h('div', { class: 'net', style: '--cell: max(18px, min(44px, calc((100vw - 110px) / 12), 5.2vmin))' });
    for (const row of LAYOUT)
      for (const f of row) {
        if (!f) {
          net.append(h('div'));
          continue;
        }
        const fi = FACES.indexOf(f);
        const face = h('div', { class: 'face' + (opts.highlightFace === f ? ' hl' : ''), role: 'group', 'aria-label': 'Mặt ' + FACE_LABEL[f] });
        for (let k = 0; k < 9; k++) {
          const i = fi * 9 + k;
          face.append(
            h('button', {
              class: 'cell' + (k === 4 ? ' center' : '') + (bad.has(i) ? ' bad' : ''),
              style: `background:${COLOR_CSS[s[i]]}`,
              'aria-label': `Mặt ${FACE_LABEL[f]} ô ${k + 1}: ${COLOR_NAME[s[i]]}`,
              disabled: k === 4 ? true : undefined,
              on: {
                click: () => {
                  if (k === 4) return;
                  undo.push([...s]);
                  s[i] = paint ?? COLORS[(COLORS.indexOf(s[i]) + 1) % COLORS.length];
                  bad.delete(i);
                  render();
                },
              },
            }),
          );
        }
        net.append(face);
      }
    const res = validateState(s);
    const issues = h('div', { class: 'issues' }, ...res.issues.map((x) => h('div', { class: 'issue' + (x.kind === 'physical' ? ' physical' : '') }, (x.kind === 'physical' ? 'Không thể xoay ra được: ' : 'Nhập màu: ') + x.message)));
    wrap.append(
      pal,
      net,
      h(
        'div',
        { class: 'row wrap', style: 'justify-content:center' },
        h('button', { class: 'pill outline', on: { click: () => { const p = undo.pop(); if (p) { s = p; render(); } } } }, icon('undo'), 'Hoàn tác'),
        h(
          'button',
          {
            class: 'pill outline',
            on: {
              click: () => {
                undo.push([...s]);
                s = s.map((_, i) => s[Math.floor(i / 9) * 9 + 4]);
                render();
              },
            },
          },
          icon('check'),
          'Khối đã giải',
        ),
      ),
      res.ok ? h('div', { class: 'issue', style: 'background:#e8f8ee;border-color:#8fd3a8' }, 'Trạng thái hợp lệ.') : issues,
      h(
        'button',
        {
          class: 'big green',
          on: {
            click: () => {
              const r = validateState(s);
              if (!r.ok) {
                bad = new Set(r.issues.flatMap((x) => x.facelets));
                render();
                return;
              }
              onDone(s);
            },
          },
        },
        icon('check'),
        opts.doneLabel ?? 'Xong',
      ),
    );
  };
  render();
  return wrap;
}
