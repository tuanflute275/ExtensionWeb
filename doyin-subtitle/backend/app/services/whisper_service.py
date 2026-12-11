import io
import numpy as np
from faster_whisper import WhisperModel
from app.core.config import settings

# Initialize Whisper model once
model = WhisperModel(
    settings.WHISPER_MODEL, 
    device=settings.WHISPER_DEVICE, 
    compute_type=settings.WHISPER_COMPUTE_TYPE
)

def transcribe_audio_chunk(audio_bytes: bytes) -> str:
    """
    Transcribe raw PCM audio bytes to text using faster-whisper.
    """
    try:
        # Convert bytes back to numpy array (Int16)
        audio_data = np.frombuffer(audio_bytes, dtype=np.int16).astype(np.float32) / 32768.0
        
        # Transcribe
        segments, info = model.transcribe(audio_data, beam_size=1, language="zh", task="transcribe")
        
        text = "".join([segment.text for segment in segments]).strip()
        if text:
            print(f"[Whisper] Detected: {text}")
        return text
    except Exception as e:
        print(f"[Whisper] Error: {e}")
        return ""
