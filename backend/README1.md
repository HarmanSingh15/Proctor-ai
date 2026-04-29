# AI Interview Platform Backend

FastAPI backend for interview session generation, answer evaluation, speech-to-text, and persistent chat.

## Tech Stack

- FastAPI
- MongoDB (via Motor)
- Gemini API (question generation, evaluation, chat)
- Whisper API (speech-to-text)

## Project Structure

```text
backend/
  main.py
  config.py
  models.py
  routes/
    interview.py
    speech.py
    chat.py
  services/
    database.py
    gemini_service.py
    whisper_service.py
```

## Prerequisites

- Python 3.11+
- MongoDB running locally or remotely
- Valid API keys for Gemini and OpenAI/Whisper

## Environment Variables

Create/update `.env` (project root) with:

```env
MONGODB_URL=mongodb://localhost:27017
DATABASE_NAME=interview_platform
GEMINI_API_KEY=your_gemini_key
OPENAI_API_KEY=your_openai_key
HOST=0.0.0.0
PORT=8000
DEBUG=true
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

## Install

```bash
cd backend
pip install -r requirements.txt
```

## Run

```bash
cd backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

## API Base

- Base URL: `http://localhost:8000`
- Main API prefix: `/api`
- Swagger docs: `http://localhost:8000/docs`
- Health check: `http://localhost:8000/health`

## Key Endpoints

### Interview

- `GET /api/interview/profiles`
- `POST /api/interview/start`
- `GET /api/interview/{session_id}`
- `POST /api/interview/submit`
- `GET /api/interview/evaluation/{session_id}`

### Speech

- `POST /api/speech-to-text`

### Chat

- `POST /api/chat/sessions`
- `GET /api/chat/sessions`
- `GET /api/chat/sessions/{session_id}`
- `POST /api/chat/sessions/{session_id}/ask`
- `POST /api/chat/sessions/{session_id}/ask-stream`

## Notes

- CORS currently allows `http://localhost:5173` and `http://localhost:3000`.
- On startup, the app connects to MongoDB and initializes Gemini/Whisper services.
