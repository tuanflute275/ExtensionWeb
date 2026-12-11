# Douyin Realtime Translation System

Hệ thống dịch subtitle Douyin realtime từ Tiếng Trung sang Tiếng Việt sử dụng Chrome Extension, FastAPI, Whisper và Ollama.

## User Review Required

> [!IMPORTANT]
> **Audio Capture trong Chrome Extension**: Chrome extension có thể capture tab audio thông qua `chrome.tabCapture`, tuy nhiên APIs này có một số hạn chế về quyền và yêu cầu user phải tương tác (click icon extension) để bắt đầu capture tab hiện tại. Bạn có đồng ý với flow: User mở video Douyin -> Click extension popup -> Chọn "Bắt đầu dịch" -> Extension capture audio và hiển thị subtitle?
> 
> **Hardware Requirements**: Chạy `faster-whisper` và `Ollama` cùng lúc yêu cầu tài nguyên GPU khá lớn (ít nhất 8GB VRAM cho model whisper-base và llama3-8b/gemma). Nếu chạy trên CPU, latency có thể vượt quá 1.5s. Bạn có GPU trên server Linux không?
>
> **Redis Requirement**: Để tối ưu, tôi sẽ dùng cấu trúc In-memory cache trước (hoặc LRU Cache trong Python) để giảm bớt dependency setup ban đầu, nếu cần scale sẽ thêm Redis. Bạn có bắt buộc dùng Redis cho version đầu tiên này không?

## Open Questions

> [!QUESTION]
> 1. Có cần hỗ trợ dịch text subtitle có sẵn trên video Douyin không (DOM scraping), hay mặc định là trích xuất từ Audio (Speech-to-text)? Trích xuất audio chính xác hơn nhưng tốn resource hơn.
> 2. Backend deployment: Bạn muốn tôi tạo sẵn `Dockerfile` và `docker-compose.yml` bao gồm cả việc tự động pull Ollama model không?

## Proposed Architecture

```mermaid
graph TD
    A[Douyin Video Tab] -->|Audio Stream| B(Chrome Extension - Content Script)
    B -->|Audio Chunks| C{WebSocket Connection}
    C -->|Secure WSS / API Key| D[FastAPI Backend]
    
    D -->|Audio Bytes| E(faster-whisper)
    E -->|Chinese Text| D
    
    D -->|Chinese Text| F(Ollama - llama3/gemma)
    F -->|Vietnamese Text| D
    
    D -->|Vietnamese Subtitle| C
    C -->|Overlay Render| B
```

## Folder Structure

Dự kiến cấu trúc thư mục project:

```text
doyin-subtitle/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI App setup
│   │   ├── api/
│   │   │   ├── dependencies.py     # API Key Auth
│   │   │   ├── websockets.py       # WS endpoint for realtime audio
│   │   │   └── routes.py           # REST endpoints (fallback)
│   │   ├── core/
│   │   │   └── config.py           # Environment variables
│   │   ├── services/
│   │   │   ├── whisper_service.py  # faster-whisper logic
│   │   │   ├── ollama_service.py   # Ollama API client
│   │   │   └── cache_service.py    # Translation caching
│   │   └── utils/
│   │       └── audio_processor.py  # Batching & format conversion
│   ├── requirements.txt
│   └── Dockerfile
├── extension/
│   ├── manifest.json
│   ├── background.js               # WebSocket manager & Tab Capture
│   ├── content/
│   │   ├── content.js              # Inject UI Overlay
│   │   └── style.css               # Subtitle styling
│   ├── popup/
│   │   ├── popup.html
│   │   └── popup.js
│   └── icons/
└── docker-compose.yml              # Deployment stack
```

## Proposed Implementation Details

### 1. Chrome Extension (Frontend)
- **Manifest V3**: Quyền `tabCapture`, `activeTab`, `scripting`, `storage`.
- **Background Script**: 
  - Khởi tạo WebSocket với backend.
  - Nhận audio stream từ `tabCapture`, chia thành các chunk (0.5s - 1s).
  - Gửi audio buffer qua WebSocket.
- **Content Script**:
  - Tạo một thẻ `div` overlay trực tiếp trên video element của Douyin (tìm qua selector video).
  - Update text realtime khi nhận được response từ WebSocket.

### 2. FastAPI Backend
- **Authentication**: Middleware kiểm tra `X-API-Key` header cho REST và query param cho WebSocket.
- **WebSocket Endpoint (`/ws/transcribe`)**:
  - Nhận binary audio chunk.
  - Sử dụng buffer để gộp audio (batching window 1.5s - 2s) nhằm tăng độ chính xác cho Whisper.
- **AI Integration**:
  - **faster-whisper**: Chạy local (model `small` hoặc `base` để đảm bảo latency).
  - **Ollama**: Call HTTP API nội bộ (`http://localhost:11434/api/generate`) với prompt chuyên dụng: *"Translate the following Chinese conversational text to Vietnamese. Output ONLY the translation. Do not translate names literally..."*
