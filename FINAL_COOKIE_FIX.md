# Giải pháp cuối cùng cho Cookie Issue

## Vấn đề hiện tại:
- Backend set 2 cookies ✅
- Response có cả 2 cookies (nhưng combine trong 1 header) ⚠️
- Browser chỉ thấy `refresh_token`, không thấy `access_token` ❌
- Localhost hoạt động, domain chính không hoạt động

## Nguyên nhân:
**Nginx đang combine 2 Set-Cookie headers thành 1**, và browser chỉ parse cookie đầu tiên.

---

## GIẢI PHÁP 1: Fix Nginx để split cookies (KHUYẾN NGHỊ)

### Bước 1: Thêm vào Nginx config

File: `/www/server/panel/vhost/nginx/adsworld.ai.conf`

Thêm vào **http block** (trước các server blocks):

```nginx
http {
    # ... existing config ...
    
    # Map để extract cookies từ combined header
    map $upstream_http_set_cookie $cookie_access_token {
        ~*access_token=([^;]+);.*Domain=([^;]+);.*Path=([^;]+);.*Expires=([^;]+);.*HttpOnly;.*Secure;.*SameSite=([^,\s]+) 
        "access_token=$1; Domain=$2; Path=$3; Expires=$4; HttpOnly; Secure; SameSite=$5";
        default "";
    }
    
    map $upstream_http_set_cookie $cookie_refresh_token {
        ~*refresh_token=([^;]+);.*Domain=([^;]+);.*Path=([^;]+);.*Expires=([^;]+);.*HttpOnly;.*Secure;.*SameSite=([^,\s]+)
        "refresh_token=$1; Domain=$2; Path=$3; Expires=$4; HttpOnly; Secure; SameSite=$5";
        default "";
    }
    
    # ... phần còn lại
}
```

### Bước 2: Thêm vào `location /api/`:

```nginx
location /api/ {
    # ... existing config ...
    
    # Hide original combined Set-Cookie header
    proxy_hide_header Set-Cookie;
    
    # Add separate Set-Cookie headers
    if ($cookie_access_token) {
        add_header Set-Cookie $cookie_access_token always;
    }
    if ($cookie_refresh_token) {
        add_header Set-Cookie $cookie_refresh_token always;
    }
    
    # ... phần còn lại
}
```

**Lưu ý:** Cách này phức tạp và có thể gây vấn đề với regex matching.

---

## GIẢI PHÁP 2: Dùng Nginx Lua (nếu có module)

Nếu Nginx có Lua module, có thể dùng để split cookies:

```nginx
location /api/ {
    # ... existing config ...
    
    header_filter_by_lua_block {
        local cookies = ngx.header["Set-Cookie"]
        if cookies then
            ngx.header["Set-Cookie"] = nil
            if type(cookies) == "table" then
                for _, cookie in ipairs(cookies) do
                    ngx.header["Set-Cookie"] = cookie
                end
            elseif type(cookies) == "string" then
                -- Split combined cookies
                for cookie in cookies:gmatch("([^,]+)") do
                    ngx.header["Set-Cookie"] = cookie:match("^%s*(.-)%s*$")
                end
            end
        end
    }
}
```

---

## GIẢI PHÁP 3: Test trực tiếp từ backend (bypass Nginx)

Để xác nhận backend có gửi 2 headers riêng:

```bash
# Trên VPS, test trực tiếp:
curl -v http://127.0.0.1:8100/api/v1/users/login \
  -H "Content-Type: application/json" \
  -d '{"email":"test1","password":"123123"}' \
  2>&1 | grep -i "set-cookie"
```

**Nếu có 2 dòng `Set-Cookie:` riêng biệt** → Backend OK, vấn đề ở Nginx
**Nếu chỉ có 1 dòng** → Backend vẫn combine, cần fix code

---

## GIẢI PHÁP 4: Kiểm tra browser có reject cookie không

1. Mở **DevTools** (F12)
2. Vào tab **Console**
3. Gọi API login
4. Tìm warnings như:
   - "Cookie was rejected because..."
   - "Cookie access_token was blocked"
   - "SameSite cookie warning"

Nếu có warning → Browser đang reject cookie vì một lý do nào đó.

---

## GIẢI PHÁP 5: Thử đổi tên cookie tạm thời

Để test xem có phải do cookie name conflict không:

```typescript
// Tạm thời đổi tên
res.appendHeader('Set-Cookie', `access_token_v2=${accessToken.value}; ...`);
res.appendHeader('Set-Cookie', `refresh_token_v2=${refreshToken.value}; ...`);
```

Nếu `access_token_v2` hoạt động → Vấn đề do cookie name conflict.

---

## GIẢI PHÁP 6: Kiểm tra Nginx error log

```bash
tail -f /var/log/nginx/error.log
```

Tìm lỗi về:
- `upstream sent too big header`
- `header too long`
- `client request body is too large`

---

## Checklist Debug:

- [ ] Đã test trực tiếp từ backend (có 2 headers riêng không?)
- [ ] Đã kiểm tra Nginx error log
- [ ] Đã kiểm tra browser Console (có warning không?)
- [ ] Đã thử đổi tên cookie (có hoạt động không?)
- [ ] Đã kiểm tra Nginx config (có combine headers không?)
- [ ] Đã tắt cache trong aaPanel
- [ ] Đã purge Cloudflare cache

---

## Nếu tất cả đều không hoạt động:

Có thể cần **tạm thời tắt Cloudflare Proxy** để test:

1. Vào Cloudflare Dashboard → DNS
2. Tìm record `adsworld.ai`
3. Click icon cloud (orange) → Chuyển về DNS only (gray cloud)
4. Đợi 1-2 phút
5. Test lại

**Nếu hoạt động khi tắt Cloudflare** → Vấn đề chắc chắn ở Cloudflare settings
**Nếu vẫn không hoạt động** → Vấn đề ở Nginx hoặc browser
