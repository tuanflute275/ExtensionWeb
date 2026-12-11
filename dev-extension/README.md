# DevLens — Developer Swiss Army Knife

Extension Chrome (Manifest V3) tập hợp các công cụ hằng ngày cho developer, QA, DevOps và Security: giải mã JWT, format JSON/SQL, sinh selector cho test automation, bắt request API, và nhiều hơn nữa — ngay trên trang đang xem.

> Mọi xử lý đều chạy **cục bộ trong trình duyệt**. DevLens không gửi dữ liệu của bạn tới bất kỳ máy chủ nào.

## Tính năng

| Công cụ | Mô tả |
| --- | --- |
| **JSON / XML / YAML** | Phát hiện, validate, beautify, minify, xem dạng cây, xuất file |
| **JWT Decoder** | Giải mã header/payload, hiển thị `exp`/`iat`/`nbf` và trạng thái hết hạn (không verify chữ ký) |
| **Selector Generator** | Chọn phần tử → CSS/XPath xếp hạng theo độ ổn định (0–100) + snippet cho Playwright, Cypress, Puppeteer, Selenium (Java/C#), Robot Framework |
| **API Inspector** | Bắt `fetch`/XHR của trang; xem header/body, Replay, copy cURL / fetch / axios, xuất HAR |
| **Base64** | Encode/decode, xem trước ảnh nhúng |
| **UUID / NanoID** | Sinh UUID v4, UUID v7, NanoID; nhận diện UUID/GUID/MongoDB ObjectId |
| **Timestamp** | Unix seconds/ms ⇄ ISO, nhiều múi giờ |
| **Color** | HEX/RGB/HSL, tìm màu Tailwind gần nhất |
| **Hash** | MD5, SHA-1, SHA-256 |
| **Regex Tester** | Thử regex với highlight match |
| **SQL Formatter** | Beautify, minify, viết hoa keyword |
| **Cron** | Giải thích cron expression bằng ngôn ngữ tự nhiên + lần chạy kế tiếp |
| **HTTP Status** | Tra cứu mã trạng thái HTTP |
| **QR Code** | Tạo QR cho trang hiện tại, đoạn văn bản chọn hoặc nội dung tuỳ ý |
| **Lorem Ipsum** | Sinh văn bản mẫu |
| **Clipboard History** | Lịch sử mọi thứ DevLens đã copy |

Ngoài ra:

- **Smart Detector** — rê chuột lên đoạn văn bản (JWT, UUID, màu, timestamp, SQL…) trên trang để mở nhanh công cụ tương ứng.
- **Command Palette** — tìm và chạy mọi lệnh bằng fuzzy search.
- **Floating Toolbar** — thanh công cụ kéo thả được, có thể tự ẩn vào cạnh màn hình.
- **Giao diện sáng/tối/theo hệ thống**; UI được cô lập bằng Shadow DOM nên không ảnh hưởng CSS của trang.

## Phím tắt

| Thao tác | Windows / Linux | macOS |
| --- | --- | --- |
| Mở Command Palette | `Ctrl+Shift+P` | `Cmd+Shift+P` |
| Ẩn/hiện Toolbar | `Ctrl+Shift+L` | `Cmd+Shift+L` |
| Sinh selector cho phần tử | `Alt` + chuột phải vào phần tử | tương tự |

Đổi phím tắt tại `chrome://extensions/shortcuts`. Menu chuột phải cũng có mục **DevLens**.

## Cài đặt (chế độ developer)

Yêu cầu: **Node.js 18+**, **Chrome 111+** (cần cho content script `world: MAIN` của API Inspector).

```bash
npm install
npm run build
```

Sau đó mở `chrome://extensions` → bật **Developer mode** → **Load unpacked** → chọn thư mục `dist/`.

> Sau khi cài hoặc cập nhật extension, hãy **reload các tab đang mở** để content script được nạp (đặc biệt với API Inspector).

## Phát triển

```bash
npm run dev          # Vite dev server + HMR (nạp dist/ vào Chrome như trên)
npm run build        # typecheck + build production vào dist/
npm run typecheck    # tsc --noEmit
npm run lint         # ESLint (không cho phép warning)
npm run format       # Prettier
npm test             # Vitest (jsdom)
npm run zip          # đóng gói dist/ → dist-zip/devlens-v<version>.zip để đưa lên Chrome Web Store
node scripts/make-icons.mjs   # sinh lại icon PNG trong public/icons/
```

### Cấu trúc thư mục

```
manifest.config.ts       Nguồn duy nhất của manifest (qua @crxjs/vite-plugin)
src/
  background/            Service worker: context menu, phím tắt, mở trang options
  content/               Content script (Shadow DOM): toolbar, palette, detector, popup host
    injected/apiHook.ts  Chạy trong MAIN world, patch fetch/XHR cho API Inspector
  popup/                 Popup của extension (launcher các công cụ)
  options/               Trang cài đặt
  core/                  PluginManager, DetectorEngine, CommandRegistry, Storage, EventBus, types
  components/ hooks/     UI dùng chung (Button, Tabs, Toast, Tree…) và React hooks
  plugins/               Mỗi công cụ là một plugin độc lập
  utils/ styles/
scripts/                 zip.mjs, make-icons.mjs
tests/                   Vitest
```

### Thêm một plugin mới

Kiến trúc đi một chiều: `plugins → core`, `core` không bao giờ import plugin cụ thể.

1. Tạo `src/plugins/<ten>/` với `index.ts` export một `DevLensPlugin` (xem `src/core/types.ts`):
   - `metadata` — `id` (kebab-case, không đổi sau khi phát hành), `name`, `description`, `category`, `icon`, `keywords`.
   - `detector` *(tuỳ chọn)* — `quickCheck` + `detect` để Smart Detector nhận diện dữ liệu trên trang.
   - `commands` — các lệnh hiện trong Command Palette.
   - `PopupComponent` — giao diện React của công cụ.
2. Thêm icon mới (nếu cần) vào `src/components/icons/PluginIcon.tsx`.
3. Thêm đúng một dòng vào `ALL_PLUGINS` trong `src/plugins/index.ts`.

## Quyền (permissions)

| Quyền | Lý do |
| --- | --- |
| `storage` | Lưu cài đặt, lịch sử clipboard, request đã bắt |
| `clipboardWrite` | Nút Copy |
| `contextMenus` | Menu chuột phải DevLens |
| `activeTab`, `scripting` | Gửi lệnh tới tab hiện tại từ popup/phím tắt |
| `host_permissions` (`http(s)://*/*`) | Chèn content script để nhận diện dữ liệu và bắt API |
| `tabs` *(tuỳ chọn)* | Chỉ xin khi cần |

## Quyền riêng tư & giới hạn

- Không có telemetry, không gọi mạng ngoài (trừ chức năng **Replay** của API Inspector, gửi lại đúng request bạn chọn).
- API Inspector lưu header/body request vào `chrome.storage` cục bộ — có thể chứa token hoặc dữ liệu nhạy cảm. Tắt hoặc **Clear** trong trang Settings khi cần.
- JWT chỉ được **giải mã**, không verify chữ ký.
- API Inspector chỉ bắt `fetch`/XHR phát sinh **sau** khi script được nạp (`document_start`); cần reload tab sau khi cài.
- Trang `chrome://`, Chrome Web Store và một số trang đặc biệt không cho phép content script.
- Cần bật *Allow access to file URLs* nếu muốn dùng trên `file://`.

## Công nghệ

React 18 · TypeScript (strict) · Vite 5 + `@crxjs/vite-plugin` · Tailwind CSS 3 · Vitest · ESLint + Prettier.

## Giấy phép

Dự án nội bộ (`private: true`). Bổ sung giấy phép trước khi phát hành công khai.