- **Caching**: Dùng `functools.lru_cache` hoặc async cache để lưu các cụm từ ngắn đã dịch nhằm giảm tải cho Ollama.

### 3. Security & Performance
- **CORS**: Chỉ allow origin `chrome-extension://*`.
- **Rate Limit**: Có thể implement token bucket (nếu cần).
- **Concurrency**: Chạy Whisper trong ThreadPool (vì là CPU/GPU bound) để không block asyncio event loop của FastAPI.

## Verification Plan

### Manual Verification
1. Load Chrome extension (Unpacked) vào trình duyệt.
2. Khởi động FastAPI server (`uvicorn app.main:app --reload`).
3. Đảm bảo Ollama đang chạy (`ollama run llama3`).
4. Nhập API Key vào Extension Popup.
5. Mở 1 video Douyin, click "Bắt đầu dịch".
6. Quan sát overlay Tiếng Việt hiện lên trên video với latency mục tiêu < 1.5s.





# Douyin Realtime Translation System

Hệ thống dịch subtitle Douyin realtime từ Tiếng Trung sang Tiếng Việt sử dụng Chrome Extension, FastAPI, Whisper và Ollama.

## Proposed Architecture (Final Recommended)

```mermaid
graph TD
    A[Douyin Video Tab] --> B(Chrome Extension - Content Script)
    B -->|Mode 1: Audio Stream| C{Audio/Subtitle Capture Layer}
    B -->|Mode 2: DOM Subtitle| C
    
    C -->|Subtitle/Audio| D[WebSocket Gateway - FastAPI]
    
    D -->|Audio Bytes| E(VAD + Chunk Buffer)
    E -->|Clean Audio| F(Queue / Async Worker Pool)
    F -->|Process| G(faster-whisper)
    G -->|Chinese Text| H[Context Manager]
    
    D -->|DOM Text| H
    
    H -->|Text| I(Cache Layer - LRU/Redis)
    I -->|Miss| J(Ollama - llama3/gemma)
    J -->|Vietnamese Text| I
    
    I -->|Translation| D
    D -->|WS Stream| B
    B -->|Render| K[Overlay UI]
```

## Folder Structure

Dự kiến cấu trúc thư mục project `e:\Sandbox\doyin-subtitle`:

```text
doyin-subtitle/
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI App setup
│   │   ├── api/
│   │   │   ├── dependencies.py     # API Key Auth (REST & WS)
│   │   │   ├── websockets.py       # WS endpoint for realtime audio & text
│   │   │   └── routes.py           # REST endpoints
│   │   ├── core/
│   │   │   ├── config.py           # Environment variables
│   │   │   └── security.py         # Token verification
│   │   ├── services/
│   │   │   ├── whisper_service.py  # faster-whisper logic
│   │   │   ├── ollama_service.py   # Ollama API client (Prompted & Tuned)
│   │   │   └── cache_service.py    # Translation caching
│   │   └── utils/
│   │       ├── audio_processor.py  # VAD (Silero/WebRTC) & Batching
│   │       └── queue_manager.py    # Async worker pool
│   ├── requirements.txt
│   └── Dockerfile
├── extension/
│   ├── manifest.json
│   ├── background.js               # WebSocket manager & Tab Capture
│   ├── content/
│   │   ├── content.js              # Inject UI Overlay & DOM Subtitle Scraper
│   │   └── style.css               # Subtitle styling
│   ├── popup/
│   │   ├── popup.html
│   │   └── popup.js
│   └── icons/
├── docker-compose.yml              # Deployment stack
└── README.md
```

## Key Architectural Enhancements

1. **Fallback Strategy**: Extension hỗ trợ 2 mode: capture Audio và đọc DOM subtitle (nếu video Douyin có bật phụ đề).
2. **VAD (Voice Activity Detection)**: Sử dụng Silero VAD để phân tách câu, tránh cắt cụt chữ khi đẩy vào Whisper.
3. **Queue & Backpressure**: Implement Async Worker queue để nhận audio chunk liên tục từ WebSocket mà không block server.
4. **Ollama Optimization**: Prompt được tune kỹ (`temperature: 0.2`, `top_p: 0.8`) để loại bỏ rườm rà.
5. **WebSocket Security**: Auth qua query param handshake (`ws://...?token=...`).

## Verification Plan

### Manual Verification
1. Load Chrome extension (Unpacked) vào trình duyệt.
2. Khởi động FastAPI server (`uvicorn app.main:app --reload`).
3. Mở 1 video Douyin, test cả hai trường hợp: (A) Video có Subtitle sẵn để kích hoạt DOM scraping, (B) Video không có Subtitle để kích hoạt Audio Capture -> Whisper.
4. Quan sát overlay Tiếng Việt hiện lên trên video với latency mục tiêu < 1.5s (trên GPU).
