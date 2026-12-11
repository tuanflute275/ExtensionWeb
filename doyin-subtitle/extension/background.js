// Background script handles WebSocket connection via long-lived port connection with content script.
// This avoids CSP restrictions on the Douyin page blocking ws:// connections from content scripts.

let ws = null;
let contentPort = null;
let isRunning = false;
let reconnectTimer = null;
let wsUrl = '';
let apiKey = '';

function connectWebSocket() {
    if (ws && ws.readyState === WebSocket.OPEN) return;
    
    const fullUrl = `${wsUrl}?token=${apiKey}`;
    ws = new WebSocket(fullUrl);
    
    ws.onopen = () => {
        console.log('[BG] WebSocket Connected ✅');
        if (contentPort) {
            contentPort.postMessage({ action: 'WS_STATUS', connected: true });
        }
    };
    
    ws.onmessage = (event) => {
        // Forward translation results to content script
        if (contentPort) {
            try {
                const data = JSON.parse(event.data);
                contentPort.postMessage({ action: 'TRANSLATION', data: data });
            } catch (e) {
                console.error('[BG] Parse error', e);
            }
        }
    };
    
    ws.onclose = () => {
        console.log('[BG] WebSocket Disconnected');
        ws = null;
        if (isRunning) {
            reconnectTimer = setTimeout(() => connectWebSocket(), 3000);
        }
    };
    
    ws.onerror = (err) => {
        console.error('[BG] WebSocket Error:', err);
    };
}

function disconnectWebSocket() {
    isRunning = false;
    if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
    }
    if (ws) {
        ws.close();
        ws = null;
    }
}

// Keep service worker alive while WebSocket is active
function keepAlive() {
    if (isRunning) {
        setTimeout(keepAlive, 20000);
    }
}

// Listen for long-lived port connections from content script
chrome.runtime.onConnect.addListener((port) => {
    if (port.name === 'douyin-translator') {
        contentPort = port;
        console.log('[BG] Content script connected via port');
        
        port.onMessage.addListener((msg) => {
            if (msg.action === 'START_WS') {
                wsUrl = msg.wsUrl;
                apiKey = msg.apiKey;
                isRunning = true;
                connectWebSocket();
                keepAlive();
                setupOffscreen();
            } else if (msg.action === 'STOP_WS') {
                disconnectWebSocket();
                closeOffscreen();
            } else if (msg.action === 'SEND_TEXT') {
                if (ws && ws.readyState === WebSocket.OPEN) {
                    console.log('[BG] Sending text to backend:', msg.text);
                    ws.send(JSON.stringify({ type: 'text', content: msg.text }));
                }
            } else if (msg.action === 'SEND_IMAGE') {
                if (ws && ws.readyState === WebSocket.OPEN) {
                    console.log('[BG] Sending image to backend for OCR');
                    ws.send(JSON.stringify({ type: 'image', content: msg.image }));
                }
            }
        });

        port.onDisconnect.addListener(() => {
            console.log('[BG] Content script disconnected');
            contentPort = null;
            disconnectWebSocket();
            closeOffscreen();
        });
    }
});

// Forward audio data from offscreen to WebSocket
chrome.runtime.onMessage.addListener((msg) => {
    if (msg.action === 'AUDIO_DATA') {
        if (ws && ws.readyState === WebSocket.OPEN) {
            const pcmData = new Int16Array(msg.data);
            ws.send(pcmData.buffer);
        }
    }
});

async function setupOffscreen() {
    if (await chrome.offscreen.hasDocument()) return;
    
    await chrome.offscreen.createDocument({
        url: 'offscreen.html',
        reasons: ['USER_MEDIA'],
        justification: 'Capture tab audio for translation'
    });

    // Get streamId for the current tab
    // Note: In MV3, we need to find the active tab in the current window
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
        const streamId = await chrome.tabCapture.getMediaStreamId({ targetTabId: tab.id });
        chrome.runtime.sendMessage({
            target: 'offscreen',
            action: 'START_CAPTURE',
            streamId: streamId
        });
    }
}

async function closeOffscreen() {
    if (await chrome.offscreen.hasDocument()) {
        chrome.runtime.sendMessage({ target: 'offscreen', action: 'STOP_CAPTURE' });
    }
}
