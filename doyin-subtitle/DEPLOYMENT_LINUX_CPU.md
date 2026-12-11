# Hướng dẫn Deploy hệ thống trên Linux Server (Không có GPU / CPU-only)

Khi đưa hệ thống này lên môi trường Production (Publish) trên một VPS/Server Linux thông thường (như Ubuntu) không có GPU rời, bạn cần lưu ý đặc biệt về **Performance**. Quá trình xử lý AI (Whisper STT + Ollama LLM) thuần bằng CPU sẽ khá chậm.

Để hệ thống vẫn có thể chạy mượt mà và cho độ trễ (latency) ở mức chấp nhận được, bạn cần tuân thủ các bước tối ưu sau:

## 1. Cài đặt Backend & Whisper (CPU Optimized)

Thư viện `faster-whisper` đã được tối ưu cực tốt cho CPU nhờ sử dụng kiến trúc CTranslate2. 

### Bước 1: Clone code & Setup Python
```bash
sudo apt update && sudo apt install -y python3-pip python3-venv ffmpeg
git clone <your-repo-url> doyin-subtitle
cd doyin-subtitle/backend

python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
```

### Bước 2: Tối ưu biến môi trường (Config)
Mở file `app/core/config.py` (hoặc cấu hình trong file `.env`) đảm bảo cấu hình sau:
```python
WHISPER_MODEL = "tiny" # BẮT BUỘC dùng "tiny" hoặc "base" trên CPU. Không dùng "small" hoặc lớn hơn.
WHISPER_DEVICE = "cpu"
WHISPER_COMPUTE_TYPE = "int8" # Rất quan trọng để giảm RAM và tăng tốc độ xử lý CPU
```
*Lưu ý: Model `tiny` chạy trên CPU rất nhanh (latency < 200ms) nhưng độ chính xác kém hơn một chút. Model `base` chạy mất khoảng 500ms - 1s tuỳ sức mạnh CPU.*

## 2. Cài đặt và Tối ưu Ollama (Trên CPU)

Ollama hoàn toàn chạy được trên CPU, tuy nhiên nếu bạn dùng model lớn như `llama3:8b` (8 tỷ tham số) trên CPU, tốc độ sinh text sẽ là ~1-2 token/s, khiến latency dịch thuật lên tới 5-10 giây -> Không thể realtime.

👉 **Bí quyết:** Phải dùng các model kích thước siêu nhỏ (Micro-models) chuyên biệt.

### Bước 1: Cài đặt Ollama Linux
Chạy lệnh curl chính thức của Ollama:
```bash
curl -fsSL https://ollama.com/install.sh | sh
```
Ollama sẽ tự động được cài đặt và chạy ngầm dưới dạng Systemd service.

### Bước 2: Kéo (Pull) Model Siêu Nhẹ
Thay vì dùng `llama3`, hãy dùng các model có tham số từ 0.5B đến 2B. Khuyến nghị:
```bash
# Lựa chọn 1 (Tốt nhất cho CPU): Qwen 2.5 bản 0.5B hoặc 1.5B 
# (Model của Alibaba, cực kỳ hiểu tiếng Trung và siêu nhẹ)
ollama pull qwen2.5:0.5b

# Lựa chọn 2: Llama 3.2 bản 1B (Nhẹ, nhanh)
ollama pull llama3.2:1b
```

### Bước 3: Cấu hình lại hệ thống sử dụng model mới
Trong file `backend/app/core/config.py` hoặc `.env` (hoặc `docker-compose.yml`), đổi tên model:
```python
OLLAMA_MODEL = "qwen2.5:0.5b" # Hoặc "llama3.2:1b"
```

## 3. Khởi chạy toàn bộ hệ thống bằng Docker (Khuyên dùng)

Cách nhàn nhất để chạy trên VPS Linux là dùng Docker.

```bash
# 1. Đảm bảo docker và docker-compose đã được cài
sudo apt install docker-compose

# 2. Khởi chạy backend (Ollama đã cài trực tiếp trên host ở bước trên)
cd doyin-subtitle
docker-compose up -d --build
```
> **Lưu ý Network**: Cấu hình `docker-compose.yml` của chúng ta đã có cờ `extra_hosts: - "host.docker.internal:host-gateway"`. Điều này cho phép Backend trong Docker có thể kết nối mượt mà tới Ollama chạy trực tiếp trên Server Linux qua địa chỉ `http://host.docker.internal:11434`.

## 4. Tổng kết Architecture cho CPU VPS

- **Video Douyin** -> Gửi 1 đoạn Audio (1.5s) lên VPS.
- **VPS (Backend)** -> Đẩy vào `faster-whisper (tiny/int8)`. Xử lý mất ~0.3 giây.
- **VPS (Backend)** -> Lấy chữ Tiếng Trung đẩy vào `Ollama (qwen2.5:0.5b)`. Tốc độ gen ~20 tokens/s trên CPU, mất ~0.5 giây.
- **Extension** -> Nhận kết quả và hiển thị.
-> **Tổng Latency:** ~1s đến 1.5s. Đạt chuẩn Realtime!
