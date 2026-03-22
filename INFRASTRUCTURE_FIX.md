# Fix Cookie Issue - Infrastructure (aaPanel + Cloudflare)

## Vấn đề:
- Backend đã set 2 cookies ✅
- Client chỉ nhận được 1 cookie ❌
- **Vấn đề ở infrastructure layer (aaPanel/Cloudflare)**

---

## BƯỚC 1: Xác định vấn đề ở đâu

### Test 1: Trực tiếp từ backend (bypass tất cả)

```bash
curl -v http://14.225.220.77:8100/api/v1/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  2>&1 | grep -i "set-cookie"
```

**Kết quả mong đợi:** 2 cookies (`access_token` và `refresh_token`)

### Test 2: Qua Nginx (bypass Cloudflare)

```bash
# Nếu có direct IP access
curl -v https://14.225.220.77/api/v1/users/login \
  -H "Content-Type: application/json" \
  -H "Host: adsworld.ai" \
  -d '{"email":"test@example.com","password":"test123"}' \
  -k \
  2>&1 | grep -i "set-cookie"
```

**Kết quả mong đợi:** 2 cookies

### Test 3: Qua Cloudflare (full path)

```bash
curl -v https://adsworld.ai/api/v1/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  2>&1 | grep -i "set-cookie"
```

**So sánh kết quả:**
- Test 1 có 2 cookies, Test 2 có 1 → Vấn đề ở **Nginx/aaPanel**
- Test 2 có 2 cookies, Test 3 có 1 → Vấn đề ở **Cloudflare**
- Test 1 có 2 cookies, Test 3 có 1 → Có thể cả 2

---

## BƯỚC 2: Fix aaPanel/Nginx

### 2.1. Kiểm tra Nginx config

File thường ở: `/www/server/panel/vhost/nginx/adsworld.ai.conf`

**Đảm bảo trong `location /api/` có:**

```nginx
location /api/ {
    # QUAN TRỌNG: Pass Set-Cookie headers
    proxy_pass_header Set-Cookie;
    proxy_pass_header Cookie;
    
    # QUAN TRỌNG: Tăng buffer size
    proxy_buffer_size 32k;
    proxy_buffers 8 64k;
    proxy_busy_buffers_size 128k;
    client_header_buffer_size 32k;
    large_client_header_buffers 8 128k;
    
    # QUAN TRỌNG: Tắt cache
    proxy_cache off;
    proxy_no_cache 1;
    proxy_cache_bypass 1;
    add_header Cache-Control "no-store, no-cache, must-revalidate";
    
    # KHÔNG modify cookie
    # KHÔNG dùng proxy_cookie_path hoặc proxy_cookie_domain
    
    # Backend
    proxy_pass http://127.0.0.1:8100;
    # ... phần còn lại
}
```

### 2.2. Tắt cache trong aaPanel

1. Vào **aaPanel > Website > Settings**
2. Tắt tất cả:
   - Page Cache: **OFF**
   - Proxy Cache: **OFF**
   - Browser Cache: **OFF**

### 2.3. Reload Nginx

```bash
nginx -t && systemctl reload nginx
```

---

## BƯỚC 3: Fix Cloudflare

### 3.1. Kiểm tra xem có dùng Cloudflare

```bash
curl -I https://adsworld.ai 2>&1 | grep -i "cf-\|cloudflare\|server"
```

Nếu thấy `cf-ray`, `cf-cache-status` → **Đang dùng Cloudflare**

### 3.2. Tạo Page Rule cho `/api/*`

1. Vào **Cloudflare Dashboard** → **Rules** → **Page Rules**
2. Tạo rule mới:
   - **URL Pattern:** `*adsworld.ai/api/*`
   - **Settings:**
     - ✅ **Cache Level**: **Bypass** ⚠️ QUAN TRỌNG NHẤT
     - ✅ **Disable Apps**: Off
     - ✅ **Disable Performance**: Off
     - ✅ **Disable Security**: Off

### 3.3. Kiểm tra Transform Rules

