import httpx
from app.core.config import settings


GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models"


async def translate_with_gemini(chinese_text: str, image_data: str = None) -> str:
    """
    Translates text OR performs OCR on image + translation using Gemini.
    """
    if not image_data and (not chinese_text or not chinese_text.strip()):
        return ""

    # Prepare prompt
    if image_data:
        prompt = """
You are a high-speed video OCR translator for Douyin. 
Task: 
1. Look at this video frame and capture the MOST PROMINENT Chinese text (usually lyrics, subtitles, or main titles).
2. Translate it into natural, emotional Vietnamese.
Rules:
- Output ONLY Vietnamese.
- If it's a song, make the translation poetic.
- No explanations or notes.
"""
    else:
        prompt = f"""
You are a real-time subtitle translator.
Task: Chinese → Vietnamese
Rules:
- Output ONLY Vietnamese
- Natural spoken Vietnamese
- Keep names unchanged
- No explanation
Text:
{chinese_text}
"""

    url = f"https://generativelanguage.googleapis.com/v1/models/{settings.GEMINI_MODEL}:generateContent?key={settings.GEMINI_API_KEY}"

    # Prepare parts
    parts = [{"text": prompt}]
    if image_data:
        # image_data is data:image/jpeg;base64,...
        try:
            base64_data = image_data.split(",")[1]
            parts.append({
                "inlineData": {
                    "mimeType": "image/jpeg",
                    "data": base64_data
                }
            })
        except Exception:
            pass

    payload = {
        "contents": [
            {
                "role": "user",
                "parts": parts
            }
        ],
        "generationConfig": {
            "temperature": 0.2,
            "topP": 0.8,
            "maxOutputTokens": 256
        }
    }

    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            response = await client.post(url, json=payload)

            if response.status_code != 200:
                print("Gemini HTTP Error:", response.status_code, response.text)
                return chinese_text if chinese_text else ""

            data = response.json()

            return (
                data.get("candidates", [{}])[0]
                .get("content", {})
                .get("parts", [{}])[0]
                .get("text", chinese_text if chinese_text else "")
                .strip()
            )

    except Exception as e:
        print(f"[Gemini Error]: {e}")
        return chinese_text if chinese_text else ""