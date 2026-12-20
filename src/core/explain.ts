/**
 * Giải thích "VÌ SAO" cho từng bước và từng lượt xoay, để bé hiểu chứ không học vẹt.
 * Mọi lý do được tính từ chính trạng thái khối trước và sau lượt xoay (vị trí viên ngôi sao,
 * nhà của nó, các bạn đã về nhà), không viết tay theo từng công thức.
 */
import { applyAlg, centerColor, findPiece, FACELETS, type Color, type CubeState, type FaceName, type Move } from './cube';
import { COLOR_NAME } from './validate';
import { crossEdges, homePos, middleEdges, pieceHome, whiteCorners, type PlanStep, type StageId } from './solver';

export type WhyKind = 'home' | 'flip-piece' | 'under-home' | 'up' | 'down' | 'around' | 'restore' | 'clear' | 'open' | 'formula' | 'turn-top' | 'flip-cube';

export interface MoveWhy {
  kind: WhyKind;
  text: string;
  /** lượt này có làm viên ngôi sao đổi chỗ không (để hỏi bé đoán) */
  movesStar: boolean;
}

const names = (cs: Color[]) => cs.map((c) => COLOR_NAME[c]).join('–');

/** Các bạn đã về nhà cần giữ ở chặng này (không tính viên đang đưa về). */
function keepSet(s: CubeState, stage: StageId): Color[][] {
  if (stage === 1) return crossEdges(s);
  if (stage === 2) return [...crossEdges(s), ...whiteCorners(s)];
  return [...crossEdges(s), ...whiteCorners(s), ...middleEdges(s)];
}
const sameSet = (a: Color[], b: Color[]) => a.length === b.length && a.every((c) => b.includes(c));
function homeCount(s: CubeState, stage: StageId, except?: Color[]) {
  return keepSet(s, stage).filter((p) => !(except && sameSet(p, except)) && pieceHome(s, p)).length;
}

/** Nhà của viên ở đâu và vì sao: mỗi màu của viên khớp một tâm. */
export function homeWhy(s: CubeState, target: Color[]): { colors: Color[]; faces: FaceName[]; text: string } {
  const p = findPiece(s, target);
  const faces: FaceName[] = [];
  for (const c of target) {
    const f = (['U', 'R', 'F', 'D', 'L', 'B'] as FaceName[]).find((F) => centerColor(s, F) === c);
    if (f) faces.push(f);
  }
  void p;
  const kind = target.length === 3 ? 'góc' : 'cạnh';
  const text = `Bạn có màu ${names(target)}, nên nhà của bạn là ô ${kind} nằm giữa tâm ${target.map((c) => COLOR_NAME[c]).join(' và tâm ')}. Màu nào ở cạnh tâm cùng màu đó.`;
  return { colors: target, faces, text };
}

const STAGE_FORMULA: Partial<Record<StageId, string>> = {
  2: 'Bốn lượt "xuống – đi – lên – về" đưa góc lên nhà mà chữ thập trắng vẫn y nguyên. Góc chưa quay đúng màu thì lặp lại.',
  3: 'Công thức đưa bạn xuống tầng giữa. Nó làm lạc vài bạn một lúc rồi đưa về lại, nên các tầng dưới vẫn y nguyên.',
  4: 'Công thức lật các bạn cạnh vàng lên trên mà không đụng hai tầng dưới.',
  5: 'Công thức xoay các góc cho màu vàng quay lên trên. Hai tầng dưới vẫn y nguyên.',
  6: 'Công thức đổi chỗ ba góc vòng quanh cho đúng nhà: màu của góc khớp với ba tâm quanh nó.',
  7: 'Công thức đổi chỗ ba bạn cạnh vòng quanh cho đúng nhà. Xong là giải xong Rubik!',
};

/** Vì sao cả bước này (đọc trước khi làm). */
export function stepWhy(s: CubeState, step: PlanStep): string {
  if (step.kind === 'flip') return step.stage >= 3 ? 'Từ chặng này mình làm ở mặt vàng, nên lật cho vàng lên trên.' : 'Chữ thập trắng làm ở mặt trên, nên lật cho trắng lên trên.';
  if (step.kind === 'turn-top') return 'Xoay tầng trên cho màu các bạn khớp với tâm ở mặt bên.';
  if (step.target) return homeWhy(s, step.target).text + (STAGE_FORMULA[step.stage] && step.stage !== 1 ? ' ' + STAGE_FORMULA[step.stage] : '');
  return STAGE_FORMULA[step.stage] ?? step.say;
}

