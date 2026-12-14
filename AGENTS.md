# AGENTS.md — Ea Súp QR Studio (`qr.easupso.com`)

## 1. Kiến trúc tổng thể
- **Ứng dụng**: Ea Súp QR Studio — Hệ sinh thái chuyển đổi số Ea Súp Số.
- **Stack**: Next.js 15 (App Router, TypeScript, `output: "standalone"`), Tailwind CSS v4, Prisma ORM, PostgreSQL 16, Docker Compose.
- **Cổng cố định (Port Lock)**:
  - Host bind: `127.0.0.1:3013:3000` (tuyệt đối không mở `0.0.0.0:3000` hoặc `5432` ra ngoài).
  - Nginx reverse proxy trỏ vào `http://127.0.0.1:3013`.
- **Các tuyến chính**:
  - `/`: Studio công khai (QR Tĩnh 6 mẫu, QR Động cho cán bộ, Tạo Hàng Loạt ZIP/PDF A4, Quét kiểm tra Camera).
  - `/r/[slug]`: Route chuyển hướng siêu tốc (HTTP 302 + giao dịch nguyên tử tăng `scanCount` & ghi `QrScanLog`, hỗ trợ PIN Gate `/r-pin/[slug]` và trang trạng thái `/r-status`).
  - `/login`: Đăng nhập cán bộ/admin (hỗ trợ Bitwarden `autocomplete="username"` & `current-password"`).
  - `/dashboard`: Quản lý QR Động, Thư mục, Biểu đồ thống kê 7/30 ngày, Thư viện Logo, Bảo trì dọn log > 180 ngày, Quản lý Cán bộ (Admin).

## 2. Quy ước bảo mật
- **Xác thực**: HTTP-only Signed Cookie (`easup_qr_session`) ký JWT HS256 bằng `AUTH_SECRET` từ `.env`, đối chiếu trạng thái `isActive` trong DB mỗi lần kiểm tra phiên.
- **Chống IDOR**: Chỉ `ADMIN` hoặc chính chủ `createdById` mới được đọc/sửa/xóa `QrCode`, `QrFolder`, `SystemLogo`.
- **Chống Open Redirect & XSS**: Validate `targetUrl` qua `new URL()`, chỉ chấp nhận `http:` hoặc `https:`, chặn `javascript:`, `data:`, `vbscript:`.
- **Upload Logo**: Giới hạn `<= 500KB`, kiểm tra magic bytes PNG hoặc lọc thẻ `<script>`, `on*=`, `javascript:` trong SVG.

## 3. Bảng trạng thái Task
- [x] Khởi tạo Next.js 15 + Tailwind CSS + TypeScript + `output: "standalone"`
- [x] Prisma Schema (PostgreSQL 16) + Seed Admin (`prisma/seed.ts`)
- [x] Hệ thống Auth JWT HTTP-only Cookie + Quản lý Cán bộ (Admin)
- [x] API CRUD QR Động, Folder, Logo, Cleanup Logs (> 180 ngày)
- [x] Route chuyển hướng `/r/[slug]` + PIN Gate `/r-pin/[slug]` + `/r-status`
- [x] Giao diện Split Studio chuẩn Hallmark (Accent `#0F766E`, không gradient tím, không italic)
- [x] QR Tĩnh 6 mẫu + `qr-code-styling` tự khóa Error Correction `H` khi bật Logo + Frame CTA
- [x] Tạo hàng loạt (CSV/Text -> `.zip` PNG/SVG & PDF khổ A4 xếp lưới)
- [x] Quét kiểm tra QR (`html5-qrcode`) bằng Camera & tải ảnh
- [x] Đóng gói `Dockerfile` + `docker-compose.yml` (cổng `127.0.0.1:3013:3000`) + `DEPLOY.md`

## 4. Lưu ý kỹ thuật (Gotchas)
- **Logo khi xuất PNG 2048px**: Các logo mặc định nằm ở `public/logos/*.svg` và logo tải lên nằm ở `public/uploads/logos/*` (same-origin) để tránh lỗi CORS khi vẽ lên `<canvas>`.
- **Volume Docker**: Volume `qr_logos` được mount vào `/app/public/uploads/logos` để bảo toàn logo tải lên khi rebuild container.
- **Thư mục mã nguồn trên VPS**: `/var/www/qr` (cổng Docker `127.0.0.1:3013:3000`).
- **Database Migration**: Khi triển khai mới hoặc cập nhật trên VPS tại `/var/www/qr`, chạy `docker compose exec web npx prisma db push` (và `docker compose exec web npx prisma db seed` nếu cài mới) sau khi container `db` healthy.
- **Kiểm tra trên Windows (tránh treo phiên)**:
  - Chỉ quét thư mục `src/` (`Get-ChildItem -Path src -Recurse`), không quét toàn bộ thư mục gốc vì dính `node_modules/` và `.next/`.
  - Không chạy `npm run lint` (`next lint` ở Next 15.5 mở prompt tương tác gây treo stdin).
  - Dùng `npx tsc --noEmit` để kiểm tra lỗi TypeScript nhanh; `output: "standalone"` tối ưu cho Docker Linux và có thể treo ở bước copy `.next/standalone` trên Windows NTFS.

