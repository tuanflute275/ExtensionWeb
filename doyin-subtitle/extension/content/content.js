let isRunning = false;
let subtitleObserver = null;
let bgPort = null;
let mockInterval = null;
let mockCount = 1;



const DOUYIN_SUBTITLE_SELECTOR = '.xgplayer-subtitle-wrap, .xg-subtitle-text, .subtitle-text, [class*="subtitle"], .video-subtitle';

// =========================
// OVERLAY SYSTEM
// =========================
function initOverlay() {
    if (document.getElementById('douyin-translator-overlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'douyin-translator-overlay';
    document.body.appendChild(overlay);
}

function updateOverlay(text) {
    const overlay = document.getElementById('douyin-translator-overlay');
    if (!overlay) return;

    const line = document.createElement('div');
    line.className = 'douyin-trans-text';
    line.textContent = text;
    overlay.appendChild(line);

    if (overlay.children.length > 3) {
        overlay.removeChild(overlay.firstChild);
    }
    setTimeout(() => { if (line.parentNode) line.remove(); }, 4000);
}

// =========================
// SCRAPING & BG CONNECTION
// =========================
function connectToBackground(wsUrl, apiKey) {
    if (bgPort) return;
    bgPort = chrome.runtime.connect({ name: 'douyin-translator' });
    
    bgPort.onMessage.addListener((msg) => {
        if (msg.action === 'TRANSLATION' && msg.data?.type === 'translation') {
            updateOverlay(msg.data.text);
        }
    });

    bgPort.postMessage({ action: 'START_WS', wsUrl, apiKey });
}

function startScraping(isMock, wsUrl, apiKey) {
    if (isMock) {
        console.log("[Douyin] MOCK MODE START");
        if (mockInterval) clearInterval(mockInterval);
        mockInterval = setInterval(() => {
            const fakeSentences = [
                "Chào mừng bạn đến với Douyin Translator! 😎",
                "Hệ thống đang chạy ở chế độ giả lập...",
                "Đừng quên bật Backend để dịch thật nhé!",
                "Phụ đề giả lập đang hiển thị realtime...",
                "Hệ thống mượt mà quá phải không?"
            ];
            updateOverlay(fakeSentences[mockCount % fakeSentences.length] + ` (Test ${mockCount})`);
            mockCount++;
        }, 2500);
        return;
    }

    connectToBackground(wsUrl, apiKey);
    
    // Mode 2: DOM Scraping (Active)
    if (subtitleObserver) return;
    let lastSentText = "";
    subtitleObserver = new MutationObserver(() => {
        if (!isRunning) return;
        const nodes = document.querySelectorAll(DOUYIN_SUBTITLE_SELECTOR);
        if (nodes.length > 0) {
            const text = Array.from(nodes).map(n => n.textContent.trim()).join(' ');
            if (text && text !== lastSentText) {
                lastSentText = text;
                if (bgPort) bgPort.postMessage({ action: 'SEND_TEXT', text });
            }
        }
    });
    subtitleObserver.observe(document.body, { childList: true, subtree: true, characterData: true });
}

// =========================
// OCR SYSTEM (Frame Capture)
// =========================
let ocrInterval = null;

function startOCR() {
    if (ocrInterval) return;
    console.log("[Douyin] OCR Mode Started");
    ocrInterval = setInterval(() => {
        if (!isRunning) return;
        const video = document.querySelector('video');
        if (!video || video.paused || video.ended) return;

        try {
            const canvas = document.createElement('canvas');
            canvas.width = video.videoWidth / 2; // Resize to save bandwidth
            canvas.height = video.videoHeight / 2;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
            
            const imageData = canvas.toDataURL('image/jpeg', 0.6);
            if (bgPort) {
                bgPort.postMessage({ action: 'SEND_IMAGE', image: imageData });
            }
        } catch (e) {
            console.error("[Douyin] OCR Capture Error:", e);
        }
    }, 2000); // Tăng tần suất lên 2 giây/lần
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === "PING") {
        sendResponse({ ok: true });
        return true;
    }

    if (msg.action === "START_CONTENT") {
        isRunning = true;
        initOverlay();
        startScraping(msg.isMock, msg.wsUrl, msg.apiKey);
        startOCR(); // Start OCR when starting
        console.log("[Douyin] START", msg.isMock ? "(MOCK)" : "(REAL)");
    }

    if (msg.action === "STOP_CONTENT") {
        isRunning = false;
        if (mockInterval) { clearInterval(mockInterval); mockInterval = null; }
        if (ocrInterval) { clearInterval(ocrInterval); ocrInterval = null; }
        if (subtitleObserver) { subtitleObserver.disconnect(); subtitleObserver = null; }
        if (bgPort) { bgPort.postMessage({ action: 'STOP_WS' }); bgPort.disconnect(); bgPort = null; }
        const overlay = document.getElementById('douyin-translator-overlay');
        if (overlay) overlay.innerHTML = "";
        console.log("[Douyin] STOP");
    }
    sendResponse({ ok: true });
    return true;
});

console.log("[Douyin Translator] content script loaded");