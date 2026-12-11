import json
from fastapi import APIRouter, WebSocket, WebSocketDisconnect, Depends
from typing import Dict
from app.core.security import verify_ws_token
from app.utils.queue_manager import audio_queue, text_queue, image_queue
from app.utils.audio_processor import has_voice

router = APIRouter()

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[WebSocket, str] = {}

    async def connect(self, websocket: WebSocket, token: str):
        await websocket.accept()
        self.active_connections[websocket] = token

    def disconnect(self, websocket: WebSocket):
        if websocket in self.active_connections:
            del self.active_connections[websocket]

    async def send_translation(self, websocket: WebSocket, text: str):
        try:
            await websocket.send_json({"type": "translation", "text": text})
        except RuntimeError:
            # Socket already closed
            pass

manager = ConnectionManager()

@router.websocket("/ws/realtime")
async def websocket_endpoint(websocket: WebSocket, token: str = Depends(verify_ws_token)):
    await manager.connect(websocket, token)
    
    try:
        while True:
            # Receive data from client (either text JSON or binary audio)
            try:
                message = await websocket.receive()
            except RuntimeError:
                break
            
            if "bytes" in message:
                # Mode 1: Audio buffer
                audio_bytes = message["bytes"]
                
                # Check VAD
                if has_voice(audio_bytes):
                    await audio_queue.put((websocket, audio_bytes))
                    
            elif "text" in message:
                # Mode 2: DOM scraping fallback JSON text
                try:
                    data = json.loads(message["text"])
                    if data.get("type") == "text":
                        chinese_text = data.get("content")
                        if chinese_text:
                            await text_queue.put((websocket, chinese_text))
                    elif data.get("type") == "image":
                        image_data = data.get("content")
                        if image_data:
                            await image_queue.put((websocket, image_data))
                except json.JSONDecodeError:
                    pass
                    
    except WebSocketDisconnect:
        manager.disconnect(websocket)
    except Exception as e:
        print(f"WebSocket Error: {e}")
        manager.disconnect(websocket)
