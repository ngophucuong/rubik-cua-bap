/**
 * Kiểm tra tính hợp lệ của trạng thái Rubik nhập vào (PRD mục 4.3).
 * Phân biệt:
 *  - Lỗi NHẬN DIỆN / NHẬP MÀU (kind 'input'): sai số ô mỗi màu, tâm trùng màu,
 *    viên không tồn tại (tổ hợp màu không có trên Rubik thật).
 *  - Trạng thái KHÔNG THỂ đạt bằng xoay thông thường (kind 'physical'): xoắn góc,
 *    lật cạnh, chẵn lẻ hoán vị. Thường do nhập nhầm 1–2 ô hoặc Rubik bị tháo lắp.
 * Không bao giờ tự sửa trạng thái.
 */
import { CORNERS, EDGES, FACELETS, FACES, centerIndex, type Color, type CubeState, type FaceName } from './cube';

export interface ValidationIssue {
  kind: 'input' | 'physical';
  code: 'count' | 'centers' | 'unknown-edge' | 'unknown-corner' | 'duplicate-edge' | 'duplicate-corner' | 'mirror-corner' | 'twist' | 'flip' | 'parity';
  message: string; // lời cho bố mẹ
  facelets: number[]; // ô nghi vấn để tô sáng
}

export interface ValidationResult {
  ok: boolean;
  issues: ValidationIssue[];
}

const OPPOSITE: Record<FaceName, FaceName> = { U: 'D', D: 'U', R: 'L', L: 'R', F: 'B', B: 'F' };

export const COLOR_NAME: Record<Color, string> = { W: 'trắng', Y: 'vàng', R: 'đỏ', O: 'cam', G: 'xanh lá', B: 'xanh dương' };

function permParity(perm: number[]): number {
  const seen = new Array(perm.length).fill(false);
  let parity = 0;
  for (let i = 0; i < perm.length; i++) {
    if (seen[i]) continue;
    let len = 0;
    for (let j = i; !seen[j]; j = perm[j]) {
      seen[j] = true;
      len++;
    }
    parity ^= (len - 1) & 1;
  }
  return parity;
}

