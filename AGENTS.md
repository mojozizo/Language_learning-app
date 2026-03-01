# AGENTS.md

## Project Overview
Language learning app for reading German PDF textbooks with instant word lookups, grammar breakdowns, and vocabulary saving.

## Architecture
```
Browser (PDF.js viewer + tooltip + side panel)
  ├── GET  /api/v1/lookup/{word}    → Wiktionary REST API
  ├── POST /api/v1/grammar          → Groq or Mistral LLM
  ├── POST /api/v1/vocab            → SQLite
  ├── GET  /api/v1/vocab            → SQLite
  └── DELETE /api/v1/vocab/{id}     → SQLite
```

## Directory Structure
```
backend/
  main.py               FastAPI app + all routes
  config.py             Env var loading
  database.py           SQLite schema + connection
  wiktionary_service.py Wiktionary API client
  llm_service.py        LLM integration (Groq/Mistral)
  html_parser.py        HTML→text parser
  requirements.txt
  .env / .env.example
frontend/
  index.html            Complete single-page app
tests/                  Backend pytest tests
e2e/                    Playwright E2E tests
run.sh                  Startup script
ralph.sh                Ralph Wiggum iteration loop
PROMPT.md               Current PRD for Ralph
progress.txt            Ralph progress tracker
```

## Key Files
| File | When to modify |
|------|----------------|
| `backend/main.py` | Adding/changing API endpoints |
| `backend/llm_service.py` | Changing LLM prompt or providers |
| `backend/wiktionary_service.py` | Changing definition format |
| `backend/database.py` | Adding vocabulary fields |
| `frontend/index.html` | Any UI changes |

## Tech Stack
Python 3.10+, FastAPI, uvicorn, SQLite, httpx, PDF.js 3.4.120

## LLM Config
- Groq (default): `llama-3.3-70b-versatile`
- Mistral (fallback): `mistral-large-latest`
Set `LLM_PROVIDER` in `backend/.env`.

## Running
```bash
chmod +x run.sh && ./run.sh   # http://localhost:8000
```

## Testing
```bash
# Backend
source backend/venv/bin/activate && python -m pytest tests/ -q

# E2E
cd e2e && npx playwright test --workers=1
```

## Ralph Wiggum Loop
```bash
chmod +x ralph.sh && ./ralph.sh 10
```
