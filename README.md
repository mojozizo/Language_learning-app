# German PDF Reader — Language Learning App

Read German PDF textbooks in-browser. Select any word or phrase to get instant definitions, grammar breakdowns, and example sentences.

## Quick Start

```bash
cp backend/.env.example backend/.env
# Edit backend/.env with your Groq and/or Mistral API keys
chmod +x run.sh && ./run.sh
```

Open [http://localhost:8000](http://localhost:8000) and upload a German PDF.

## Architecture

```
Browser (PDF.js viewer + tooltip + side panel)
    ↕
FastAPI Backend
    ├── Wiktionary API  (quick definitions)
    ├── Groq / Mistral  (grammar + examples via LLM)
    └── SQLite           (vocabulary storage)
```

## Project Structure

```
backend/          FastAPI server + all services
frontend/         Single-page HTML/JS app
tests/            Backend pytest tests
e2e/              Playwright E2E tests
run.sh            Startup script
ralph.sh          Ralph Wiggum AI iteration loop
PROMPT.md         Current task list for Ralph
progress.txt      Progress tracker
```

## Configuration

Edit `backend/.env`:

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_PROVIDER` | `groq` | Primary LLM: `groq` or `mistral` |
| `GROQ_API_KEY` | — | Your Groq API key |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model |
| `MISTRAL_API_KEY` | — | Your Mistral API key |
| `MISTRAL_MODEL` | `mistral-large-latest` | Mistral model |
| `PORT` | `8000` | Server port |

## Requirements

- Python 3.10+
- Groq and/or Mistral API key
- A German PDF to read
