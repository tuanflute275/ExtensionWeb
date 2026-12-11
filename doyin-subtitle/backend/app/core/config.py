from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "Douyin Realtime Translator"
    API_KEY: str = "your-secret-api-key"
    
    # Ollama Settings
    OLLAMA_URL: str = "http://localhost:11434/api/generate"
    OLLAMA_MODEL: str = "qwen2.5:0.5b"
    
    # Gemini Settings (Cloud Alternative to Ollama)
    USE_GEMINI: bool = True # Đổi thành True để dùng Gemini
    GEMINI_API_KEY: str = "AIzaSyCEDBPlzGZcPgudj1ssa6saCKsysDcSlyo"
    GEMINI_MODEL: str = "gemini-2.5-flash"
    
    # Whisper Settings
    WHISPER_MODEL: str = "tiny"
    WHISPER_DEVICE: str = "cpu" # Set to 'cuda' if GPU available
    WHISPER_COMPUTE_TYPE: str = "int8" # 'float16' for GPU
    
    class Config:
        env_file = ".env"

settings = Settings()
