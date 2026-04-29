from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from contextlib import asynccontextmanager
import os
from dotenv import load_dotenv

from services.database import Database
from services.gemini_service import gemini_service
from services.whisper_service import whisper_service
from routes.interview import router as interview_router
from routes.speech import router as speech_router
from routes.chat import router as chat_router

load_dotenv()

@asynccontextmanager
async def lifespan(app: FastAPI):
    """Lifecycle events for FastAPI"""
    # Startup
    print("🚀 Starting Interview Platform API...")
    await Database.connect_db()
    print("✅ Database connected")
    print("✅ Gemini service ready")
    print("✅ Whisper service ready")
    
    yield
    
    # Shutdown
    print("🛑 Shutting down...")
    await Database.close_db()
    print("✅ Database connection closed")

app = FastAPI(
    title="AI Interview Platform API",
    description="Backend API for AI-powered interview practice platform",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Store services in app state
app.state.gemini = gemini_service
app.state.whisper = whisper_service

# Include routers
app.include_router(interview_router)
app.include_router(speech_router)
app.include_router(chat_router)

@app.get("/")
async def root():
    return {
        "message": "AI Interview Platform API",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health"
    }

@app.get("/health")
async def health_check():
    try:
        db = Database.get_database()
        await db.command("ping")
        
        return {
            "status": "healthy",
            "database": "connected",
            "gemini": "ready",
            "whisper": "ready",
            "version": "1.0.0"
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "database": "disconnected",
            "error": str(e)
        }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )
