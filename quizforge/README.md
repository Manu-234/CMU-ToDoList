# QuizForge AI

> Transform PDFs into intelligent, AI-powered quizzes and learning assessments.

---

## Features

- **PDF Upload** — Drag & drop, multi-file, up to 50 MB
- **OCR Support** — Tesseract auto-detects and processes scanned PDFs
- **AI Quiz Generation** — GPT-4o generates 8 question types (MCQ, True/False, Fill-in-the-Blank, Short Answer, Match, Scenario, Application, Critical Thinking)
- **4 Difficulty Levels** — Easy → Expert (expert combines concepts + tricky distractors)
- **Bloom's Taxonomy** — Target Remember, Understand, Apply, Analyze, Evaluate, Create
- **5 Quiz Modes** — Practice, Exam, Flashcard, Rapid Fire, Revision
- **Instant Feedback** — Explanation + source citation (page, section) for every question
- **Adaptive Learning** — Correct → harder; Wrong → remediation
- **AI Tutor Chat** — Semantic search over your documents, answers grounded in your material
- **Spaced Repetition** — SM-2 algorithm resurfaces difficult questions automatically
- **Learning Analytics** — Score trends, accuracy, weak areas, time spent, quiz history
- **Gamification** — XP, levels, streaks, achievements
- **AI Study Materials** — Summary, key concepts, formula sheet, study guide (auto-generated)

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React 18 + Vite + TypeScript + TailwindCSS + Framer Motion |
| Backend | Python FastAPI (async) |
| Database | PostgreSQL + SQLAlchemy (async) |
| AI | OpenAI GPT-4o + text-embedding-3-small |
| Vector DB | FAISS (per-document indices) |
| PDF Processing | PyMuPDF + pdfplumber + Tesseract OCR |
| Auth | JWT (python-jose + passlib) |
| Deployment | Docker + docker-compose |

---

## Quick Start (Local Development)

### Prerequisites

- Python 3.11+
- Node.js 20+
- PostgreSQL 15+
- Tesseract OCR (`winget install UB-Mannheim.TesseractOCR` on Windows)
- An [OpenAI API key](https://platform.openai.com/api-keys)

### 1. Clone and configure

```bash
cd quizforge
cp .env.example .env
# Edit .env and add your OPENAI_API_KEY
```

### 2. Backend

```bash
cd backend
python -m venv venv
# Windows:
venv\Scripts\activate
# Mac/Linux:
source venv/bin/activate

pip install -r requirements.txt
```

Create the database:

```bash
# Make sure PostgreSQL is running, then:
psql -U postgres -c "CREATE DATABASE quizforge;"
```

Start the backend:

```bash
uvicorn app.main:app --reload
```

API docs available at: **http://localhost:8000/api/docs**

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App available at: **http://localhost:5173**

---

## Docker (Full Stack)

```bash
# Build and start everything
docker-compose up --build

# App → http://localhost
# API → http://localhost:8000/api/docs
```

---

## Project Structure

```
quizforge/
├── backend/
│   ├── app/
│   │   ├── core/           # Config, DB, Security
│   │   ├── models/         # SQLAlchemy models
│   │   ├── schemas/        # Pydantic schemas
│   │   ├── api/            # FastAPI routers
│   │   │   ├── auth.py
│   │   │   ├── documents.py
│   │   │   ├── quizzes.py
│   │   │   ├── analytics.py
│   │   │   └── tutor.py
│   │   ├── services/       # Business logic
│   │   │   ├── pdf_processor.py    # PyMuPDF + OCR
│   │   │   ├── ocr_service.py      # Tesseract + PaddleOCR fallback
│   │   │   ├── quiz_generator.py   # GPT-4o prompting
│   │   │   ├── vector_store.py     # FAISS semantic search
│   │   │   └── spaced_repetition.py # SM-2 algorithm
│   │   └── main.py
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/     # Sidebar, AppLayout
│   │   │   └── features/   # FileUpload, QuizQuestion, TutorChat
│   │   ├── pages/          # Landing, Auth, Dashboard, Upload, Quiz, Analytics, Tutor, Settings
│   │   ├── store/          # Zustand (auth, document, quiz)
│   │   └── lib/            # API client, utilities
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## API Reference

All endpoints are documented at `/api/docs` (Swagger UI) and `/api/redoc`.

Key endpoints:

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login → JWT token |
| POST | `/api/documents/upload` | Upload PDF/DOCX |
| GET | `/api/documents/` | List user's documents |
| POST | `/api/quizzes/generate` | Generate AI quiz from document |
| POST | `/api/quizzes/attempt` | Submit quiz answers |
| GET | `/api/quizzes/{id}/flashcards` | Get flashcard view |
| POST | `/api/tutor/chat` | Chat with AI tutor |
| GET | `/api/analytics/dashboard` | Full analytics dashboard |
| GET | `/api/analytics/revision-queue` | Due spaced repetition questions |

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENAI_API_KEY` | ✅ | OpenAI API key |
| `DATABASE_URL` | ✅ | PostgreSQL async URL |
| `SECRET_KEY` | ✅ | JWT signing secret (generate randomly) |
| `OPENAI_MODEL` | Optional | Default: `gpt-4o` |
| `EMBEDDING_MODEL` | Optional | Default: `text-embedding-3-small` |
| `MAX_FILE_SIZE_MB` | Optional | Default: `50` |

---

## Deployment

### Backend (Render / AWS EC2)

1. Set environment variables in your hosting platform
2. Build: `docker build -t quizforge-backend ./backend`
3. Ensure PostgreSQL is provisioned (e.g., Render PostgreSQL, AWS RDS)
4. Set `DATABASE_URL` to your production DB URL

### Frontend (Vercel)

```bash
cd frontend
npm run build
# Deploy the dist/ folder to Vercel
```

Set `VITE_API_URL` to your backend URL if not using the nginx proxy.
