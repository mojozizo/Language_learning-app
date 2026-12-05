# AGENTS.md

## Project Overview
Language learning web application for reading German PDF textbooks with continuous scrolling, instant word lookups, AI grammar breakdowns, browser-persisted vocabulary decks, and flashcard quizzes.

## Architecture
- `server.ts` + `src/server/`: Express + TypeScript server on port `3000` (`0.0.0.0`) mounting Vite in development and `dist/` in production.
  - `GET /api/v1/health` → Provider availability status (never exposes key values)
  - `GET /api/v1/lookup/:word` → Wiktionary REST API + LRU cache + HTML parser
  - `POST /api/v1/grammar` → Gemini (`@google/genai`, `gemini-4-hydrogen`) with Groq/Mistral fallback
  - `POST /api/v1/translate` → Gemini (`@google/genai`, `gemini-4-hydrogen`) with Groq/Mistral fallback
- `src/`: React 19 + TypeScript + Vite + Tailwind CSS v4 frontend
  - `src/components/PdfReaderStage.tsx` → Continuous `pdfjs-dist` viewer + text selection
  - `src/components/ReaderToolbar.tsx` → Page jump, zoom, Light/Dark theme toggle, Flashcards, Vocab
  - `src/components/LookupPopover.tsx` → Dictionary & sentence translation popover
  - `src/components/StudyDrawer.tsx` → Grammar analysis & searchable/exportable Vocabulary deck
  - `src/components/FlashcardQuizModal.tsx` → Interactive flashcard study session
  - `src/services/storage.ts` → IndexedDB + `localStorage` persistence for vocabulary and reading progress
  - `src/utils/textSelection.ts` → German umlaut reconstruction and context sentence extraction
- `tests/` & `e2e/tests/`: Vitest unit/API integration tests and root-configured Playwright E2E specs (`playwright.config.ts`).

## Engineering & Security Conventions
- Keep all AI API keys (`GEMINI_API_KEY`, `GROQ_API_KEY`, `MISTRAL_API_KEY`) strictly server-side in `process.env`. Never expose them via `VITE_*`.
- Render Wiktionary and LLM output exclusively via safe React JSX (`MarkdownBlocks.tsx`), never `dangerouslySetInnerHTML`.
- Use `.github/workflows/ci.yml` gates: never merge to `main` without passing `lint`, `test`, `build`, and `test:e2e`.

## Testing & Verification
```bash
npm run lint
npm test
npm run build
npm run test:e2e
```
