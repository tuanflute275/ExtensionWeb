# Trợ lý combo Người Que

Tiện ích Chrome (Manifest V3, TypeScript, React, Vite, Tailwind, Zustand, Zod) giúp **chạy một chuỗi phím (combo) bằng một nút** trên
<https://daichiennguoique.xyz/> (Người Que Đại Chiến).

Đây là công cụ **hỗ trợ thao tác**, không phải bot chơi thay: nó chỉ phát các sự kiện bàn phím trong tab game theo kịch bản bạn tự đặt.

> **Trạng thái kiểm chứng:** logic được kiểm thử tự động (123 test). Việc game **thực sự phản ứng** với phím do extension gửi
> **chưa được kiểm chứng trên game thật** — bạn cần tự thử ở chế độ Luyện tập (xem mục "Kiểm tra tương thích").
> Mọi combo mẫu đều được đánh dấu **"Chưa kiểm chứng"** cho tới khi bạn tự đánh dấu.

## Cài đặt

1. Cài [Node.js](https://nodejs.org/) bản 20 trở lên.
2. Mở terminal trong thư mục dự án.
3. Chạy `npm install`.
4. Chạy `npm run build` (tạo thư mục `dist/`).
5. Mở `chrome://extensions`.
6. Bật **Chế độ dành cho nhà phát triển**.
7. Chọn **Tải tiện ích đã giải nén** và chọn thư mục `dist`.
8. Mở <https://daichiennguoique.xyz/>; bảng điều khiển nổi sẽ hiện ở góc phải. Bấm biểu tượng tiện ích để mở cửa sổ quản lý.
9. Vào **Cài đặt phím** và kiểm tra phím khớp với game (trong game nhấn Enter → Cài đặt → Điều khiển).
10. Vào **Thư viện combo** hoặc **Trình tạo combo** để chọn/tạo combo, rồi bấm **Bắt đầu**.

Sau khi sửa code: `npm run build` rồi bấm **Tải lại** ở trang `chrome://extensions`, sau đó tải lại tab game.

Lệnh hữu ích: `npm run typecheck`, `npm run lint`, `npm test`, `npm run package` (tạo file zip).

## Phím mặc định (đã xác nhận trong game)

| Hành động | Phím chính | Phím phụ của game |
|---|---|---|
| Sang trái / phải | A / D | ← / → |
| Nhảy | W | ↑ |
| Lướt | K | Space, Shift trái, Shift phải |
| Tấn công | J | — |
| Chặn đòn | S | ↓ |
| Kỹ năng 1 / 2 / Tuyệt kỹ | U / I / O | — |
| Gồng / Phá combo | L | — |
| Đổi đồng đội | E | — |
| Đổi 3 thẻ kỹ năng (Lucky) | 7 | — |
| Cài đặt / Tạm dừng / Toàn màn hình / Tắt âm / Hướng dẫn | Enter / P / F / M / H | — |

Extension **chỉ gửi phím chính**; phím phụ được lưu để tham khảo và **không bao giờ gửi cùng lúc**. Mọi phím đều đổi được.

## Cơ chế của game cần biết khi viết combo

(Theo Hướng dẫn trong game và phân tích mã nguồn trang.)

- **Khí:** giữ **L** để gồng, tối đa **3 vạch**. Kỹ năng 1 (U) tốn 1 vạch, kỹ năng 2 (I) tốn 2, tuyệt kỹ (O) tốn 3; phá thủ **S + U** tốn 1 vạch.
  Gồng phải **GIỮ phím** một lúc, nhấn nhanh là không đủ. Thời gian giữ gồng mặc định trong combo mẫu (1200 ms/vạch) chỉ là **giá trị tạm** — hãy chỉnh theo thực tế.
  Extension **không đọc được thanh khí**, nên không tự biết còn đủ khí hay không.
- **Lướt** cần kèm **phím hướng** (K + ←/→/↑/↓): dùng thao tác "Nhấn đồng thời".
- **Chuỗi đòn:** J J J J; → + J đấm lao; ↑ + J hất tung. Combo trên không (Gió, Ánh sáng, Bóng tối): ↑ + J, giữ ↑ bay theo, rồi J J J.
- **Phá thủ:** giữ S → nhấn U khi vẫn giữ S → nhả U → nhả S.
- **Lucky (7):** phải giữ ~3 giây mới đổi được thẻ (giới hạn giữ phím tối đa của extension là 3500 ms).
- **Phá combo:** khi đang bị đánh liên hoàn, **L** thành phá combo (nhấn nhanh, tốn 1 vạch, mỗi combo một lần). Có sẵn combo mẫu "Phá combo rồi đánh trả" (nhấn L rồi đánh luôn). Extension **không biết khi nào bạn bị đánh**, nên bạn tự bấm phím tắt của combo đúng lúc.
- Game đọc `event.code` ở `window`, bỏ qua phím nhắm vào ô nhập liệu, và **tự tạm dừng khi cửa sổ mất focus**.

## Tính năng

- **Tổng quan:** trạng thái kết nối/game/macro, combo đang chạy, thống kê, nhật ký.
- **Thư viện combo:** 8 danh mục, nút Chạy/Sửa/Nhân bản/Xóa, nhập/xuất JSON (kiểm tra bằng Zod, combo nhập vào luôn thành "chưa kiểm chứng").
- **Trình tạo combo:** thêm/xóa/kéo thả thao tác, chỉnh thời gian giữ/chờ, số lần lặp, xem trước bằng câu tiếng Việt, kiểm tra lỗi/cảnh báo ngay khi sửa.
- **Loại thao tác:** Nhấn phím (giữ) · Nhả phím · Nhấn nhanh · Giữ phím · Chờ · Tổ hợp phím (nhấn lần lượt, nhả ngược) · Nhấn đồng thời · **Chạy combo khác**.
- **Combo liên hoàn:** nhóm "Combo liên hoàn" (nút ＋ Combo liên hoàn) nối nhiều combo thành một chuỗi chạy bằng **một nút / một phím tắt**. Chuỗi có thể nối chuỗi (tối đa 4 tầng), chặn nối vòng tròn, giới hạn độ dài; combo con giữ nguyên số lần lặp của nó.
- **Cài đặt phím:** bấm "Ghi nhận phím" rồi nhấn phím; cảnh báo trùng phím; khôi phục mặc định.
- **Chọn nhân vật (Ember Lửa, Sora Nước, Petra Đất, Rowan Mộc, Ferris Kim):** ở tab Tổng quan hoặc ngay trên bảng nổi. **F1** đánh cơ bản (bấm liên tục được: lượt bấm kế tiếp tự xếp hàng), **F2** phá combo rồi đánh trả, **F3** liên hoàn chiêu — ba phím này đổi sang bộ combo của nhân vật vừa chọn (dựng từ chiêu và số vạch khí thật trong game). F4/F6/F7/F8/F10 cho các combo chung; **F9** tạm dừng; **Esc dừng khẩn cấp**. F5/F11/F12 dành cho trình duyệt nên không dùng.
  Chỉ nhận phím bấm thật, không kích hoạt khi đang gõ trong ô nhập liệu, từ chối phím trùng phím game. Esc chỉ bị chặn khi extension đang chạy/đang ghi.
  Thêm phím toàn cục của Chrome: `Alt+Shift+S` dừng khẩn cấp (đổi tại `chrome://extensions/shortcuts`).
- **Bảng điều khiển nổi (Shadow DOM):** kéo thả, thu nhỏ/mở rộng, Bắt đầu/Tạm dừng/Tiếp tục, nút **DỪNG KHẨN CẤP** lớn, tiến trình, thao tác đang làm, thời gian, nút ghi thao tác.
- **Ghi thao tác:** chỉ khi bạn bấm "Ghi thao tác"; ghi keydown/keyup + thời gian, chuyển thành combo để chỉnh sửa. Không ghi phím gõ trong ô nhập liệu; tự dừng sau 60 giây / 400 sự kiện.

## Kiểm tra tương thích input

Phím do JavaScript tạo ra có `isTrusted = false`. Phân tích mã nguồn game cho thấy game **không kiểm tra** `isTrusted`, nhưng đó **chưa phải bằng chứng** nhân vật sẽ hành động. Vì vậy có 3 mức, tách bạch:

1. **Extension gửi được sự kiện** — tự kiểm tra (Cài đặt → "Kiểm tra gửi/nhận sự kiện").
2. **Trang nhận được sự kiện** — tự kiểm tra bằng phím thăm dò không gán (`IntlBackslash`).
3. **Nhân vật thực hiện hành động** — **chỉ bạn xác nhận được**: vào Luyện tập, bấm "Chạy thử nhảy" và chọn "Nhân vật đã nhảy" hoặc "Nhân vật không phản ứng".

### Phương án dự phòng nếu game từ chối phím giả lập

Extension **không** dùng quyền `debugger` hay mẹo nào để vượt cơ chế bảo mật của Chrome. Nếu mức 3 thất bại, hãy dùng phần mềm gửi phím **cấp hệ điều hành** chạy trên máy của bạn
(ví dụ AutoHotkey trên Windows), cấu hình đúng chuỗi phím và thời gian như combo. Dữ liệu combo xuất ra JSON có thể dùng làm kịch bản tham chiếu.

## Kiến trúc

```
src/
  shared/    types · defaults · limits · keys · keyref · i18n (kho bản dịch tập trung) · describe · logger
             schemas (Zod) · ComboValidator (parse/import/export/lint) · ComboManager · KeyMappingManager
             StorageManager (chrome.storage + Zod) · MacroScheduler (lập lịch + giới hạn tốc độ + sleep hủy được)
  content/   GameDetector · InputController (keyDown/keyUp/tapKey/holdKey/pressCombination/pressSimultaneous/
             releaseAll/testInputCompatibility) · SafetyManager · ComboEngine · Recorder · FloatingControl · index
  background/ service worker nhẹ: trạng thái tab game, huy hiệu trên biểu tượng, phím toàn cục, chèn content script
  popup/     React + Zustand: Tổng quan · Thư viện · Trình tạo · Cài đặt phím · Cài đặt · Hướng dẫn
tests/       Vitest (jsdom)
```

- **Service worker không chạy bộ lập lịch** (MV3 có thể tạm dừng nó). Toàn bộ thời gian nhấn/nhả nằm trong content script.
- **ComboEngine:** trạng thái *Sẵn sàng → Đang chạy ⇄ Đang tạm dừng → Đang dừng → Hoàn thành/Lỗi*; Promise + `AbortController`; mọi lối thoát qua `finally` để nhả phím và dọn bộ đếm; không chạy hai combo cùng lúc.
- **Thời gian theo từng thao tác** (không dùng một delay chung); tốc độ/dao động/giới hạn tốc độ áp lên trên.

## An toàn

- Dừng khẩn cấp nhả phím **đồng bộ** trước rồi mới hủy vòng chạy.
- Từ chối chạy khi: sai trang, chưa có màn chơi, game chưa tải xong, tab không focus/bị ẩn, đang focus ô nhập liệu.
- Tự dừng + nhả phím khi mất focus, ẩn tab, game đóng (mất canvas), rời trang.
- Giữ phím tối đa 3500 ms (kể cả phím giữ bằng bước "Nhấn phím" không có bước nhả — tự nhả); phím giữ không kéo sang lượt sau.
- Mỗi lần chạy tối đa 300 giây; **không lặp vô hạn mặc định**; tự lặp (nếu bật) có giới hạn giây; số lần lặp ≤ 99; ≤ 100 thao tác/combo.
- Giới hạn tốc độ: khoảng cách tối thiểu giữa hai lần nhấn (≥ 20 ms).
- Không gửi yêu cầu tới máy chủ game, không đọc/sửa dữ liệu game, không đụng xác thực/anti-cheat.

## Giới hạn kỹ thuật

- Thời gian dựa trên `setTimeout` (sai số vài ms; tab nền bị làm chậm) nên chỉ chạy khi tab đang focus.
- Game đọc phím theo khung hình (~60 fps); giữ dưới ~25 ms có thể bị bỏ sót nên extension chặn ở mức này.
- Extension chỉ biết trang có canvas hiển thị, **không biết** bạn đang ở menu hay đang đánh.
- Combo không tự phản ứng theo tình huống (không tự biết khi nào bị đánh để phá combo hay né đòn) và không đọc được thanh khí/máu; bạn là người bấm phím tắt đúng lúc.
- Dữ liệu lưu từ phiên bản 1 (trước khi nâng cấp) không tương thích và được thay bằng dữ liệu mặc định.
- Nên dùng ở chế độ **Luyện tập**. Dùng macro trong đấu xếp hạng hoặc phòng cược có thể gây bất công cho người chơi khác và có thể vi phạm quy định của game.

## Quy trình kiểm thử thủ công (con rối)

1. Vào **Luyện tập**, bật "Đứng yên" và **"Khí vô hạn"**.
2. Cài đặt → Kiểm tra tương thích → làm đủ 3 mức.
3. Chạy từng combo mẫu từ bảng nổi; chỉnh thời gian ở Trình tạo combo cho tới khi đòn nối khít.
4. Chỉ khi thấy nhân vật làm đúng, mới đánh dấu **"Đã kiểm chứng"**.
5. Thử dừng giữa chừng bằng Esc, đổi tab, bấm ra ngoài cửa sổ: combo phải dừng và không kẹt phím.
