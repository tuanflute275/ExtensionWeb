import asyncio
from app.core.config import settings
from app.services.whisper_service import transcribe_audio_chunk
from app.services.ollama_service import translate_text as translate_with_ollama
from app.services.gemini_service import translate_with_gemini
from app.services.cache_service import get_cached_translation, set_cached_translation

# In-memory queues
audio_queue = asyncio.Queue()
text_queue = asyncio.Queue()
image_queue = asyncio.Queue()

async def image_worker(ws_manager):
    """
    Worker to process video frames for OCR via Gemini.
    """
    while True:
        try:
            ws, image_b64 = await image_queue.get()
            
            # OCR + Translation via Gemini
            if settings.USE_GEMINI:
                vietnamese_text = await translate_with_gemini(chinese_text=None, image_data=image_b64)
                if vietnamese_text:
                    await ws_manager.send_translation(ws, "[OCR] " + vietnamese_text)
            
            image_queue.task_done()
        except Exception as e:
            print(f"Image Worker Error: {e}")

async def audio_worker(ws_manager):
    """
    Worker to process audio chunks from the queue.
    """
    while True:
        try:
            ws, audio_bytes = await audio_queue.get()
            
            # Run Whisper STT in a threadpool to not block asyncio
            chinese_text = await asyncio.to_thread(transcribe_audio_chunk, audio_bytes)
            
            if chinese_text:
                await text_queue.put((ws, chinese_text))
                
            audio_queue.task_done()
        except Exception as e:
            print(f"Audio Worker Error: {e}")

async def text_worker(ws_manager):
    """
    Worker to process Chinese text (from Whisper or DOM fallback),
    translate it via Ollama, and send back to WS.
    """
    while True:
        try:
            ws, chinese_text = await text_queue.get()
            
            # Check Cache
            cached = get_cached_translation(chinese_text)
            if cached:
                vietnamese_text = cached
            else:
                # Call Gemini or Ollama based on config
                if settings.USE_GEMINI:
                    vietnamese_text = await translate_with_gemini(chinese_text)
                else:
                    vietnamese_text = await translate_with_ollama(chinese_text)
                    
                if vietnamese_text:
                    set_cached_translation(chinese_text, vietnamese_text)
            
            if vietnamese_text:
                await ws_manager.send_translation(ws, vietnamese_text)
                
            text_queue.task_done()
        except Exception as e:
            print(f"Text Worker Error: {e}")

def start_workers(ws_manager, app):
    """
    Start background workers.
    """
    app.state.audio_worker_task = asyncio.create_task(audio_worker(ws_manager))
    app.state.text_worker_task = asyncio.create_task(text_worker(ws_manager))
    app.state.image_worker_task = asyncio.create_task(image_worker(ws_manager))
