# Douyin Realtime Translator

Hệ thống dịch subtitle video Douyin realtime từ Tiếng Trung sang Tiếng Việt.

## Features

- **Chrome Extension (Manifest V3)**: Bắt âm thanh (audio stream) hoặc đọc subtitle trực tiếp từ DOM của Douyin.
- **FastAPI Backend**: Nhận data qua WebSocket, xử lý bất đồng bộ.
- **VAD (Voice Activity Detection)**: Sử dụng Silero-VAD để phân tách câu nói chính xác, chống ồn.
- **Whisper STT**: Dùng `faster-whisper` chạy local để chuyển đổi speech to text (Chinese).
- **Ollama Translation**: Dùng `llama3` (hoặc model tùy chọn) để dịch Chinese sang Vietnamese với prompt tối ưu cho ngữ cảnh hội thoại.
- **Caching Layer**: In-memory cache các câu dịch để tăng tốc và giảm tải cho Ollama.
- **WebSocket Auth**: Bảo mật bằng API Key token handshake.

## Architecture

1. **Mode 1 (Audio)**: Extension -> WS -> VAD -> Async Queue -> Whisper -> Cache -> Ollama -> WS -> UI Overlay
2. **Mode 2 (DOM Scraping)**: Extension -> WS -> Async Queue -> Cache -> Ollama -> WS -> UI Overlay

## Folder Structure

- `extension/`: Chrome Extension source code. Load dưới dạng "Unpacked Extension".
- `backend/`: FastAPI Python server.
- `docker-compose.yml`: Script deploy server.

## Installation & Deployment

### 1. Backend

Khởi động backend thông qua Docker Compose (Yêu cầu đã cài đặt Docker):

```bash
docker-compose up -d --build
```

**Lưu ý:** Bạn cần có **Ollama** đang chạy trên server host với model `llama3` (hoặc model bạn cấu hình trong `.env`/`docker-compose.yml`).
```bash
ollama run llama3
```

Chạy dev local không dùng docker:
```bash
cd backend
pip install -r requirements.txt
uvicorn app.main:app --reload
```

### 2. Chrome Extension

1. Mở Chrome, vào `chrome://extensions/`.
2. Bật **Developer mode** ở góc phải trên.
3. Nhấp vào **Load unpacked** và chọn thư mục `extension` trong project này.
4. Pin icon extension lên thanh công cụ.

## Usage

1. Click vào icon Douyin Translator trên Chrome.
2. Nhập URL backend (Mặc định `ws://127.0.0.1:8000/ws/realtime`).
3. Nhập `API Key` (Mặc định là `your-secret-api-key`).
4. Bấm **Start Translation**.
5. Mở 1 video Douyin và xem phụ đề hiển thị realtime trên màn hình.
