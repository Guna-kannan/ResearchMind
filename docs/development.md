# Development guide

[Back to ResearchMind](../README.md)

## API and data
React calls the same-origin NestJS gateway on port 3000. POST /api/session accepts email, password and register (boolean). Other routes except GET /api/health require Bearer JWT. GET /api/papers lists owned papers, POST /api/papers accepts multipart file, DELETE /api/papers/:id removes the paper and associated history. POST /api/ask accepts {"ids":["paper-id"],"mode":"Ask","query":"Which method?"}. Modes are Ask, Summary, Compare and Gaps. GET /api/history returns the latest 50 runs. Individual requests do not use past conversation text. FastAPI docs at http://127.0.0.1:8000/docs for local development only. Never expose the internal service publicly.

Uploads are limited to 10 MiB, 150 pages and 700 overlapping 170-word passages per PDF. Up to five documents per question. Page numbers are PDF positions. Searchable text only. Scans need external OCR. Tables and columns may lose formatting. The database stores extracted text and answer history, not original PDFs. Use test data on a trusted machine.

## Docker development alternative
Copy .env.example to .env and set JWT_SECRET and DB_PASSWORD to separate long random hex strings (openssl rand -hex 32). Optionally set OPENAI_API_KEY. Run docker compose up --build then open http://127.0.0.1:3000. Compose uses PostgreSQL instead of SQLite and keyword retrieval. Tables initialize on startup using SQL, without Prisma. Do not expose this prototype to the public. Add rate limits, TLS, hardened PDF processing, database migrations and operational monitoring before deployment.

## Testing
Start the local app without API keys or dense search. In another terminal in the project folder:

    source .venv/bin/activate
    python evaluation/benchmark.py
    API_ONLY=1 python evaluation/check.py

For browser tests install playwright with pip, run python -m playwright install chromium, then python evaluation/check.py. CHROME_BIN can override the browser executable. Tests create disposable local accounts. The four synthetic benchmark questions each have one gold page. They test retrieval wiring only. A representative labeled corpus, semantic faithfulness and relevance measurements, and direct LLM vs basic vs agentic RAG comparisons remain future work. No real-paper benchmark results are claimed.

## Test notes
The Linux CPU test used MiniLM + FAISS and SmolLM2. All four synthetic lookups returned the expected top page. The generation smoke test exercised Ask, Summary, Compare and Gaps. It checks that model outputs and source text exist, not semantic accuracy. For example, in one comparison the model described interviews as a survey. Always read the source text, particularly methods and numbers. This project has not been validated for production, medical or academic decision-making.
