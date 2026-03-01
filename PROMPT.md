# German PDF Reader - Ralph Wiggum PRD

## Project Context
Language learning app: browser PDF viewer + FastAPI backend. User selects German words in PDFs, gets definitions (Wiktionary) and grammar (LLM). Saves vocabulary to SQLite.

## Quality Bar
Production-quality. All tests must pass. No shortcuts on error handling.

## Feedback Loops
1. `cd combined_app && source backend/venv/bin/activate && python -m pytest tests/ -q`
2. `cd combined_app/e2e && npx playwright test --workers=1 --reporter=line`
ALL must pass before marking a task done.

## Tasks

### BUG: Word highlight covers entire line instead of just the selected word
- Status: open
- Priority: HIGH
- Description: When double-clicking a word, the blue highlight rectangle covers the entire text span (which is often a full line) instead of just the word portion. The tooltip shows the correct word, but the visual highlight is wrong.
- Root cause: `highlightFromRects()` uses `range.getClientRects()` which returns rects for the browser's native selection. On double-click within a single span, this is correct. But for umlaut words split across spans, the rects only cover the partial selection, not the full expanded word.
- Acceptance: Double-clicking "abhängiger" (split as "abh ̈" + "angiger") should highlight just the visual area of that word, not the entire line.

### BUG: Umlaut word highlight only covers second half of word
- Status: open  
- Priority: HIGH
- Description: Related to above. When expandToFullWord correctly identifies "abhängiger" from a double-click on "angiger", the highlight rects only cover "angiger" because that's what the browser actually selected. The "abh" part in the previous span has no highlight.
- Acceptance: The highlight should visually cover the entire word including the umlaut portion in the preceding span.

### FEATURE: Keyboard shortcut to dismiss tooltip
- Status: open
- Priority: LOW
- Description: Pressing Escape should close the tooltip and clear highlights.
- Acceptance: Press Esc -> tooltip hides, highlights clear.

### CHORE: Remove unused highlightWordSpans function
- Status: open
- Priority: LOW
- Description: The `highlightWordSpans` function in index.html is a dead stub. Remove it.

### CHORE: Ensure all tests pass reliably
- Status: open
- Priority: HIGH
- Description: Backend (50 pytest) and E2E (22 playwright) tests must all pass with `--workers=1`.
- Acceptance: `pytest -q` shows 50 passed. `npx playwright test --workers=1` shows 22 passed.
