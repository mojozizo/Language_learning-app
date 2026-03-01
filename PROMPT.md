# Ralph Wiggum PRD

## Quality Bar
Production-quality. All tests must pass before committing.

## Feedback Loops
1. `cd /Users/jijofrva/Desktop/Language_learning-app && source backend/venv/bin/activate && python -m pytest tests/ -q`
2. `cd /Users/jijofrva/Desktop/Language_learning-app/e2e && npx playwright test --workers=1 --reporter=line`

## Current PRD
See `prd.json` for structured task list.

## Rules
- Single word selection -> Wiktionary lookup (existing)
- Multi-word selection -> LLM translate endpoint (new)
- Vocabulary persists per PDF in SQLite (existing schema, new auto-load behavior)
- Run feedback loops after every change
- Commit after each completed PRD item
