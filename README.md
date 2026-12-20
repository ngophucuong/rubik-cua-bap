# Rubik của Bắp

Ứng dụng web (PWA) dạy bé 5 tuổi tự giải Rubik 3×3 bằng hình ảnh, mũi tên, animation và giọng nói tiếng Việt. Ưu tiên iPad, chạy được trên iPad mini và điện thoại, chạy offline sau lần mở đầu.

- Link chạy thật: https://ngophucuong.github.io/rubik-cua-bap/
- Đặc tả: PRD 1.0 (20/12/2026)
- Phiên bản: xem `package.json` và `CHANGELOG.md`; bản đang chạy ghi trong `/version.json` và trong Góc bố mẹ › Cài đặt.

## Cấu trúc

```
src/core/        Lõi Rubik, không phụ thuộc giao diện (không dùng AI)
  cube.ts        Trạng thái 54 ô, phép xoay sinh từ hình học 3D, hướng cầm, viên cạnh/góc
  validate.ts    Kiểm tra hợp lệ (số ô, viên, xoắn góc, lật cạnh, chẵn lẻ)
  solver.ts      Bộ giải LBL 7 chặng + tìm nhiều đường đi cho một viên
  arrow.ts       Mũi tên = quỹ đạo thật của chuyển động quay
  moveText.ts    Lời nói cho từng phép xoay theo hướng cầm
src/three/       Rubik 3D (Three.js) và animation
src/ui/          Các màn hình (không framework)
tests/           Kiểm thử (Vitest)
```

## Chạy, kiểm thử, build

```bash
npm ci
npm test          # kiểm thử lõi, solver, animation/mũi tên
npm run typecheck
npm run dev       # chạy thử ở máy: http://localhost:5173
npm run build     # bản production vào thư mục dist/
```

## Xuất bản

Mỗi lần đẩy lên nhánh `main`, GitHub Actions chạy kiểm thử, build và xuất bản lên GitHub Pages (`.github/workflows/deploy.yml`). Nếu kiểm thử hỏng thì không xuất bản. Xem `docs/DEPLOY.md` để biết cách quay lại bản cũ.

## Bảo mật và dữ liệu

- Mã mở app: chỉ lưu bản băm PBKDF2 trong mã nguồn (`src/ui/gates.ts`), không lưu mã.
- Góc bố mẹ khoá bằng một phép tính.
- Không có máy chủ, không tài khoản, không gửi dữ liệu. Tiến độ và trạng thái Rubik lưu trong trình duyệt của từng máy. Ảnh chụp xử lý ngay trên máy, không lưu.
- Chặn công cụ tìm kiếm (`robots.txt`, thẻ `noindex`).