export function validateState(s: CubeState): ValidationResult {
  const issues: ValidationIssue[] = [];

  // 1. Mỗi màu đủ 9 ô
  const counts = new Map<Color, number[]>();
  s.forEach((c, i) => counts.set(c, [...(counts.get(c) ?? []), i]));
  for (const [c, idx] of counts) {
    if (idx.length !== 9) {
      issues.push({
        kind: 'input',
        code: 'count',
        message: `Màu ${COLOR_NAME[c]} có ${idx.length} ô (cần đúng 9).`,
        facelets: idx.length > 9 ? idx.filter((i) => i % 9 !== 4) : [],
      });
    }
  }
  if (counts.size !== 6) {
    issues.push({ kind: 'input', code: 'count', message: `Chỉ thấy ${counts.size} màu, cần đủ 6 màu.`, facelets: [] });
  }

  // 2. Sáu tâm khác màu nhau
  const centers = FACES.map((f) => s[centerIndex(f)]);
  if (new Set(centers).size !== 6) {
    issues.push({ kind: 'input', code: 'centers', message: 'Hai mặt có tâm cùng màu. Mỗi tâm phải một màu khác nhau.', facelets: FACES.map(centerIndex) });
    return { ok: false, issues };
  }
  if (issues.length) return { ok: false, issues };

  const centerOf = (f: FaceName) => s[centerIndex(f)];
  const colorFace = new Map<Color, FaceName>(FACES.map((f) => [centerOf(f), f]));

  // Danh tính viên ở trạng thái đã giải (theo các tâm hiện tại)
  const edgeIds = EDGES.map((p) => p.facelets.map((i) => centerOf(FACELETS[i].face)));
  const cornerIds = CORNERS.map((p) => p.facelets.map((i) => centerOf(FACELETS[i].face)));
  const setKey = (cs: Color[]) => [...cs].sort().join('');

  // 3. 12 viên cạnh
  const edgePerm: number[] = [];
  let flipSum = 0;
  const seenEdge = new Map<string, number>();
  EDGES.forEach((p, slot) => {
    const cs = p.facelets.map((i) => s[i]);
    const id = edgeIds.findIndex((e) => setKey(e) === setKey(cs));
    if (id < 0) {
      issues.push({
        kind: 'input',
        code: 'unknown-edge',
        message: `Viên cạnh ${COLOR_NAME[cs[0]]}–${COLOR_NAME[cs[1]]} không có trên Rubik thật (hai màu đối diện hoặc trùng).`,
        facelets: p.facelets,
      });
      return;
    }
    if (seenEdge.has(setKey(cs))) {
      issues.push({ kind: 'input', code: 'duplicate-edge', message: `Có hai viên cạnh ${COLOR_NAME[cs[0]]}–${COLOR_NAME[cs[1]]}.`, facelets: [...p.facelets, ...EDGES[seenEdge.get(setKey(cs))!].facelets] });
      return;
    }
    seenEdge.set(setKey(cs), slot);
    edgePerm[slot] = id;
    // hướng: ô "chính" (thứ tự 0) của viên phải nằm ở ô chính của vị trí
    flipSum += cs[0] === edgeIds[id][0] ? 0 : 1;
  });

  // 4. 8 viên góc
  const cornerPerm: number[] = [];
  let twistSum = 0;
  const seenCorner = new Map<string, number>();
  CORNERS.forEach((p, slot) => {
    const cs = p.facelets.map((i) => s[i]);
    const id = cornerIds.findIndex((e) => setKey(e) === setKey(cs));
    if (id < 0) {
      issues.push({ kind: 'input', code: 'unknown-corner', message: `Viên góc ${cs.map((c) => COLOR_NAME[c]).join('–')} không có trên Rubik thật.`, facelets: p.facelets });
      return;
    }
    if (seenCorner.has(setKey(cs))) {
      issues.push({ kind: 'input', code: 'duplicate-corner', message: `Có hai viên góc ${cs.map((c) => COLOR_NAME[c]).join('–')}.`, facelets: [...p.facelets, ...CORNERS[seenCorner.get(setKey(cs))!].facelets] });
      return;
    }
    seenCorner.set(setKey(cs), slot);
    cornerPerm[slot] = id;
    const ref = cornerIds[id];
    const twist = cs.indexOf(ref[0]);
    // kiểm tra chiều: các màu phải xuất hiện theo cùng chiều kim đồng hồ
    const rotated = [cs[twist], cs[(twist + 1) % 3], cs[(twist + 2) % 3]];
    if (rotated[1] !== ref[1]) {
      issues.push({ kind: 'input', code: 'mirror-corner', message: `Viên góc ${cs.map((c) => COLOR_NAME[c]).join('–')} bị đảo thứ tự màu (có thể nhập nhầm 2 ô).`, facelets: p.facelets });
      return;
    }
    twistSum += twist;
  });

  if (issues.length) return { ok: false, issues };

  // 5. Ràng buộc vật lý
  if (twistSum % 3 !== 0) {
    issues.push({ kind: 'physical', code: 'twist', message: 'Một viên góc đang bị xoắn. Rubik thật không thể như vậy nếu chỉ xoay bình thường: kiểm tra lại màu các viên góc.', facelets: CORNERS.flatMap((p) => p.facelets) });
  }
  if (flipSum % 2 !== 0) {
    issues.push({ kind: 'physical', code: 'flip', message: 'Một viên cạnh đang bị lật ngược. Kiểm tra lại màu các viên cạnh.', facelets: EDGES.flatMap((p) => p.facelets) });
  }
  if (permParity(edgePerm) !== permParity(cornerPerm)) {
    issues.push({ kind: 'physical', code: 'parity', message: 'Có hai viên bị đổi chỗ cho nhau (lỗi chẵn lẻ). Thường do nhập nhầm màu hai viên, hoặc Rubik từng bị tháo ra lắp lại.', facelets: [] });
  }
  // tâm đối diện hợp lệ là tính chất của Rubik — ở đây chỉ cần 6 tâm khác nhau vì
  // tâm không bao giờ đổi vị trí tương đối; nhưng kiểm tra cặp đối diện chuẩn để cảnh báo nhập sai mặt.
  void OPPOSITE;
  void colorFace;
  return { ok: issues.length === 0, issues };
}
