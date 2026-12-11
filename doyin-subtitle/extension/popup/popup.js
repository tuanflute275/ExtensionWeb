document.addEventListener('DOMContentLoaded', () => {
    const wsUrlInput = document.getElementById('wsUrl');
    const apiKeyInput = document.getElementById('apiKey');
    const mockModeInput = document.getElementById('mockMode');
    const btnStart = document.getElementById('btnStart');
    const btnStop = document.getElementById('btnStop');
    const statusText = document.getElementById('statusText');

    chrome.storage.local.get(['wsUrl', 'apiKey', 'mockMode', 'isRunning'], (res) => {
        if (res.wsUrl) wsUrlInput.value = res.wsUrl;
        if (res.apiKey) apiKeyInput.value = res.apiKey;
        if (res.mockMode) mockModeInput.checked = res.mockMode;
        updateUI(res.isRunning);
    });

    function updateUI(isRunning, errorMsg = null) {
        if (errorMsg) {
            statusText.textContent = errorMsg;
            statusText.style.color = '#ef4444';
            btnStart.style.display = 'block';
            btnStop.style.display = 'none';
            return;
        }

        if (isRunning) {
            btnStart.style.display = 'none';
            btnStop.style.display = 'block';
            statusText.textContent = mockModeInput.checked ? 'Running (Mock)' : 'Running...';
            statusText.style.color = '#4ade80';
        } else {
            btnStart.style.display = 'block';
            btnStop.style.display = 'none';
            statusText.textContent = 'Idle';
            statusText.style.color = '#aaa';
        }
    }

    // =========================
    // HANDSHAKE SYSTEM
    // =========================
    function waitForContent(tabId, timeout = 6000) {
        return new Promise((resolve, reject) => {
            const start = Date.now();

            const ping = async () => {
                try {
                    await chrome.tabs.sendMessage(tabId, { action: "PING" });
                    resolve(true);
                } catch (e) {
                    if (Date.now() - start > timeout) {
                        reject("CONTENT_NOT_READY");
                    } else {
                        setTimeout(ping, 300);
                    }
                }
            };

            ping();
        });
    }

    async function ensureContent(tabId) {
        try {
            await waitForContent(tabId);
        } catch (e) {
            console.log("[Popup] Injecting content script...");

            await chrome.scripting.executeScript({
                target: { tabId },
                files: ["content/content.js"]
            });

            await chrome.scripting.insertCSS({
                target: { tabId },
                files: ["content/style.css"]
            });

            await waitForContent(tabId);
        }
    }

    async function sendMessage(message) {
        const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
        if (!tab?.id) return;

        if (!tab.url?.includes("douyin.com")) {
            updateUI(false, "Open Douyin first");
            return;
        }

        try {
            await ensureContent(tab.id);
            await chrome.tabs.sendMessage(tab.id, message);
        } catch (err) {
            console.error("[Popup] send error:", err);
            updateUI(false, "Content script error");
        }
    }

    // =========================
    // EVENTS
    // =========================
    btnStart.addEventListener('click', async () => {
        const wsUrl = wsUrlInput.value;
        const apiKey = apiKeyInput.value;
        const isMock = mockModeInput.checked;

        chrome.storage.local.set({
            wsUrl,
            apiKey,
            mockMode: isMock,
            isRunning: true
        });

        await sendMessage({
            action: "START_CONTENT",
            wsUrl,
            apiKey,
            isMock
        });

        updateUI(true);
    });

    btnStop.addEventListener('click', async () => {
        chrome.storage.local.set({ isRunning: false });

        await sendMessage({
            action: "STOP_CONTENT"
        });

        updateUI(false);
    });
});