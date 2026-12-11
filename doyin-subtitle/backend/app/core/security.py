from fastapi import Header, HTTPException, Security, Query, status
from app.core.config import settings

def get_api_key(x_api_key: str = Header(None)):
    if x_api_key != settings.API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid API Key"
        )
    return x_api_key

def verify_ws_token(token: str = Query(...)):
    if token != settings.API_KEY:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Could not validate WebSocket credentials"
        )
    return token
