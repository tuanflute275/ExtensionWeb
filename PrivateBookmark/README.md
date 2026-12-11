# Private Bookmark Manager

Chrome Extension (Manifest V3) lưu URL riêng tư, mã hóa bằng Master Password, có Domain Manager để đổi domain hàng loạt.
React 19 · TypeScript (strict) · Vite · Tailwind CSS 4 · Web Crypto · IndexedDB.

## Cài đặt & chạy

```bash
npm install
npm run build        # typecheck + build vào dist/
npm test             # unit + integration tests
```

Chrome → `chrome://extensions` → bật Developer mode → **Load unpacked** → chọn thư mục `dist/`.
Lần cài đầu tiên extension tự mở dashboard để tạo Master Password và Recovery Key.

## Kiến trúc bảo mật

| Thành phần | Thiết kế |
|---|---|
| Khóa dữ liệu (DEK) | 256-bit ngẫu nhiên, AES-256-GCM. Chỉ tồn tại trong RAM dưới dạng `CryptoKey` non-extractable. |
| Master Password | PBKDF2-HMAC-SHA256, 600.000 vòng, salt 16 byte ngẫu nhiên → KEK bọc DEK. Mật khẩu không bao giờ được lưu; sai mật khẩu = GCM tag không khớp. |
| Recovery Key | 160-bit ngẫu nhiên (base32, `XXXX-…`), HKDF → KEK thứ hai bọc DEK. Hiển thị một lần, bắt buộc xác nhận đã lưu. |
| Bản ghi | Mỗi bookmark/folder/rule/history là một blob riêng `{v, iv, ct}`, IV ngẫu nhiên, AAD = `store:id` (chống hoán đổi bản ghi). |
| Đổi mật khẩu | Giải mã toàn bộ bằng khóa cũ → tạo DEK mới → mã hóa lại → ghi header + dữ liệu trong **một** transaction IndexedDB (lỗi giữa chừng không làm hỏng dữ liệu). Recovery Key cũ bị vô hiệu, cấp key mới. |
| Khóa phiên | Khóa chỉ nằm trong bộ nhớ trang: đóng popup/tab = khóa. Tự khóa sau N phút không hoạt động (mặc định 5), nút Lock Now khóa mọi popup/tab đang mở (BroadcastChannel). |
| Brute-force | Sau 5 lần sai, khóa tăng dần (tối đa 15 phút). |
| Backup | Header + bản ghi đã mã hóa. Restore yêu cầu mật khẩu của backup và test-decrypt toàn bộ trước khi thay thế dữ liệu hiện tại. |
| Plaintext export | Chỉ sau khi nhập lại mật khẩu và gõ `EXPORT`. |

Quyền Chrome: chỉ `storage`, `activeTab`; `bookmarks` là *optional*, chỉ xin khi import và trả lại ngay sau khi đọc.
CSP: `script-src 'self'`, không remote code, không analytics, không backend. `connect-src https: http:` chỉ phục vụ nút **Check link** (người dùng bấm).

## Domain Manager

- Dùng URL API, so khớp **chính xác hostname** (`web.vn` không khớp `myweb.vn`, `sub.web.vn`, `web.vn.evil.com`).
- Giữ nguyên path, query, hash, port (trừ khi domain đích chỉ định), credentials.
- Chỉ http/https; `javascript:`, `data:`, `file:`… bị từ chối ở mọi điểm nhập.
- Rule bật → mở link sẽ tự chuyển domain (không chain rule). Có thể "bake" vào URL đã lưu (preview từng dòng, bỏ chọn được) và **roll back** từ lịch sử; bookmark đã sửa tay sau đó được giữ nguyên.
- Check link dùng `fetch` `no-cors`: không đọc được HTTP status, và lỗi fetch **không** được kết luận là site chết.

## Cấu trúc

```
src/
  background/   service worker (tối thiểu, không chạm dữ liệu/khóa)
  popup/        popup gọn: lưu trang hiện tại, tìm kiếm, mở dashboard
  app/          dashboard đầy đủ (app.html)
  pages/        Login, Dashboard, Bookmarks, Collections, DomainManager, Settings
  components/   Sidebar, Header/SearchBar, BookmarkCard, BookmarkList, Dialog, ui…
  services/     auth, encryption, session, vault.repository, bookmark, domain, import-export, link-check, chrome, storage
  database/     indexed-db.ts, schemas.ts
  hooks/        useVault (state + persistence), useSettings, useBookmarkActions
  utils/        url (parse/validate/rule), encoding, validation, misc
tests/          url, vault (crypto/auth/backup), services (bookmark/domain/import)
```

## Lưu ý

- Quên Master Password **và** mất Recovery Key = không thể khôi phục dữ liệu.
- Metadata `needsCheck` là trường bổ sung ngoài schema gốc, dùng cho mục "Bookmark cần kiểm tra".
- Thư mục lồng nhau khi import được giữ dưới dạng một folder phẳng tên `A / B`.
