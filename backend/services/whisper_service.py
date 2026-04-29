import whisper
import base64
import tempfile
import os
from pathlib import Path

class WhisperService:
    def __init__(self):
        """Initialize Whisper model (base model for balance of speed and accuracy)"""
        print("Loading Whisper model... This may take a moment on first run.")
        self.model = whisper.load_model("base")
        print("Whisper model loaded successfully!")
    
    async def transcribe_audio(self, audio_base64: str) -> str:
        """
        Transcribe audio from base64 encoded string
        
        Args:
            audio_base64: Base64 encoded audio file (supports mp3, wav, m4a, etc.)
            
        Returns:
            Transcribed text
        """
        try:
            # Decode base64 audio
            audio_data = base64.b64decode(audio_base64)
            
            # Create temporary file
            with tempfile.NamedTemporaryFile(delete=False, suffix='.wav') as temp_audio:
                temp_audio.write(audio_data)
                temp_audio_path = temp_audio.name
            
            try:
                # Transcribe using Whisper
                result = self.model.transcribe(temp_audio_path)
                transcribed_text = result["text"].strip()
                
                return transcribed_text
                
            finally:
                # Clean up temporary file
                if os.path.exists(temp_audio_path):
                    os.unlink(temp_audio_path)
                    
        except Exception as e:
            print(f"Error transcribing audio: {e}")
            raise Exception(f"Failed to transcribe audio: {str(e)}")

# Global instance
whisper_service = WhisperService()