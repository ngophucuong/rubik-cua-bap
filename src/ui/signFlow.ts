/**
 * "Cô hỏi – con chọn hình" (anh Cường 25/12: kế thừa cách dạy từng trường hợp, đặc biệt đánh dấu cách cầm, cách xoay).
 * Luồng: cô hỏi → bé chạm hình giống khối của mình → hình cách cầm → từng cụm lượt xoay (mỗi lượt một hình có mũi tên
 * trên đúng tầng xoay, cuối cụm có hình "được rồi") → nhìn lại. Hình dựng từ khối ảo thật nên luôn đúng.
 */
import { FACELETS, applyAlg, findPiece, invertAlg, parseAlg, solvedState, type Color, type CubeState, type Move } from '../core/cube';
import { ALGS, homeFacelets } from '../core/solver';
import { moveCode, moveShort, moveSpoken } from '../core/moveText';
import { isoCube } from './iso';
import { h, clear } from './dom';
import { holdBadge, teacher, topBar } from './components';
import { icon } from './icons';
import { say } from '../voice';
import type { Screen } from './router';

interface Cluster { name: string; alg: string; gain: string }
interface FlowCase { id: string; label: string; pic: CubeState; piece: Color[]; hold: string; clusters: Cluster[]; done: string }
interface Flow { stage: number; title: string; ask: string; keepY: number; cases: FlowCase[] }

