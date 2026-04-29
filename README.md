# AI Interview Platform Frontend

React + TypeScript + Vite frontend for interview practice, answer submission, results display, voice input, and AI chat.

## Tech Stack

- React 18
- TypeScript
- Vite
- Tailwind CSS
- Axios
- React Router

## Project Structure

```text
frontend/
  src/
    pages/
      LandingPage.tsx
      InterviewPage.tsx
      ResultsPage.tsx
    lib/
      api.ts
      constants.ts
    hooks/
      useAudioRecorder.ts
```

## Prerequisites

- Node.js 18+ (recommended)
- npm
- Backend running on `http://localhost:8000`

## Environment Variables

Create `frontend/.env`:

```env
VITE_API_BASE_URL=http://localhost:8000/api
```

If not set, frontend falls back to `/api`.

## Install

```bash
cd frontend
npm install
```

## Run (Development)

```bash
cd frontend
npm run dev
```

Default local URL: `http://localhost:5173`

## Build

```bash
npm run build
```

## Preview Production Build

```bash
npm run preview
```

## Quality Checks

```bash
npm run lint
npm run typecheck
```

## Backend Integration

- Frontend uses `API_BASE_URL` from `src/lib/constants.ts`
- API calls are implemented in `src/lib/api.ts`
- Expected backend base: `http://localhost:8000/api`
