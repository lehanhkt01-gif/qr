# Hướng dẫn Triển khai VPS Ubuntu & Nginx (`qr.easupso.com`)

## Bước 1: Cấu hình DNS trên Cloudflare
1. Đăng nhập Cloudflare cho tên miền `easupso.com`.
2. Thêm bản ghi **A**:
   - **Name**: `qr`
   - **IPv4 address**: `<IP_VPS_CUA_BAN>`
   - **Proxy status**: Proxied (đám mây cam)
3. Trong mục **SSL/TLS**, chọn chế độ **Full (strict)**.

---

## Bước 2: Chuẩn bị mã nguồn & Biến môi trường trên VPS
```bash
cd /opt/easup-qr-studio
cp .env.example .env
# Sinh AUTH_SECRET ngẫu nhiên 32 bytes:
openssl rand -base64 32
# Chỉnh sửa .env: điền POSTGRES_PASSWORD, AUTH_SECRET, ADMIN_PASSWORD mạnh
nano .env
```

Khởi chạy Docker Compose (chỉ mở cổng nội bộ `127.0.0.1:3013`):
```bash
docker compose up -d --build
docker compose exec web npx prisma db push
docker compose exec web npx prisma db seed
```

---

## Bước 3: Cấu hình Nginx Reverse Proxy
Tạo tệp `/etc/nginx/sites-available/qr.easupso.com`:

```nginx
server {
    listen 80;
    server_name qr.easupso.com;

    client_max_body_size 10M;

    location / {
        proxy_pass http://127.0.0.1:3013;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_cache_bypass $http_upgrade;
    }
}
```

> **Lưu ý**: Tuyệt đối không thêm `default_server` vào cấu hình site này để tránh xung đột với các subdomain khác trên cùng VPS.

Kích hoạt site và cấp chứng chỉ SSL (Certbot / Cloudflare Origin Certificate):
```bash
sudo ln -s /etc/nginx/sites-available/qr.easupso.com /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d qr.easupso.com
```

