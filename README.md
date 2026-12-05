# German PDF Reader

An interactive web application for reading German PDF textbooks and literature in the browser with instant dictionary lookups, contextual AI grammar breakdowns, local vocabulary decks, and active-recall flashcards.

## Key Features

- **Continuous Multi-Page PDF Reader**: Drag-and-drop or upload any German PDF with lazy-rendered pages (`IntersectionObserver`), zoom presets (`75%`–`200%`), direct page-jump input, and automatic reading progress resumption.
- **German Umlaut & Phrase Selection**: Reconstructs split combining diaereses (`ä`, `ö`, `ü`) across PDF.js text-layer spans on single-word clicks and extracts surrounding context sentences automatically.
- **Instant Wiktionary & AI Tutoring**:
  - **Single words**: Fast Wiktionary REST API lookup with German-first entry sorting and server-side LRU caching.
  - **Phrases & sentences**: Contextual English translation, key vocabulary, and grammar notes.
  - **Grammar & Examples**: Deep breakdown (gender `der/die/das`, part of speech, declension/conjugation notes, and example sentences) powered by Gemini (`gemini-4-hydrogen`) with automatic Groq and Mistral fallback.
- **Local Vocabulary Deck & JSON Export**: Saved words, context sentences, page numbers, and mastery counts persist in browser **IndexedDB** (with `localStorage` fallback), complete with live search, per-book filtering, and JSON export/import.
- **Interactive Flashcard Quiz**: Practice decks with 3D card flips, keyboard shortcuts (`Space` to flip, `1`/`2`/`3` to rate `Again`/`Good`/`Easy`), and mastery tracking.
- **Light & Dark Reader Themes**: Toggleable high-contrast Light and Dark modes persisted locally.

## Architecture

- **Frontend (`src/`)**: React 19, TypeScript, Vite, Tailwind CSS v4, `pdfjs-dist`, `lucide-react`.
- **Backend (`server.ts`, `src/server/`)**: Express + TypeScript serving Vite in development (or built `dist/` assets in production) and REST endpoints under `/api/v1/*`.
- **Tests (`tests/`, `e2e/`)**: Vitest + Supertest + jsdom for unit/API integration tests, and Playwright for end-to-end browser tests.

## Quick Start

```bash
cp .env.example .env
# Add at least one AI key (GEMINI_API_KEY, GROQ_API_KEY, or MISTRAL_API_KEY)
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and upload a German PDF.

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start Express + Vite dev server on port `3000` |
| `npm run build` | Build production frontend bundle into `dist/` |
| `npm start` | Run production Express server on port `3000` |
| `npm run lint` | Run TypeScript type checking (`tsc --noEmit`) |
| `npm test` | Run Vitest unit & API integration tests |
| `npm run test:e2e` | Run Playwright E2E tests against port `3000` |

## Environment Variables

| Variable | Default | Description |
|----------|---------|-------------|
| `LLM_PROVIDER` | `gemini` | Primary AI provider (`gemini`, `groq`, or `mistral`) |
| `GEMINI_API_KEY` | — | Gemini API key (server-side only) |
| `GEMINI_MODEL` | `gemini-4-hydrogen` | Gemini model ID |
| `GROQ_API_KEY` | — | Groq API key (optional fallback/primary) |
| `GROQ_MODEL` | `llama-3.3-70b-versatile` | Groq model ID |
| `MISTRAL_API_KEY` | — | Mistral API key (optional fallback/primary) |
| `MISTRAL_MODEL` | `mistral-large-latest` | Mistral model ID |
| `HOST` | `0.0.0.0` | Server bind address |
| `PORT` | `3000` | Server port |

## API Endpoints

- `GET /api/v1/health` — Reports server status and configured AI provider availability (no secret values exposed).
- `GET /api/v1/lookup/:word` — Looks up a word on Wiktionary, prioritizing German entries and caching hits in memory.
- `POST /api/v1/grammar` — Accepts `{ text, context_sentence?, language? }` and returns structured grammar & example sentences.
- `POST /api/v1/translate` — Accepts `{ text, language? }` and returns sentence translation, key vocabulary, and grammar notes.

## CI & Branch Protection

Every push or pull request targeting `main` runs `.github/workflows/ci.yml`:
1. **Quality & Build Gate**: `npm run lint`, `npm test`, and `npm run build` on Node.js 22.
2. **End-to-End Verification**: Installs Chromium and runs `npm run test:e2e` against the production server (`NODE_ENV=production node server.ts` on port `3000`).

To enforce this gate on GitHub (`Settings → Branches → Branch protection rules` for `main`):
- Enable **Require a pull request before merging**
- Enable **Require status checks to pass before merging** and select **Quality & Build Gate** and **End-to-End Verification**
- Enable **Require branches to be up to date before merging**
- Disable force pushes and direct pushes to `main`

