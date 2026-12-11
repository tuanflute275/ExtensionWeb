from fastapi import APIRouter, Depends, Header, HTTPException
from pydantic import BaseModel
from app.core.config import settings
from app.core.security import get_api_key
from app.services.cache_service import get_cached_translation, set_cached_translation

router = APIRouter(prefix="/api")

class TranslateRequest(BaseModel):
    text: str

class TranslateResponse(BaseModel):
    original: str
    translated: str
    source: str  # "cache" or "gemini" or "ollama"

@router.post("/translate", response_model=TranslateResponse)
async def translate(req: TranslateRequest, api_key: str = Depends(get_api_key)):
    chinese_text = req.text.strip()
    if not chinese_text:
        raise HTTPException(status_code=400, detail="Text is empty")
    
    # Check cache
    cached = get_cached_translation(chinese_text)
    if cached:
        return TranslateResponse(original=chinese_text, translated=cached, source="cache")
    
    # Translate
    if settings.USE_GEMINI:
        from app.services.gemini_service import translate_with_gemini
        translated = await translate_with_gemini(chinese_text)
        source = "gemini"
    else:
        from app.services.ollama_service import translate_text
        translated = await translate_text(chinese_text)
        source = "ollama"
    
    if translated and translated != chinese_text:
        set_cached_translation(chinese_text, translated)
    
    return TranslateResponse(original=chinese_text, translated=translated, source=source)
