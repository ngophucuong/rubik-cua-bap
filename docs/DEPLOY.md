# Xuất bản và quay lại bản cũ

## Xuất bản
1. Đẩy commit lên `main`.
2. Vào tab **Actions** của kho, chờ workflow "Kiểm thử và xuất bản" xanh.
3. Mở https://ngophucuong.github.io/rubik-cua-bap/version.json để xác nhận đúng phiên bản và thời gian build.

Mỗi phiên bản được gắn tag `vX.Y.Z` để có bản sao lưu.

## Quay lại bản cũ (rollback)
Cách nhanh nhất, không cần máy tính:
1. Vào **Actions** › "Kiểm thử và xuất bản".
2. Mở lần chạy của phiên bản ổn định trước đó, bấm **Re-run all jobs**. Trang sẽ quay về đúng bản đó.

Cách bằng git (để `main` khớp với bản đang chạy):
```bash
git revert <commit-lỗi>     # hoặc: git checkout vX.Y.Z -- . && git commit -m "Quay lại vX.Y.Z"
git push origin main
```

## Đổi mã mở app
Chạy lệnh sau, thay `123456` bằng mã mới, rồi chép `salt` và `hash` vào `APP_CODE` trong `src/ui/gates.ts`:
```bash
node -e 'const c=require("crypto");const s=c.randomBytes(16).toString("hex");console.log({salt:s,hash:c.pbkdf2Sync("123456",s,150000,32,"sha256").toString("hex")})'
```
Máy đã mở bằng mã cũ sẽ phải nhập lại mã mới.

## Bản HTML độc lập
`npm run build` tạo thư mục `dist/` chạy được trên bất kỳ máy chủ tĩnh nào. Tải bản build của một lần chạy trong Actions (artifact `github-pages`).
