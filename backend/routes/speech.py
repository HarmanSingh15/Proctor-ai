from fastapi import APIRouter, HTTPException
from models import SpeechToTextRequest
from services.whisper_service import whisper_service
from pydantic import BaseModel

router = APIRouter(prefix="/api", tags=["Speech"])

class SpeechToTextResponse(BaseModel):
    transcribed_text: str

@router.post("/speech-to-text", response_model=SpeechToTextResponse)
async def speech_to_text(request: SpeechToTextRequest):
    """Convert speech audio to text using Whisper"""
    try:
        transcribed_text = await whisper_service.transcribe_audio(request.audio_base64)
        
        if not transcribed_text:
            raise HTTPException(status_code=400, detail="Could not transcribe audio")
        
        return SpeechToTextResponse(transcribed_text=transcribed_text)
        
    except HTTPException:
        raise
    except Exception as e:
        print(f"Error in speech-to-text: {e}")
        raise HTTPException(status_code=500, detail=f"Failed to transcribe audio: {str(e)}")