// khối mẫu: vàng trên, trắng dưới, xanh lá ở trước
const BASE = applyAlg(solvedState(), 'z2');
const pieceOf = (s: CubeState, idxs: number[]): Color[] => idxs.map((i) => s[i]);
// "2 ra, 2 về": mỗi thần chú 4 lượt là 2 lượt đưa ra rồi 2 lượt đưa về; sau mỗi nửa có hình để bé so.
const RIGHT_CL: Cluster[] = [
  { name: 'Gạt hàng trên sang trái', alg: 'U', gain: 'Viên tránh sang bên, nhường chỗ cho tay phải.' },
  { name: 'Tay phải: 2 ra', alg: 'R U', gain: 'Nửa đầu thần chú số 1: đưa ra. So khối với hình.' },
  { name: 'Tay phải: 2 về', alg: "R' U'", gain: 'Nửa sau: đưa về. Xong thần chú số 1.' },
  { name: 'Quay cả khối sang trái', alg: 'y', gain: 'Nhà giờ ở trước-trái, ngay trước tay trái.' },
  { name: 'Tay trái: 2 ra', alg: "L' U'", gain: 'Nửa đầu thần chú tay trái: đưa ra.' },
  { name: 'Tay trái: 2 về', alg: 'L U', gain: 'Viên chui vào nhà, hai tầng dưới nguyên vẹn.' },
];
const LEFT_CL: Cluster[] = [
  { name: 'Gạt hàng trên sang phải', alg: "U'", gain: 'Viên tránh sang bên, nhường chỗ cho tay trái.' },
  { name: 'Tay trái: 2 ra', alg: "L' U'", gain: 'Nửa đầu thần chú tay trái: đưa ra. So khối với hình.' },
  { name: 'Tay trái: 2 về', alg: 'L U', gain: 'Nửa sau: đưa về. Xong thần chú tay trái.' },
  { name: 'Quay cả khối sang phải', alg: "y'", gain: 'Nhà giờ ở trước-phải, ngay trước tay phải.' },
  { name: 'Tay phải: 2 ra', alg: 'R U', gain: 'Nửa đầu thần chú số 1: đưa ra.' },
  { name: 'Tay phải: 2 về', alg: "R' U'", gain: 'Viên chui vào nhà, hai tầng dưới nguyên vẹn.' },
];
function middleFlow(): Flow {
  const r = applyAlg(BASE, invertAlg(parseAlg(ALGS.middleRight)));
  const l = applyAlg(BASE, invertAlg(parseAlg(ALGS.middleLeft)));
  // viên kẹt: thần chú sang phải trên khối xong đẩy một viên vàng vào nhà, viên tầng giữa lên trên
  const stuck0 = applyAlg(BASE, parseAlg(ALGS.middleRight));
  return {
    stage: 3, title: 'Tầng giữa', keepY: 0,
    ask: 'Con tìm chữ T ở mặt trước. Màu trên đỉnh viên chữ T giống tâm bên nào?',
    cases: [
      { id: 'right', label: 'Giống tâm bên phải', pic: r, piece: pieceOf(r, [7, 19]), hold: 'Vàng ở trên. Chữ T ngược ở mặt trước (cột giữa và hàng dưới cùng màu).', clusters: RIGHT_CL, done: 'Viên đã vào nhà bên phải. Hai tầng dưới vẫn nguyên.' },
      { id: 'left', label: 'Giống tâm bên trái', pic: l, piece: pieceOf(l, [7, 19]), hold: 'Vàng ở trên. Chữ T ngược ở mặt trước (cột giữa và hàng dưới cùng màu).', clusters: LEFT_CL, done: 'Viên đã vào nhà bên trái. Hai tầng dưới vẫn nguyên.' },
      { id: 'stuck', label: 'Không có chữ T, viên kẹt ở giữa', pic: stuck0, piece: [], hold: 'Vàng ở trên. Quay cả khối cho chỗ kẹt ra trước-phải.', clusters: [{ name: 'Quay cả khối sang phải', alg: "y'", gain: 'Chỗ kẹt ở trước-phải.' }, ...RIGHT_CL.map((c, i) => (i === 5 ? { ...c, gain: 'Viên kẹt bật lên hàng trên.' } : c))], done: 'Viên kẹt đã lên hàng trên. Giờ con tìm chữ T như trường hợp trên.' },
    ],
  };
}
function cornerFlow(): Flow {
  const sexy = "R U R' U'";
  const mk = (n: number) => applyAlg(BASE, Array(6 - n).fill(sexy).join(' '));
  const cl = (n: number): Cluster[] => Array.from({ length: n }, (_, k) => ({ name: `Thần chú số 1 · lần ${k + 1}/${n}`, alg: sexy, gain: k === n - 1 ? 'Góc chui xuống nhà, trắng úp đáy.' : 'Chưa xong, làm tiếp lần nữa.' }));
  const piece = (s: CubeState) => pieceOf(s, [8, 20, 9]);
  return {
    stage: 2, title: 'Góc trắng', keepY: -1,
    ask: 'Góc có màu trắng nằm ngay trên nhà (trên, trước, phải). Ô trắng của góc nhìn về đâu?',
    cases: [
      { id: 'r1', label: 'Nhìn sang phải: 1 lần', pic: mk(1), piece: piece(mk(1)), hold: 'Trắng ở dưới đáy. Nhà ở góc dưới, trước, phải.', clusters: cl(1), done: 'Góc đã về nhà.' },
      { id: 'u3', label: 'Nhìn lên trên: 3 lần', pic: mk(3), piece: piece(mk(3)), hold: 'Trắng ở dưới đáy. Nhà ở góc dưới, trước, phải.', clusters: cl(3), done: 'Góc đã về nhà.' },
      { id: 'f5', label: 'Nhìn ra trước: 5 lần', pic: mk(5), piece: piece(mk(5)), hold: 'Trắng ở dưới đáy. Nhà ở góc dưới, trước, phải.', clusters: cl(5), done: 'Góc đã về nhà.' },
    ],
  };
}
export const FLOWS: Record<number, () => Flow> = { 2: cornerFlow, 3: middleFlow };