/** Vì sao lượt xoay này. */
export function moveWhy(s: CubeState, step: PlanStep, m: Move): MoveWhy {
  const nx = applyAlg(s, [m]);
  if (step.kind === 'flip' || 'xyz'.includes(m.base)) return { kind: 'flip-cube', text: 'Lật cả khối, không viên nào đổi chỗ với nhau.', movesStar: false };
  if (step.kind === 'turn-top') return { kind: 'turn-top', text: 'Xoay tầng trên tới khi màu các bạn khớp với tâm bên dưới.', movesStar: false };
  const t = step.target;
  if (!t) return { kind: 'formula', text: 'Một phần của công thức. Làm đủ cả chuỗi thì các tầng dưới lại y nguyên.', movesStar: false };

  const a = findPiece(s, t)!, b = findPiece(nx, t)!;
  const p0 = a.piece.pos, p1 = b.piece.pos;
  const moved = p0.join() !== p1.join() || [...a.faceletOf].some(([c, i]) => b.faceletOf.get(c) !== i);
  const before = homeCount(s, step.stage, t), after = homeCount(nx, step.stage, t);

  if (!moved) {
    if (after > before) return { kind: 'restore', text: 'Xoay trả lại: bạn đã về nhà quay về đúng chỗ, không bị lạc.', movesStar: false };
    if (pieceHome(s, t)) return { kind: 'restore', text: 'Bạn ngôi sao đã về nhà. Lượt này xoay trả tầng kia về như cũ cho gọn.', movesStar: false };
    if (after < before) return { kind: 'clear', text: 'Tạm cho bạn đã về nhà tránh đường một chút. Lát nữa xoay trả lại.', movesStar: false };
    return { kind: 'open', text: 'Xoay tầng khác để mở đường cho bạn ngôi sao.', movesStar: false };
  }
  if (pieceHome(nx, t)) return { kind: 'home', text: `Bạn về đúng nhà rồi: màu ${names(t)} nằm cạnh tâm cùng màu.`, movesStar: true };
  // Chặng 3 trở đi là công thức: từng lượt lẻ không có nghĩa riêng, nói ý của cả công thức
  if (step.stage >= 3) return { kind: 'formula', text: 'Một phần của công thức đưa bạn về nhà. Làm đủ cả chuỗi thì các tầng dưới lại y nguyên.', movesStar: true };
  const h = homePos(nx, t);
  if (p1.join() === h.join()) return { kind: 'flip-piece', text: 'Bạn tới nhà rồi nhưng đang bị lộn màu, mình đi một vòng để quay đúng màu.', movesStar: true };
  // "lên/xuống" theo trục của mặt chứa nhà (mặt trắng ở chặng 1–2, tầng giữa ở chặng 3)
  const up = FACELETS[[...homeFaceletsOf(nx, t)][0]].normal; // pháp tuyến mặt nhà theo màu đầu tiên của viên (trắng hoặc màu cạnh)
  const lvl = (p: readonly number[]) => p[0] * up[0] + p[1] * up[1] + p[2] * up[2];
  const col = (p: readonly number[]) => p.map((x, i) => x - up[i] * lvl(p)).join();
  if (col(p1) === col(h) && lvl(p1) < lvl(h)) return { kind: 'under-home', text: 'Đưa bạn tới đứng ngay dưới nhà, sẵn sàng đi lên.', movesStar: true };
  if (lvl(p1) > lvl(p0)) return { kind: 'up', text: 'Đưa bạn lên cao hơn, gần nhà hơn.', movesStar: true };
  if (lvl(p1) < lvl(p0)) return { kind: 'down', text: 'Đưa bạn xuống dưới trước. Ở dưới bạn đi lại được mà không đụng các bạn đã về nhà.', movesStar: true };
  return { kind: 'around', text: 'Đưa bạn đi vòng quanh tầng, tới gần nhà hơn.', movesStar: true };
}

/** Ô nhà theo thứ tự màu của viên. */
function homeFaceletsOf(s: CubeState, t: Color[]): number[] {
  const h = homePos(s, t);
  return t.map((c) => FACELETS.find((f) => f.pos.join() === h.join() && centerColor(s, f.face) === c)!.index);
}
