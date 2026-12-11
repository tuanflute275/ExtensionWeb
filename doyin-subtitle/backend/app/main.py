from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager

from app.core.config import settings
from app.api import websockets
from app.api import routes
from app.utils.queue_manager import start_workers
from app.api.websockets import manager

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: Start background queue workers
    print("Starting background workers...")
    start_workers(manager, app)
    yield
    # Shutdown
    print("Shutting down workers...")
    if hasattr(app.state, "audio_worker_task"):
        app.state.audio_worker_task.cancel()
    if hasattr(app.state, "text_worker_task"):
        app.state.text_worker_task.cancel()

app = FastAPI(title=settings.PROJECT_NAME, lifespan=lifespan)

# Setup CORS to allow Chrome Extension
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # Allow all for local testing
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(websockets.router)
app.include_router(routes.router)

@app.get("/")
def health_check():
    return {"status": "healthy", "service": settings.PROJECT_NAME}
