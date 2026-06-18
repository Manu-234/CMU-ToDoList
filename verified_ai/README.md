# Verified AI

An AI assistant that generates answers and **proves them** with real website citations and live screenshots.

## How it works

1. You ask a question
2. A local Ollama LLM generates an answer
3. The app creates search queries to verify the claims
4. SerpAPI searches Google for relevant sources
5. Playwright takes live screenshots of those pages
6. Everything is shown together in the UI

---

## Setup

### 1. Prerequisites

- Python 3.10+
- [Ollama](https://ollama.com) installed and running locally
- A free [SerpAPI](https://serpapi.com) account (100 searches/month free)

### 2. Pull an Ollama model

```bash
ollama pull llama3
```

### 3. Install dependencies

```bash
pip install -r requirements.txt
playwright install chromium
```

### 4. Configure environment

```bash
copy .env.example .env
```

Open `.env` and paste in your SerpAPI key.

### 5. Run the app

```bash
uvicorn app:app --reload
```

Open your browser to **http://localhost:8000**

---

## Project structure

```
verified_ai/
├── app.py              # FastAPI backend
├── templates/
│   └── index.html      # Web UI
├── screenshots/        # Auto-created, stores page screenshots
├── requirements.txt
├── .env.example
└── README.md
```