export function signFlowScreen(stage: number, onBack: () => void): Screen {
  const flow = FLOWS[stage]();
  const root = h('div', { class: 'screen flowscr' });
  let c: FlowCase | undefined;
  let step = -1; // -1 cầm, 0..n-1 cụm, n nhìn lại
  const starOf = (s: CubeState, cs: Color[]) => (cs.length ? [...(findPiece(s, cs)?.faceletOf.values() ?? [])] : []);
  const pic = (s: CubeState, size: number, m?: Move, withHome = true) => isoCube(s, {
    // không vẽ ngôi sao đè lên ô: màu từng ô của viên chính là dấu hiệu bé cần nhìn. Viên giữ màu, ô không cần nhìn tô xám.
    size, layer: m,
    home: withHome && c && c.piece.length ? [...homeFacelets(s, c.piece).values()].filter((i) => !starOf(s, c!.piece).includes(i)) : undefined,
    keep: (i) => FACELETS[i].pos[1] <= flow.keepY || (!!c && starOf(s, c.piece).includes(i)),
  });
  const stateAt = (k: number) => { let s = c!.pic; for (let j = 0; j < k; j++) s = applyAlg(s, c!.clusters[j].alg); return s; };

  function render() {
    clear(root);
    const dots = h('div', { class: 'flowdots' }, ...(c ? [-1, ...c.clusters.map((_, i) => i), c.clusters.length] : []).map((k) => h('span', { class: 'fd' + (k === step ? ' on' : k < step ? ' ok' : '') })));
    const body = h('div', { class: 'col scroll flowbody' });
    root.append(topBar(`Cô hỏi: ${flow.title}`, onBack), body);
    if (!c) {
      body.append(teacher('Con thấy hình nào?', flow.ask, false),
        h('div', { class: 'flowcases' }, ...flow.cases.map((fc) => h('button', { class: 'card flowcase', on: { click: () => { c = fc; step = -1; say(fc.label, true); say('Cầm như hình: ' + fc.hold); render(); } } },
          isoCube(fc.pic, { size: 120, keep: (i) => FACELETS[i].pos[1] <= flow.keepY || starOf(fc.pic, fc.piece).includes(i) }), h('b', {}, fc.label)))));
      return;
    }
    const n = c.clusters.length;
    if (step === -1) {
      body.append(dots, teacher('✋ Cầm như hình', c.hold, false),
        h('div', { class: 'card flowhold' }, pic(c.pic, 170), h('div', { class: 'flowholdtxt' },
          holdBadge(c.pic[4], c.pic[22], c.pic[13], 'Trên · trước · phải'),
          h('div', {}, c.hold), h('small', {}, 'Viên cần đưa giữ màu · 🏠 nhà · ô xám chưa cần nhìn'))));
    } else if (step < n) {
      const cl = c.clusters[step];
      const s0 = stateAt(step);
      const ms = parseAlg(cl.alg);
      const frames: { s: CubeState; m: Move }[] = [];
      let t = s0;
      for (const m of ms) { frames.push({ s: t, m }); t = applyAlg(t, [m]); }
      body.append(dots, teacher(`Bước nhỏ ${step + 1}/${n}: ${cl.name}`, `Làm xong được: ${cl.gain}`, false),
        h('div', { class: 'card flowturn' },
          h('div', { class: 'flowframes' }, ...frames.map((f, i) => h('button', { class: 'flowframe', on: { click: () => say(moveSpoken(f.m), true) } },
            h('span', { class: 'fn' }, String(i + 1)), pic(f.s, 92, f.m, false), h('b', {}, moveCode(f.m)), h('small', {}, moveShort(f.m))))),
          h('div', { class: 'flowgain' }, h('span', { class: 'eq' }, '➜'), h('div', {}, h('small', {}, '✅ Được rồi'), pic(t, 110)), h('div', { class: 'gaintxt' }, cl.gain))));
    } else {
      body.append(dots, teacher('👀 Nhìn lại', c.done, false),
        h('div', { class: 'card flowhold' }, pic(stateAt(n), 170), h('div', { class: 'flowholdtxt' }, h('b', {}, '🎉 ' + c.done))));
    }
    body.append(h('div', { class: 'row' },
      h('button', { class: 'tool grow', on: { click: () => { if (step === -1) c = undefined; else step--; render(); speak(); } } }, icon('undo'), h('span', { class: 'padlbl' }, step === -1 ? 'Chọn hình khác' : 'Lùi')),
      step < n
        ? h('button', { class: 'tool grow hot', on: { click: () => { step++; render(); speak(); } } }, icon('play'), h('span', { class: 'padlbl' }, step === -1 ? 'Bắt đầu xoay' : step === n - 1 ? 'Nhìn lại' : 'Bước tiếp'))
        : h('button', { class: 'tool grow hot', on: { click: () => { c = undefined; render(); say(flow.ask, true); } } }, icon('play'), h('span', { class: 'padlbl' }, 'Viên khác')),
    ));
  }
  function speak() {
    if (!c) { say(flow.ask, true); return; }
    const n = c.clusters.length;
    if (step === -1) say('Cầm như hình: ' + c.hold, true);
    else if (step < n) { say(c.clusters[step].name, true); say('Làm xong được: ' + c.clusters[step].gain); }
    else say(c.done, true);
  }
  render();
  say(flow.ask, true);
  return { el: root };
}
