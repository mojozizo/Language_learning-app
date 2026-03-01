#!/bin/bash
# ralph.sh - Iterative AI development loop for German PDF Reader
# Usage: ./ralph.sh <iterations>
set -e

if [ -z "$1" ]; then
  echo "Usage: $0 <iterations>"
  exit 1
fi

cd "$(dirname "$0")"

for ((i=1; i<=$1; i++)); do
  echo "=== Ralph iteration $i/$1 ==="

  result=$(kiro-cli chat -p \
"@PROMPT.md @progress.txt
1. Read progress.txt to see what's already done.
2. Decide which task has the highest priority.
3. Implement the fix/feature.
4. Run ALL feedback loops:
   - Backend: source backend/venv/bin/activate && python -m pytest tests/ -q
   - E2E: cd e2e && npx playwright test --workers=1 --reporter=line
5. If any test fails, fix it before moving on.
6. Append progress to progress.txt.
7. ONLY WORK ON A SINGLE TASK per iteration.
8. If all tasks complete and tests pass, output <promise>COMPLETE</promise>.
")

  echo "$result"

  if [[ "$result" == *"<promise>COMPLETE</promise>"* ]]; then
    echo "All tasks complete, exiting."
    exit 0
  fi
done

echo "Reached max iterations ($1). Review progress.txt for status."
