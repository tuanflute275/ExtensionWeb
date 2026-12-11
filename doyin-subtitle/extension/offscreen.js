// Offscreen document logic to capture tab audio
chrome.runtime.onMessage.addListener(async (message) => {
    if (message.target !== 'offscreen') return;

    if (message.action === 'START_CAPTURE') {
        startCapture(message.streamId);
    } else if (message.action === 'STOP_CAPTURE') {
        stopCapture();
    }
});

let audioContext;
let stream;
let processor;

async function startCapture(streamId) {
    if (audioContext) return;

    try {
        // Get the stream from the streamId
        stream = await navigator.mediaDevices.getUserMedia({
            audio: {
                mandatory: {
                    chromeMediaSource: 'tab',
                    chromeMediaSourceId: streamId
                }
            }
        });

        audioContext = new AudioContext({ sampleRate: 16000 });
        const source = audioContext.createMediaStreamSource(stream);
        
        // Connect to destination so we can still hear the audio
        source.connect(audioContext.destination);

        processor = audioContext.createScriptProcessor(4096, 1, 1);
        source.connect(processor);
        processor.connect(audioContext.destination);

        processor.onaudioprocess = (e) => {
            const inputData = e.inputBuffer.getChannelData(0);
            
            // Convert to Int16 PCM
            const pcmData = new Int16Array(inputData.length);
            for (let i = 0; i < inputData.length; i++) {
                pcmData[i] = Math.max(-1, Math.min(1, inputData[i])) * 0x7FFF;
            }
            
            // Send back to service worker
            chrome.runtime.sendMessage({
                action: 'AUDIO_DATA',
                data: Array.from(pcmData)
            });
        };
        
        console.log('[Offscreen] Audio capture started');
    } catch (err) {
        console.error('[Offscreen] Capture error:', err);
    }
}

function stopCapture() {
    if (processor) {
        processor.disconnect();
        processor = null;
    }
    if (audioContext) {
        audioContext.close();
        audioContext = null;
    }
    if (stream) {
        stream.getTracks().forEach(t => t.stop());
        stream = null;
    }
    console.log('[Offscreen] Audio capture stopped');
    window.close();
}
