import { stopVoice } from '../voice';
import { clear } from './dom';

export interface Screen {
  el: HTMLElement;
  dispose?: () => void;
}

/** Ngăn xếp màn hình: push giữ màn dưới còn sống (vd. đang học → bị lạc → chụp lại → quay về đúng chỗ). */
let stack: Screen[] = [];
const app = () => document.getElementById('app')!;

function mount(s: Screen) {
  stopVoice();
  clear(app());
  app().append(s.el);
  window.scrollTo(0, 0);
}

export function show(s: Screen) {
  for (const x of stack) x.dispose?.();
  stack = [s];
  mount(s);
}

export function push(s: Screen) {
  stack.push(s);
  mount(s);
}

/** Bỏ các màn phía trên cho tới khi còn `depth` màn. */
export function popTo(depth: number) {
  while (stack.length > Math.max(1, depth)) stack.pop()!.dispose?.();
  mount(stack[stack.length - 1]);
}

export const depth = () => stack.length;