1. Vào **Rules** → **Transform Rules** → **Modify Response Header**
2. **Kiểm tra xem có rule nào đang:**
   - Remove `Set-Cookie` headers
   - Modify `Set-Cookie` headers
   - Filter response headers

3. **Nếu có, XÓA hoặc DISABLE rule đó**

### 3.4. Kiểm tra Caching Settings

1. Vào **Caching** → **Configuration**
2. **Settings:**
   - **Caching Level**: **Standard** hoặc **Bypass**
   - **Browser Cache TTL**: **Respect Existing Headers**

### 3.5. Kiểm tra SSL/TLS Mode

1. Vào **SSL/TLS** → **Overview**
2. **Đảm bảo:** **Full** hoặc **Full (strict)**
3. **KHÔNG dùng:** **Flexible** (có thể gây vấn đề với cookies)

---

## BƯỚC 4: Test Dockerfile

### 4.1. Kiểm tra Dockerfile

Dockerfile hiện tại trông ổn, nhưng đảm bảo:

1. **Port exposed:** `EXPOSE 8100` ✅
2. **CMD đúng:** `CMD ["node", "dist/main.js"]` ✅
3. **.env được copy:** `COPY --from=builder /app/.env* ./` ✅

### 4.2. Kiểm tra .env trong container

```bash
# Vào container
docker exec -it <container-name> sh

# Kiểm tra .env
cat .env | grep FRONTEND_URLS

# Đảm bảo có:
# FRONTEND_URLS=https://adsworld.ai
# NODE_ENV=production
```

### 4.3. Rebuild nếu cần

```bash
docker build -t your-image:latest .
docker-compose up -d --force-recreate
```

---

## BƯỚC 5: Debug Script

Tạo file `test-infrastructure.sh`:

```bash
#!/bin/bash

echo "=== Test 1: Direct Backend ==="
curl -v http://14.225.220.77:8100/api/v1/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  2>&1 | grep -i "set-cookie" | wc -l

echo ""
echo "=== Test 2: Through Nginx ==="
curl -v https://adsworld.ai/api/v1/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"test123"}' \
  2>&1 | grep -i "set-cookie" | wc -l

echo ""
echo "=== Test 3: Check Cloudflare ==="
curl -I https://adsworld.ai 2>&1 | grep -i "cf-\|cloudflare"
```

**Kết quả mong đợi:**
- Test 1: `2` cookies
- Test 2: `2` cookies
- Test 3: Có hoặc không có Cloudflare

---

## Checklist:

### aaPanel/Nginx:
- [ ] Nginx config có `proxy_pass_header Set-Cookie;`
- [ ] Buffer size đủ lớn (32k+)
- [ ] `proxy_cache off` trong location `/api/`
- [ ] Không có `proxy_cookie_path` hoặc `proxy_cookie_domain`
- [ ] aaPanel cache đã tắt
- [ ] Nginx đã reload

### Cloudflare:
- [ ] Đã tạo Page Rule bypass cache cho `/api/*`
- [ ] Không có Transform Rules modify Set-Cookie
- [ ] Caching Level: Standard hoặc Bypass
- [ ] SSL/TLS Mode: Full hoặc Full (strict)

### Docker:
- [ ] .env file có `FRONTEND_URLS=https://adsworld.ai`
- [ ] Container đang chạy đúng port (8100)
- [ ] .env được copy vào container

---

## Nếu vẫn không hoạt động:

### Tạm thời tắt Cloudflare Proxy:

1. Vào **DNS** → Tìm record `adsworld.ai`
2. Click icon **cloud (orange)** → Chuyển về **DNS only (gray cloud)**
3. Đợi 1-2 phút
4. Test lại

**Nếu hoạt động khi tắt proxy → Vấn đề chắc chắn ở Cloudflare settings**

---

## Lưu ý:

1. **Cloudflare có thể cache response headers** → Cần bypass cache cho `/api/*`
2. **aaPanel có thể cache response** → Cần tắt cache
3. **Nginx có thể filter headers** → Cần `proxy_pass_header Set-Cookie;`
4. **Cookie domain phải đúng** → Kiểm tra .env file
