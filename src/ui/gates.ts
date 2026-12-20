/**
 * Hai lớp khoá:
 *  1. Mã mở app: nhập một lần trên mỗi máy, máy tự nhớ. Kho công khai chỉ chứa
 *     bản băm PBKDF2 (150.000 vòng, có muối), không chứa mã.
 *  2. Khoá Góc bố mẹ: một phép tính (trẻ 5 tuổi chưa làm được).
 */
import { h, clear } from './dom';
import { icon } from './icons';
import type { Screen } from './router';

export const APP_CODE = {
  salt: '17d8c2641599c4a9945055fcbb48d4a1',
  hash: '6891b231d847a39c87b2f6c458df643671a2f35a1089ec4849d30f8b7bb8153b',
  iterations: 150000,
  length: 6,
};
const UNLOCK_KEY = 'rubik-cua-bap:unlocked';

const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');

export async function hashCode(code: string, salt = APP_CODE.salt, iterations = APP_CODE.iterations): Promise<string> {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(code), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: new TextEncoder().encode(salt), iterations, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

export const isUnlocked = () => localStorage.getItem(UNLOCK_KEY) === APP_CODE.hash;

function keypad(len: number, onSubmit: (v: string, fail: () => void) => void) {
  let v = '';
  const dots = h('div', { class: 'code-dots', 'aria-live': 'polite' });
  const draw = () => {
    clear(dots);
    for (let i = 0; i < len; i++) dots.append(h('span', { class: i < v.length ? 'f' : '' }));
  };
  const fail = () => {
    v = '';
    draw();
    dots.classList.remove('shake');
    void dots.offsetWidth;
    dots.classList.add('shake');
  };
  const press = (d: string) => {
    if (v.length >= len) return;
    v += d;
    draw();
    if (v.length === len) onSubmit(v, fail);
  };
  const pad = h(
    'div',
    { class: 'keypad' },
    ...['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => h('button', { on: { click: () => press(d) } }, d)),
    h('button', { 'aria-label': 'Xoá', on: { click: () => { v = v.slice(0, -1); draw(); } } }, icon('back')),
    h('button', { on: { click: () => press('0') } }, '0'),
    h('span'),
  );
  draw();
  return h('div', { class: 'col', style: 'align-items:center' }, dots, pad);
}

export function appGate(onOk: () => void): Screen {
  const el = h(
    'div',
    { class: 'screen', style: 'justify-content:center;align-items:center' },
    h('div', { class: 'round blue', style: 'width:84px;height:84px;font-size:36px' }, icon('lock')),
    h('h1', { style: 'margin:0;font-size:28px;text-align:center' }, 'Rubik của Bắp'),
    h('p', { class: 'muted', style: 'margin:0;text-align:center' }, 'Bố mẹ nhập mã mở app (chỉ cần một lần trên máy này)'),
    keypad(APP_CODE.length, async (v, fail) => {
      if ((await hashCode(v)) === APP_CODE.hash) {
        localStorage.setItem(UNLOCK_KEY, APP_CODE.hash);
        onOk();
      } else fail();
    }),
  );
  return { el };
}

/** Khoá Góc bố mẹ bằng một phép cộng có nhớ. */
export function parentGate(onOk: () => void, onBack: () => void): Screen {
  const a = 6 + Math.floor(Math.random() * 4);
  const b = 5 + Math.floor(Math.random() * 5);
  const ans = String(a + b);
  const el = h(
    'div',
    { class: 'screen', style: 'justify-content:center;align-items:center' },
    h('div', { style: 'align-self:stretch' }, h('button', { class: 'round', 'aria-label': 'Quay lại', on: { click: onBack } }, icon('back'))),
    h('div', { class: 'round', style: 'width:84px;height:84px;font-size:36px' }, icon('lock')),
    h('h1', { style: 'margin:0;font-size:26px;text-align:center' }, 'Góc bố mẹ'),
    h('p', { style: 'margin:0;font-size:34px;font-weight:900' }, `${a} + ${b} = ?`),
    keypad(ans.length, (v, fail) => (v === ans ? onOk() : fail())),
  );
  return { el };
}
