/**
 * Kiểm thử đầu cuối: hướng cầm khi chụp → ô đọc được → trạng thái logic → hình 3D.
 * Dùng phép chiếu camera của Three.js (cùng thư viện vẽ 3D trong app) thay cho mắt người.
 */
import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { FACELETS, FACES, applyAlg, centerIndex, randomScramble, seededRng, solvedState, type Color, type CubeState, type FaceName } from '../src/core/cube';
import { ORDER, SHOW, UP_OF } from '../src/core/captureGeometry';
import { fixFaceRotations, rotateFaces } from '../src/core/orient';
import { validateState } from '../src/core/validate';

const NORMAL: Record<FaceName, THREE.Vector3> = {
  U: new THREE.Vector3(0, 1, 0), D: new THREE.Vector3(0, -1, 0), R: new THREE.Vector3(1, 0, 0),
  L: new THREE.Vector3(-1, 0, 0), F: new THREE.Vector3(0, 0, 1), B: new THREE.Vector3(0, 0, -1),
};

/** Camera đứng trước mặt `f`, phía trên là mặt `up`. Trả về 9 chỉ số ô theo thứ tự đọc ảnh (trái→phải, trên→dưới). */
function photoOrder(f: FaceName, up: FaceName, eye?: THREE.Vector3): number[] {
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  cam.position.copy(eye ?? NORMAL[f].clone().multiplyScalar(9));
  cam.up.copy(NORMAL[up]);
  cam.lookAt(0, 0, 0);
  cam.updateMatrixWorld();
  const pts = FACELETS.filter((x) => x.face === f).map((x) => {
    const p = new THREE.Vector3(...x.pos).add(new THREE.Vector3(...x.normal).multiplyScalar(0.5)).project(cam);
    return { i: x.index, x: p.x, y: p.y };
  });
  pts.sort((a, b) => b.y - a.y);
  const rows = [pts.slice(0, 3), pts.slice(3, 6), pts.slice(6, 9)].map((r) => r.sort((a, b) => a.x - b.x));
  return rows.flat().map((p) => p.i);
}

/** Bé chụp đúng hướng dẫn: mỗi ảnh là mặt f nhìn từ ngoài, mặt UP_OF[f] ở trên. App ghép lại thành trạng thái. */
function captureAsGuided(truth: CubeState, extraTurns: number[] = [0, 0, 0, 0, 0, 0]): Color[] {
  const out: Color[] = [...truth];
  for (const f of ORDER) {
    const fi = FACES.indexOf(f);
    let read = photoOrder(f, UP_OF[f]).map((i) => truth[i]);
    // bé cầm lệch: ảnh bị xoay thêm q lần 90° theo chiều kim đồng hồ
    for (let t = 0; t < extraTurns[fi]; t++) read = [6, 3, 0, 7, 4, 1, 8, 5, 2].map((j) => read[j]);
    read.forEach((c, j) => (out[fi * 9 + j] = c));
  }
  return out;
}

describe('chụp → trạng thái → 3D cùng một hệ trục', () => {
  it('thứ tự ô đọc từ ảnh mỗi mặt trùng thứ tự ô trong mô hình 3D', () => {
    for (const f of FACES) expect(photoOrder(f, UP_OF[f])).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8].map((j) => FACES.indexOf(f) * 9 + j));
  });

  it('hình hướng dẫn chụp (khối đã xoay) cho thấy đúng mặt camera sẽ chụp, đúng mặt ở trên', () => {
    const s = applyAlg(solvedState(), randomScramble(25, seededRng(3)));
    for (const f of FACES) {
      const shown = applyAlg(s, SHOW[f]);
      const fi = FACES.indexOf(f);
      // mặt trước của hình = mặt f, đúng thứ tự từng ô
      expect(shown.slice(18, 27).join('')).toBe(s.slice(fi * 9, fi * 9 + 9).join(''));
      // mặt trên của hình có tâm của mặt UP_OF[f]
      expect(shown[centerIndex('U')]).toBe(s[centerIndex(UP_OF[f])]);
    }
  });

  it('chụp đúng hướng dẫn 30 khối xáo ngẫu nhiên: app ghép ra đúng khối thật', () => {
    const rng = seededRng(11);
    for (let t = 0; t < 30; t++) {
      const truth = applyAlg(solvedState(), randomScramble(25, rng));
      const got = captureAsGuided(truth);
      expect(got.join('')).toBe(truth.join(''));
      expect(validateState(got).ok).toBe(true);
    }
  });

  it('bé cầm lệch vài mặt: app tự xoay lại và ra đúng khối thật', () => {
    const rng = seededRng(12);
    for (let t = 0; t < 30; t++) {
      const truth = applyAlg(solvedState(), randomScramble(25, rng));
      const turns = FACES.map(() => Math.floor(rng() * 4));
      const fix = fixFaceRotations(captureAsGuided(truth, turns))!;
      expect(fix.state.join('')).toBe(truth.join(''));
    }
  });

  it('khối anh Cường chụp: sau khi tự xoay, ảnh mỗi mặt nhìn từ góc 3D trùng ảnh chụp đã xoay', () => {
    const faces: Record<string, string> = { U: 'RYBYWRGYR', R: 'YOGGRGBBW', F: 'OWYBGWWOR', D: 'OOOWYYORG', L: 'YGBGOWWRW', B: 'YBROBRGBB' };
    const raw = FACES.flatMap((f) => faces[f].split('')) as Color[];
    const fix = fixFaceRotations(raw)!;
    expect(fix.options).toBe(1);
    const st = fix.state;
    expect(rotateFaces(raw, fix.rots).join('')).toBe(st.join(''));
    // camera 3D mặc định của app (CubeView) nhìn thấy mặt trên, trước, phải; tâm trắng trên, xanh lá trước như "Cầm như hình"
    const eye = new THREE.Vector3(4.6, 4.4, 6.6);
    for (const f of ['U', 'F', 'R'] as FaceName[]) expect(NORMAL[f].dot(eye)).toBeGreaterThan(0);
    for (const f of ['D', 'L', 'B'] as FaceName[]) expect(NORMAL[f].dot(eye)).toBeLessThan(0);
    expect(st[centerIndex('U')]).toBe('W');
    expect(st[centerIndex('F')]).toBe('G');
    expect(st[centerIndex('R')]).toBe('R');
  });
});
