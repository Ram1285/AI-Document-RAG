# DocuChat — AI Document Processing and RAG Platform

A grounded document Q&A platform with an editorial React studio and a FastAPI retrieval backend.

The project demonstrates a practical retrieval-augmented generation pipeline: document text extraction, E5 dense embeddings, BM25 sparse retrieval, reciprocal-rank fusion, and local Ollama answer generation.

## Features

- Upload PDF and DOCX documents.
- Remove documents from the shelf, including their stored files and indexed passages.
- Store files locally during development.
- Optionally upload files to AWS S3 when `AWS_S3_BUCKET` is configured.
- Use a persisted light or dark theme in the React studio.
- Extract clean text from PDFs with PyMuPDF and DOCX files with python-docx.
- Split extracted text into overlapping chunks.
- Generate embeddings with E5 (`intfloat/e5-small-v2`) through Sentence Transformers.
- Store dense vectors in FAISS and retrieve lexical matches with BM25.
- Fuse dense and sparse rankings with reciprocal-rank fusion (RRF).
- Re-rank the hybrid candidate set with a cross-encoder before answering.
- Correct likely misspellings in search queries using the indexed document vocabulary.
- Store document and chunk metadata in SQLAlchemy models.
- Use SQLite locally or PostgreSQL/RDS in cloud deployment.
- Generate answers with a local Ollama model by default, with optional GPT-4o fallback.
- Use local extractive answers if both language model providers are unavailable.
- Search semantically across documents.
- Summarize documents.
- Return source chunks with page references when available.
- Compare Basic, Hybrid, and Cross-Encoder RAG using saved, labeled evaluation runs.
- Run locally, with Docker, or on AWS EC2.
- Basic optional bearer-token authentication.

## Architecture

```text
React studio (Vite) / Swagger UI
  -> FastAPI
  -> Local storage or AWS S3
  -> Text extraction
  -> Chunking
  -> E5 dense retrieval via FAISS + BM25 sparse retrieval
  -> Reciprocal-rank fusion combines both rankings
  -> Cross-encoder reranks the best candidates
  -> RAG pipeline
  -> Ollama local model (primary)
  -> Optional GPT-4o fallback
  -> Local extractive fallback
  -> Answer with source references
```

## Project Structure

```text
app/
  api/              # FastAPI routes
  core/             # config and security
  models/           # SQLAlchemy entities and Pydantic schemas
  services/         # extraction, chunking, E5, FAISS, BM25, hybrid RAG, S3
  static/           # built React studio served by FastAPI
frontend/
  src/              # React components, styles, API client
  public/           # favicon and static assets
data/
  uploads/          # local uploaded documents
  processed/        # reserved for extracted text artifacts
vector_store/       # FAISS index and vector metadata
tests/              # automated tests
scripts/            # deployment helper scripts
```

## Local Setup

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Build the React studio once (Node 22+):

```bash
cd frontend
npm ci
npm run build
```

The build writes to `app/static`, which FastAPI serves at the root path. For frontend development with hot reload, run the API and `npm run dev` in `frontend/`; Vite proxies `/documents`, `/rag`, `/evaluation`, and `/health` to port 8000.

Netlify publishes the checked-in frontend from `app/static` and serves the React app at `/monitoring`. Regenerate and commit `app/static` when changing the frontend. This static deploy does not run FastAPI; document upload, chat, and monitoring data require the API served separately behind the frontend's API routes.

Run the API from Bash:

```bash
bash run.sh
```

Or from PowerShell:

```powershell
.\run.ps1
```

Open:

```text
http://127.0.0.1:8000
http://127.0.0.1:8000/docs
```

