/**
 * Rubik 3D bằng Three.js.
 * - Trạng thái logic (CubeState) là nguồn sự thật: sau mỗi animation, khối được
 *   tô lại từ trạng thái logic mới (không tích luỹ sai số).
 * - Animation quay tầng bằng animationQuaternion (cùng trục/góc với logic).
 * - Mũi tên vẽ từ arrowPath (quỹ đạo thật của chuyển động).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { FACELETS, applyMove, inLayer, moveGeometry, type Color, type CubeState, type Move, type Vec3 } from '../core/cube';
import { arrowPath } from '../core/arrow';
import { animationQuaternion, ease } from './anim';

export const COLOR_HEX: Record<Color, number> = {
  W: 0xffffff,
  Y: 0xffd43b,
  R: 0xe63946,
  O: 0xff8a1f,
  G: 0x22a55b,
  B: 0x1e6fe0,
};
export const COLOR_CSS: Record<Color, string> = { W: '#FFFFFF', Y: '#FFD43B', R: '#E63946', O: '#FF8A1F', G: '#22A55B', B: '#1E6FE0' };

interface Cubie {
  pos: Vec3;
  group: THREE.Group;
  stickers: { facelet: number; mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> }[];
}

function roundedRectShape(w: number, r: number) {
  const s = new THREE.Shape();
  const h = w / 2;
  s.moveTo(-h + r, -h);
  s.lineTo(h - r, -h);
  s.quadraticCurveTo(h, -h, h, -h + r);
  s.lineTo(h, h - r);
  s.quadraticCurveTo(h, h, h - r, h);
  s.lineTo(-h + r, h);
  s.quadraticCurveTo(-h, h, -h, h - r);
  s.lineTo(-h, -h + r);
  s.quadraticCurveTo(-h, -h, -h + r, -h);
  return s;
}

function iconTexture(kind: 'star' | 'home', color = '#FFC21A'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.lineJoin = 'round';
  if (kind === 'star') {
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 48 : 112;
      g.lineTo(128 + r * Math.cos(a), 132 + r * Math.sin(a));
    }
    g.closePath();
    g.fillStyle = color;
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = '#1B1F2A';
    g.stroke();
  } else {
    g.fillStyle = 'rgba(255,255,255,0.92)';
    g.beginPath();
    g.arc(128, 128, 112, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = '#2F6FEB';
    g.stroke();
    g.beginPath();
    g.moveTo(64, 132);
    g.lineTo(128, 70);
    g.lineTo(192, 132);
    g.moveTo(84, 118);
    g.lineTo(84, 190);
    g.lineTo(172, 190);
    g.lineTo(172, 118);
    g.lineWidth = 18;
    g.lineCap = 'round';
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Marks {
  star?: number[]; // ô của viên mục tiêu
  home?: number[]; // ô của nhà
  focus?: number[]; // chỉ các ô này sáng, còn lại làm mờ
  numbers?: { facelet: number; n: number }[];
}

export class CubeView {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private root = new THREE.Group();
  private cubies: Cubie[] = [];
  private stickerByFacelet: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = [];
  private state: CubeState;
  private marks: Marks = {};
  private markGroup = new THREE.Group();
  private arrowGroup = new THREE.Group();
  private layerBox?: THREE.LineSegments;
  private raf = 0;
  private anim?: { move: Move; t0: number; dur: number; pivot: THREE.Group; resolve: () => void; next: CubeState };
  private ro: ResizeObserver;
  private starTex = iconTexture('star');
  private homeTex = iconTexture('home');
  private defaultCam = new THREE.Vector3(4.6, 4.4, 6.6);
  private camTarget?: THREE.Vector3;
  private backTimer = 0;
  /** khoảng cách camera để cả khối và mũi tên nằm gọn trong khung */
  private camDist = 11;
  disposed = false;
  /** true: ô không liên quan tô xám hẳn */
  greyOut = true;
  /** màu xám cho ô không liên quan; bài có viên trắng là chính thì dùng xám đậm hơn để trắng nổi rõ */
  dimHex = 0xc9d0dc;
  /** chạm nhẹ vào một ô dán màu */
  onPick?: (facelet: number) => void;
  setGreyOut(v: boolean) {
    this.greyOut = v;
    this.paint();
  }

  constructor(private host: HTMLElement, state: CubeState) {
    this.state = state;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    host.appendChild(this.renderer.domElement);
    this.renderer.domElement.setAttribute('aria-hidden', 'true');
    this.camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.camera.position.copy(this.defaultCam);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    // Chạm nhẹ (không kéo) vào một ô: báo ô đó (bài tìm bạn đủ màu)
    {
      const el = this.renderer.domElement;
      let down: { x: number; y: number; t: number } | undefined;
      el.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; });
      el.addEventListener('pointerup', (e) => {
        if (!down || !this.onPick) return;
        const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
        if (moved > 10 || Date.now() - down.t > 600) return;
        const r = el.getBoundingClientRect();
        const ndc = new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
        const ray = new THREE.Raycaster();
        ray.setFromCamera(ndc, this.camera);
        const hit = ray.intersectObjects(this.stickerByFacelet, false)[0];
        if (hit) this.onPick(this.stickerByFacelet.indexOf(hit.object as never));
      });
    }
    this.controls.enablePan = false;
    this.controls.enableZoom = false; // bé hay vô tình chụm ngón tay làm khối to quá khung
    this.controls.enableDamping = true;
    this.controls.addEventListener('start', () => {
      this.camTarget = undefined;
      clearTimeout(this.backTimer);
    });
    // bé xoay thử xong thì tự về góc nhìn chuẩn (giống cách cầm), để hình luôn khớp Rubik trên tay
    this.controls.addEventListener('end', () => {
      clearTimeout(this.backTimer);
      this.backTimer = window.setTimeout(() => this.resetView(), 2500);
    });

    this.scene.add(new THREE.AmbientLight(0xffffff, 1.6));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6);
    dl.position.set(3, 6, 5);
    this.scene.add(dl);
    this.scene.add(this.root, this.markGroup, this.arrowGroup);
    this.build();
    this.paint();
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(host);
    this.resize();
    this.loop();
  }

  private build() {
    const body = new THREE.MeshStandardMaterial({ color: 0x1b1f2a, roughness: 0.6 });
    const boxGeo = new THREE.BoxGeometry(0.98, 0.98, 0.98);
    const stickerGeo = new THREE.ShapeGeometry(roundedRectShape(0.84, 0.12));
    for (let x = -1; x <= 1; x++)
      for (let y = -1; y <= 1; y++)
        for (let z = -1; z <= 1; z++) {
          if (!x && !y && !z) continue;
          const group = new THREE.Group();
          group.position.set(x, y, z);
          group.add(new THREE.Mesh(boxGeo, body));
          const c: Cubie = { pos: [x, y, z], group, stickers: [] };
          this.cubies.push(c);
          this.root.add(group);
        }
    for (const f of FACELETS) {
      const cubie = this.cubies.find((c) => c.pos[0] === f.pos[0] && c.pos[1] === f.pos[1] && c.pos[2] === f.pos[2])!;
      const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.45, transparent: true });
      const mesh = new THREE.Mesh(stickerGeo, mat);
      const n = new THREE.Vector3(...f.normal);
      mesh.position.copy(n.clone().multiplyScalar(0.495));
      mesh.lookAt(n.clone().multiplyScalar(2));
      cubie.group.add(mesh);
      cubie.stickers.push({ facelet: f.index, mesh });
      this.stickerByFacelet[f.index] = mesh;
    }
  }

  private paint() {
    const focus = this.marks.focus ? new Set(this.marks.focus) : undefined;
    // Ngôi sao luôn giữ màu thật, kể cả khi các ô khác tô xám
    if (focus) for (const i of this.marks.star ?? []) focus.add(i);
    for (const f of FACELETS) {
      const m = this.stickerByFacelet[f.index].material;
      m.color.setHex(COLOR_HEX[this.state[f.index]]);
      const dim = focus && !focus.has(f.index);
      m.opacity = 1;
      // "Màu cần xem": ô không liên quan tô xám hẳn để bé không bị phân tâm; "Đủ màu": chỉ mờ nhẹ để so với Rubik thật
      if (dim) {
        if (this.greyOut) m.color.setHex(this.dimHex);
        else m.color.lerp(new THREE.Color(0xe9edf4), 0.15);
      }
    }
    this.paintMarks();
  }

  private faceletWorld(i: number, lift = 0.53): { p: THREE.Vector3; n: THREE.Vector3 } {
    const f = FACELETS[i];
    const n = new THREE.Vector3(...f.normal);
    return { p: new THREE.Vector3(...f.pos).add(n.clone().multiplyScalar(lift)), n };
  }

  private markMeshes: THREE.Mesh[] = [];

  private paintMarks() {
    for (const m of this.markMeshes) {
      m.removeFromParent();
      m.geometry.dispose();
      const mat = m.material as THREE.MeshBasicMaterial;
      if (mat.map && mat.map !== this.starTex && mat.map !== this.homeTex) mat.map.dispose();
      mat.dispose();
    }
    this.markMeshes = [];
    // Ngôi sao, ngôi nhà, số gắn VÀO viên nhỏ chứa ô đó, nên xoay cùng viên trong animation.
    const place = (i: number, tex: THREE.Texture, size: number) => {
      const f = FACELETS[i];
      const cubie = this.cubies.find((c) => c.pos[0] === f.pos[0] && c.pos[1] === f.pos[1] && c.pos[2] === f.pos[2])!;
      const n = new THREE.Vector3(...f.normal);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthTest: true }));
      m.position.copy(n.clone().multiplyScalar(0.505));
      m.lookAt(n.clone().multiplyScalar(2)); // trước khi gắn: hướng theo pháp tuyến trong toạ độ viên
      cubie.group.add(m);
      this.markMeshes.push(m);
    };
    for (const i of this.marks.home ?? []) place(i, this.homeTex, 0.5);
    for (const i of this.marks.star ?? []) place(i, this.starTex, 0.5);
    for (const k of this.marks.numbers ?? []) {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      const g = c.getContext('2d')!;
      g.fillStyle = '#1B2559';
      g.beginPath();
      g.arc(64, 64, 56, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#fff';
      g.font = 'bold 76px Nunito, system-ui, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(String(k.n), 64, 68);
      const t = new THREE.CanvasTexture(c);
      place(k.facelet, t, 0.5);
    }
  }

  setState(s: CubeState) {
    this.cancelAnimation();
    this.state = s;
    this.paint();
  }
  getState() {
    return this.state;
  }

  setMarks(m: Marks) {
    this.marks = m;
    this.paint();
  }

  private targetBand?: THREE.Mesh;
  /** Tô xanh nhạt tầng đích (bài tập đưa ngôi sao lên tầng): y = 1 trên, 0 giữa, -1 dưới. */
  setTargetLayer(y?: number) {
    if (this.targetBand) {
      this.scene.remove(this.targetBand);
      this.targetBand.geometry.dispose();
      (this.targetBand.material as THREE.Material).dispose();
      this.targetBand = undefined;
    }
    if (y === undefined) return;
    const m = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.1, 3.35), new THREE.MeshBasicMaterial({ color: 0x2fa34a, transparent: true, opacity: 0.18, depthWrite: false }));
    m.position.set(0, y, 0);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x2fa34a }));
    m.add(edges);
    this.targetBand = m;
    this.scene.add(m);
  }

  /** Hiển thị mũi tên cho phép xoay (không xoay). */
  showArrow(m?: Move) {
    this.arrowGroup.clear();
    if (this.layerBox) {
      this.scene.remove(this.layerBox);
      this.layerBox = undefined;
    }
    // mũi tên lật cả khối (x, z) vòng rộng ra ngoài khối: lùi camera cho thấy cả đầu mũi tên
    const wide = m && (m.base === 'z' || m.base === 'x') ? 3.9 : 0;
    if (wide !== this.arrowFit) {
      this.arrowFit = wide;
      this.resize();
    }
    if (!m) return;
    const g = moveGeometry(m);
    // viền tím quanh tầng sẽ xoay
    if (g.layers.length === 1) {
      const size = [3.12, 3.12, 3.12];
      size[g.axis] = 1.08;
      const box = new THREE.BoxGeometry(size[0], size[1], size[2]);
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(box), new THREE.LineBasicMaterial({ color: 0x6d3fd1, linewidth: 2 }));
      const c = [0, 0, 0];
      c[g.axis] = g.axisVec[g.axis];
      lines.position.set(c[0], c[1], c[2]);
      this.layerBox = lines;
      this.scene.add(lines);
    }
    const whole = g.layers.length !== 1;
    if (whole) {
      // lật/quay CẢ khối: khung tím bao cả khối, mũi tên to hơn
      const lines = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.2, 3.2, 3.2)), new THREE.LineBasicMaterial({ color: 0x6d3fd1 }));
      this.layerBox = lines;
      this.scene.add(lines);
    }
    const a = arrowPath(m, 40);
    const curve = new THREE.CatmullRomCurve3(a.points.map((p) => new THREE.Vector3(...p)));
    const r = whole ? 0.16 : 0.1;
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r, 12, false), new THREE.MeshBasicMaterial({ color: 0xd35400 }));
    const outline = new THREE.Mesh(new THREE.TubeGeometry(curve, 60, r + 0.05, 12, false), new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.BackSide }));
    const head = new THREE.Mesh(new THREE.ConeGeometry(whole ? 0.42 : 0.3, whole ? 0.75 : 0.55, 20), new THREE.MeshBasicMaterial({ color: 0xd35400 }));
    const dir = new THREE.Vector3(...a.tipDir);
    head.position.copy(new THREE.Vector3(...a.tip).add(dir.clone().multiplyScalar(0.18)));
    head.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    this.arrowGroup.add(outline, tube, head);
    this.arrowGroup.visible = true;
    this.autoView(m);
  }

  /** Góc nhìn chuẩn = như bé cầm. Chỉ đổi khi cần thấy: xoay mặt sau, hoặc ngôi sao nằm ở mặt khuất. */
  private homeView = this.defaultCam.clone();
  /** false: không tự quay camera (bài tập có nút xoay gọi theo góc nhìn trước) */
  autoTurn = true;
  private autoView(m?: Move) {
    if (!this.autoTurn) return;
    let v = this.defaultCam.clone();
    const stars = this.marks.star ?? [];
    const visible = stars.some((i) => ['U', 'F', 'R'].includes(FACELETS[i].face));
    if (m?.base === 'B') v = new THREE.Vector3(-4.6, 4.4, -6.6);
    else if (stars.length && !visible) {
      const f = FACELETS[stars[0]].face;
      if (f === 'D') v = new THREE.Vector3(4.6, -4.4, 6.6);
      else if (f === 'L') v = new THREE.Vector3(-4.6, 4.4, 6.6);
      else if (f === 'B') v = new THREE.Vector3(-4.6, 4.4, -6.6);
    }
    this.homeView = v;
    if (this.camera.position.clone().normalize().distanceTo(v.clone().normalize()) > 0.05) this.lookFrom(v);
  }

  lookFrom(v: THREE.Vector3) {
    this.camTarget = v.clone();
  }
  resetView() {
    this.camTarget = this.homeView.clone();
  }

  /** Chạy animation một phép xoay; khi xong, trạng thái logic chuyển sang trạng thái mới. */
  animateMove(m: Move, durationMs: number): Promise<void> {
    this.cancelAnimation();
    const g = moveGeometry(m);
    const pivot = new THREE.Group();
    this.root.add(pivot);
    for (const c of this.cubies) if (inLayer(c.pos, g)) pivot.attach(c.group);
    this.arrowGroup.visible = false; // mũi tên chỉ hiện khi khối đứng yên, không để viên đang xoay đè lên
    const next = applyMove(this.state, m);
    return new Promise((resolve) => {
      this.anim = { move: m, t0: performance.now(), dur: durationMs * (Math.abs(g.quarter) === 2 ? 1.5 : 1), pivot, resolve, next };
    });
  }

  private finishAnim(apply: boolean) {
    const a = this.anim;
    if (!a) return;
    this.anim = undefined;
    a.pivot.quaternion.identity();
    for (const c of [...a.pivot.children]) this.root.attach(c);
    for (const c of this.cubies) {
      c.group.position.set(...c.pos);
      c.group.quaternion.identity();
    }
    this.root.remove(a.pivot);
    if (apply) this.state = a.next;
    this.paint();
    a.resolve();
  }

  cancelAnimation() {
    this.finishAnim(false);
  }

  /** bán kính cần vừa khung (khối + mũi tên). Màn chơi chỉ có mũi tên trên mặt nên dùng nhỏ hơn để khối to hơn. */
  private fit = 3.0;
  private arrowFit = 0;
  setFit(r: number) {
    this.fit = r;
    this.resize();
  }

  private resize() {
    const w = this.host.clientWidth || 1;
    const h = this.host.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.zoom = 1;
    this.camera.updateProjectionMatrix();
    // Khối (bán kính 2.6) cộng mũi tên (tới 2.9) phải vừa cả chiều ngang lẫn chiều dọc.
    const vHalf = THREE.MathUtils.degToRad(this.camera.fov / 2);
    const hHalf = Math.atan(Math.tan(vHalf) * this.camera.aspect);
    this.camDist = Math.max(this.fit, this.arrowFit) / Math.sin(Math.min(vHalf, hHalf));
    this.controls.minDistance = this.controls.maxDistance = this.camDist;
    this.camera.position.setLength(this.camDist);
  }

  private loop = () => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const a = this.anim;
    if (a) {
      const t = Math.min(1, (performance.now() - a.t0) / a.dur);
      a.pivot.quaternion.copy(animationQuaternion(a.move, ease(t)));
      if (t >= 1) this.finishAnim(true);
    }
    if (this.camTarget) {
      const want = this.camTarget.clone().setLength(this.camDist);
      this.camera.position.lerp(want, 0.08);
      if (this.camera.position.distanceTo(want) < 0.02) this.camTarget = undefined;
    }
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    clearTimeout(this.backTimer);
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.controls.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
