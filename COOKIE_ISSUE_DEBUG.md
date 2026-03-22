# Debug: Browser chỉ thấy refresh_token, không thấy access_token

## Vấn đề:
- Backend đã set cả 2 cookies ✅
- Response headers có cả 2 cookies ✅
- Browser chỉ thấy `refresh_token`, không thấy `access_token` ❌

## Nguyên nhân có thể:

### 1. Cookies được combine trong 1 header
Express có thể combine 2 cookies thành 1 Set-Cookie header:
```
Set-Cookie: access_token=...; Domain=.adsworld.ai; ...,refresh_token=...; Domain=.adsworld.ai; ...
```

Browser có thể chỉ parse cookie đầu tiên hoặc có vấn đề với format này.

### 2. Browser reject access_token
Browser có thể reject `access_token` cookie vì:
- Cookie name conflict với cookie cũ
- Cookie size quá lớn (nhưng test cho thấy chỉ 208 bytes - OK)
- Domain mismatch

### 3. Cookie order
Browser có thể chỉ accept cookie cuối cùng nếu có conflict.

## Giải pháp:

### Giải pháp 1: Clear cookies cũ trước khi set mới

Thêm vào `login()` method:

```typescript
// Clear any existing cookies first
res.clearCookie('access_token', { 
  path: '/', 
  domain: '.adsworld.ai',
  httpOnly: true, 
  secure: true, 
  sameSite: 'none' 
});
res.clearCookie('refresh_token', { 
  path: '/', 
  domain: '.adsworld.ai',
  httpOnly: true, 
  secure: true, 
  sameSite: 'none' 
});

// Then set new cookies
res.cookie('access_token', ..., accessTokenOptions);
res.cookie('refresh_token', ..., refreshTokenOptions);
```

### Giải pháp 2: Set cookies riêng biệt bằng setHeader

Thay vì dùng `res.cookie()`, dùng `res.setHeader()` để đảm bảo 2 headers riêng:

```typescript
const cookies: string[] = [];

// Build access_token cookie string
const accessCookie = `access_token=${result.cookieOptions.access_token.value}; Domain=.adsworld.ai; Path=/; Expires=${accessTokenOptions.expires.toUTCString()}; HttpOnly; Secure; SameSite=None`;
cookies.push(accessCookie);

// Build refresh_token cookie string
const refreshCookie = `refresh_token=${result.cookieOptions.refresh_token.value}; Domain=.adsworld.ai; Path=/; Expires=${refreshTokenOptions.expires.toUTCString()}; HttpOnly; Secure; SameSite=None`;
cookies.push(refreshCookie);

// Set as array to ensure separate headers
res.setHeader('Set-Cookie', cookies);
```

### Giải pháp 3: Kiểm tra browser DevTools

1. Mở **DevTools** (F12)
2. Vào tab **Application** (Chrome) hoặc **Storage** (Firefox)
3. Vào **Cookies** → `https://adsworld.ai`
4. Xem có cả 2 cookies không

Nếu chỉ thấy 1 cookie trong DevTools nhưng response headers có 2 → Browser đang reject 1 cookie.

### Giải pháp 4: Test với browser khác

Test với:
- Chrome
- Firefox
- Edge
- Safari

Nếu chỉ 1 browser có vấn đề → Vấn đề ở browser đó.

### Giải pháp 5: Kiểm tra cookie cũ

1. Clear tất cả cookies cho `adsworld.ai`
2. Test lại login
3. Xem có cả 2 cookies không

## Test script:

```powershell
# Test và xem cookies chi tiết
$body = @{email="test1";password="123123"} | ConvertTo-Json
$response = Invoke-WebRequest -Uri "https://adsworld.ai/api/v1/users/login" -Method POST -Body $body -ContentType "application/json" -UseBasicParsing

Write-Host "=== Response Headers ==="
$response.Headers.GetEnumerator() | Where-Object { $_.Key -eq "Set-Cookie" } | ForEach-Object {
    Write-Host "Header: $($_.Key)"
    if ($_.Value -is [array]) {
        Write-Host "  Count: $($_.Value.Count)"
        $_.Value | ForEach-Object { Write-Host "    $_" }
    } else {
        Write-Host "  Value: $($_.Value)"
    }
}

Write-Host "`n=== Parsing Cookies ==="
$cookieHeader = $response.Headers['Set-Cookie']
if ($cookieHeader -match "access_token=([^;]+)") {
    Write-Host "✅ access_token found"
} else {
    Write-Host "❌ access_token NOT found"
}

if ($cookieHeader -match "refresh_token=([^;]+)") {
    Write-Host "✅ refresh_token found"
} else {
    Write-Host "❌ refresh_token NOT found"
}
```
