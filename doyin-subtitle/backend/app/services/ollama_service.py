import httpx
from app.core.config import settings

async def translate_text(chinese_text: str) -> str:
    if not chinese_text or len(chinese_text.strip()) == 0:
        return ""
        
    prompt = f"""You are a real-time subtitle translator.
Task: Translate Chinese to Vietnamese.
Rules:
- Output ONLY Vietnamese text
- No explanation
- No punctuation changes unless necessary
- Keep names, brands unchanged
- Make it natural spoken Vietnamese

Input:
{chinese_text}"""

    payload = {
        "model": settings.OLLAMA_MODEL,
        "prompt": prompt,
        "stream": False,
        "options": {
            "temperature": 0.2,
            "top_p": 0.8
        }
    }
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(settings.OLLAMA_URL, json=payload)
            response.raise_for_status()
            data = response.json()
            return data.get("response", "").strip()
    except Exception as e:
        print(f"Ollama Translation Error: {e}")
        return chinese_text # Fallback to original text if fails
