#!/bin/bash
set -eu
cd "$(dirname "$0")"
if [ ! -d .venv ]; then python3.12 -m venv .venv; fi
source .venv/bin/activate
pip install -r ai-service/requirements.txt
npm ci
npm run build
python -m uvicorn main:app --app-dir ai-service &
ai=$!
trap 'kill "$ai" 2>/dev/null || true' EXIT
for i in {1..90}; do
  if curl -fs http://127.0.0.1:8000/health >/dev/null; then break; fi
  sleep 1
done
kill -0 "$ai"
echo "ResearchMind: http://127.0.0.1:3000"
if [ "$(uname)" = Darwin ]; then ( for i in {1..40}; do if curl -fs http://127.0.0.1:3000/api/health >/dev/null; then open http://127.0.0.1:3000; break; fi; sleep 1; done ) & fi
node dist/server.js