Install and start [Ollama](https://ollama.com/download), then download the default local model:

```powershell
ollama pull llama3.2:1b
```

Keep Ollama running while using the app. It calls the local Ollama server first.

## API Endpoints

- `GET /health`: health check.
- `POST /documents/upload?process=true`: upload and process a PDF/DOCX.
- `GET /documents`: list uploaded documents.
- `GET /documents/{document_id}`: get document metadata.
- `DELETE /documents/{document_id}`: remove a document, its stored file, and its vector index entries.
- `GET /rag/search?query=...`: semantic search.
- `POST /rag/query`: ask a question.
- `POST /rag/summarize`: summarize a document.
- `GET /evaluation/versions`: list implemented and planned RAG versions.
- `/evaluation/datasets` and `/evaluation/runs`: save labeled benchmarks and historical comparisons.
- `PUT /evaluation/runs/{run_id}/faithfulness/{version}/{example_index}`: save a human faithfulness judgment.

## RAG Evaluation Dashboard

Open `/monitoring` (or click **RAG monitoring** in the navigation). Create a dataset by adding questions, choosing an uploaded document, and selecting the chunks that contain relevant evidence. Save the dataset, select it, and run one or more implemented versions against the same examples. Runs are stored in the application database and can be selected later for comparison.

- **V1 Basic RAG:** E5 dense retrieval only.
- **V2 Hybrid RAG:** E5 dense retrieval + BM25, fused with RRF.
- **V3 Hybrid + Cross-Encoder:** V2 followed by the existing cross-encoder reranker.
- **V4 Optimized / fine-tuned:** planned; no results until implemented and evaluated.

Recall@1/3/5/10, MRR, and nDCG@1/3/5/10 use your relevant chunk labels. Response latency measures the complete request, including retrieval and answer generation. The first run may include model startup/download time. Faithfulness is a human binary judgment against the displayed answer and retrieved evidence; it remains pending until every answer in that version’s run is reviewed. No example or placeholder metric values are generated.

Example query body:

```json
{
  "question": "What is this document about?",
  "document_id": "optional-document-id",
  "top_k": 4
}
```

## Environment Variables

Local defaults are in `.env.example`.

Important values:

```text
DATABASE_URL=sqlite:///./data/app.db
EMBEDDING_MODEL_NAME=intfloat/e5-small-v2
RERANKER_MODEL_NAME=cross-encoder/ms-marco-MiniLM-L6-v2
RERANKER_CANDIDATE_COUNT=20
OLLAMA_BASE_URL=http://localhost:11434
OLLAMA_MODEL=llama3.2:1b
OPENAI_API_KEY=
OPENAI_MODEL=gpt-4o
APP_API_KEY=
AWS_REGION=
AWS_S3_BUCKET=
```

The dense embedding model is `intfloat/e5-small-v2`. The app prefixes questions with `query:` and document chunks with `passage:` as required for E5 retrieval. Before dense and sparse search, likely misspellings are matched against the current document vocabulary. BM25 ranks chunks by keyword overlap with term-frequency and document-length weighting. RRF combines the dense and sparse ranked lists. A cross-encoder (`cross-encoder/ms-marco-MiniLM-L6-v2`) then reads each query-candidate pair and reorders the top 20 passages before the final results are returned. The first use downloads the E5 and cross-encoder models. Existing chunks are automatically re-embedded into a separate model-specific FAISS index the next time a question is asked or a document is processed.

Ollama is the primary answer model and runs locally. The default `llama3.2:1b` is a smaller, faster option; change `OLLAMA_MODEL` to `llama3.2` for the larger 3B model. The app keeps Ollama loaded for 30 minutes and limits answer generation to 192 tokens. If Ollama is unavailable, GPT-4o is used only when `OPENAI_API_KEY` is configured; that fallback sends the question and retrieved document text to OpenAI and may incur API charges. If no key is configured or GPT-4o also fails, the app selects relevant sentences locally from the retrieved chunks.

If `APP_API_KEY` is set, call protected endpoints with:

```text
Authorization: Bearer YOUR_KEY
```

## Testing

```powershell
.\.venv\Scripts\python.exe -m pytest
```

Current tests cover:

- Upload validation.
- Local file saving.
- Chunking with page references.
- Local extractive answer behavior.

Build and type-check the frontend:

```bash
cd frontend
npm run build
```

## Docker

The image is built in two stages: Node compiles the React studio, then the Python image serves the API and built assets together.

Build:

```powershell
docker build -t ai-document-rag-platform .
```

Run:

```powershell
docker run --env-file .env -p 8000:8000 ai-document-rag-platform
```

Run with PostgreSQL:

```powershell
docker compose up --build
```

## Netlify Deployment

Netlify serves the React frontend as a static site; it does not run this FastAPI application as a persistent API server. The included `netlify.toml` builds and publishes the frontend, and `frontend/public/_redirects` lets the client-side `/monitoring` route load directly.

Deploy the FastAPI backend separately on a service that supports persistent Python web processes (or deploy the included Docker image). Configure these values:

- In Netlify, set `VITE_API_BASE_URL` to the backend's public origin, for example `https://your-api.example.com`.
- In the backend service, set `CORS_ALLOWED_ORIGINS` to the exact Netlify site origin, for example `https://your-site.netlify.app`.
- Configure persistent storage for `data/`, `vector_store/`, and the database. Ephemeral filesystems can lose uploaded documents, indexes, and SQLite data after redeploys or restarts.
- The deployed backend cannot reach Ollama running on a developer's laptop via `localhost`. Configure a reachable hosted model endpoint or expect the local extractive answer fallback.

Keep provider secrets on the backend; do not put them in `VITE_*` variables, because frontend build variables are shipped to browsers.

## AWS Deployment

Minimal cloud mapping:

- S3 for document storage.
- EC2 for the Dockerized FastAPI app.
- RDS PostgreSQL for metadata.
- IAM role for least-privilege S3 and CloudWatch access.
- ECR for container image storage.
- CloudWatch for logs.
- GitHub Actions for CI and Docker build.

## Security Notes

- `.env` is ignored by Git.
- Do not commit AWS credentials or API keys.
- Use IAM roles on EC2 instead of static AWS keys.
- Set `APP_API_KEY` for simple API protection.
- Use HTTPS in deployment through Nginx, a load balancer, or a reverse proxy.
- Uploads are limited by file extension and size.

## Resume Description

Built an AI document Q&A RAG platform with Python, E5 embeddings, FAISS vector search, and local Ollama generation, plus a custom React/Vite studio with upload progress, streaming-ready chat, and expandable source citations. Implemented PDF/DOCX extraction, overlapping chunking, semantic retrieval, source-grounded answers, and optional GPT-4o fallback.
