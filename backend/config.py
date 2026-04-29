from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    # API Configuration
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    DEBUG: bool = True
    
    # Database Configuration
    MONGODB_URL: str
    DATABASE_NAME: str = "interview_platform"
    
    # AI Services
    GEMINI_API_KEY: str
    OPENAI_API_KEY: str
    
    # CORS Settings
    ALLOWED_ORIGINS: str = "http://localhost:5173,http://localhost:3000"
    
    # Session Settings
    SESSION_EXPIRY_HOURS: int = 24
    MAX_QUESTIONS_PER_INTERVIEW: int = 10
    
    # Audio Settings
    MAX_AUDIO_SIZE_MB: int = 25
    ALLOWED_AUDIO_FORMATS: str = "audio/wav,audio/mp3,audio/m4a,audio/webm"
    
    # Interview Profiles
    PROFILES: dict = {
        "data_science": {
            "name": "Data Science",
            "description": "Machine Learning, Statistics, Data Analysis",
            "icon": "📊"
        },
        "genai": {
            "name": "Generative AI",
            "description": "LLMs, RAG, LangChain, Prompt Engineering",
            "icon": "🤖"
        },
        "software_dev": {
            "name": "Software Development",
            "description": "Algorithms, System Design, OOP",
            "icon": "💻"
        },
        "web_dev": {
            "name": "Web Development",
            "description": "Frontend, Backend, APIs, Databases",
            "icon": "🌐"
        },
        "cybersecurity": {
            "name": "Cybersecurity",
            "description": "Network Security, Encryption, Pentesting",
            "icon": "🔒"
        }
    }
    
    class Config:
        env_file = ".env"
        case_sensitive = True


settings = Settings()