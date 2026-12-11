# ExtensionWeb

Tập hợp các Chrome Extension và công cụ web được phát triển để hỗ trợ công việc hằng ngày.

---

## Danh sách dự án

### 🎮 NguoiQueMarco
Tiện ích Chrome giúp **chạy chuỗi combo phím tự động** cho game [Người Que Đại Chiến](https://daichiennguoique.xyz/).

- Tạo/quản lý combo phím (thư viện 8 danh mục, trình tạo kéo thả)
- Bảng điều khiển nổi (Shadow DOM), phím tắt toàn cục
- Ghi lại thao tác bàn phím thành combo
- 123 unit test (Vitest)
- **Stack:** TypeScript · React · Vite · Tailwind · Zustand · Zod · Manifest V3

---

### 🔐 PrivateBookmark
Chrome Extension **lưu bookmark riêng tư**, mã hóa đầu cuối bằng Master Password.

- AES-256-GCM + PBKDF2 (600.000 vòng) — dữ liệu không bao giờ ra ngoài trình duyệt
- Domain Manager: đổi domain hàng loạt, roll back từ lịch sử
- Tự khóa sau thời gian không hoạt động, chống brute-force
- **Stack:** TypeScript · React 19 · Vite · Tailwind CSS 4 · Web Crypto API · IndexedDB · Manifest V3

---

### 🛠️ dev-extension (DevLens)
**Swiss Army Knife cho developer** — 16+ công cụ tích hợp ngay trên trang đang xem.

| Công cụ | Mô tả |
|---|---|
| JWT Decoder | Giải mã header/payload, kiểm tra hết hạn |
| JSON / SQL Formatter | Beautify, minify, xem cây |
| Selector Generator | CSS/XPath + snippet Playwright, Cypress, Selenium |
| API Inspector | Bắt fetch/XHR, Replay, copy cURL/axios, xuất HAR |
| Base64 / UUID / Hash | Encode-decode, sinh UUID v4/v7, MD5/SHA |
| Timestamp / Color / Cron | Chuyển đổi đa năng |
| QR Code / Lorem Ipsum | Tạo nhanh |

Thêm: Smart Detector (rê chuột tự nhận loại dữ liệu), Command Palette, Floating Toolbar.  
Mọi xử lý chạy **cục bộ trong trình duyệt** — không gửi dữ liệu ra ngoài.

- **Stack:** TypeScript · React 18 · Vite · @crxjs/vite-plugin · Tailwind CSS 3 · Manifest V3

---

### 🎬 doyin-subtitle
Hệ thống **dịch subtitle Douyin realtime** Trung → Việt.

- Chrome Extension bắt audio stream hoặc đọc subtitle từ DOM
- Backend FastAPI + WebSocket, VAD (Silero), Whisper STT, Ollama translation
- In-memory cache, WebSocket auth bằng API Key
- Deploy bằng Docker Compose
- **Stack:** Python · FastAPI · faster-whisper · Ollama · Chrome Extension · Docker

---

## Cài đặt chung (các project Node.js)

```bash
cd <tên-project>
npm install
npm run build
```

Sau đó mở `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn thư mục `dist/`.
