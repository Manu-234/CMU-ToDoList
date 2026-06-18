import os
import json
import base64
import asyncio
from pathlib import Path
from datetime import datetime

from fastapi import FastAPI, Request, Form
from fastapi.responses import HTMLResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates
import ollama
from serpapi import GoogleSearch
from playwright.async_api import async_playwright
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="Verified AI")

SCREENSHOTS_DIR = Path("screenshots")
SCREENSHOTS_DIR.mkdir(exist_ok=True)

app.mount("/screenshots", StaticFiles(directory="screenshots"), name="screenshots")
templates = Jinja2Templates(directory="templates")

SERPAPI_KEY = os.getenv("SERPAPI_KEY", "")
OLLAMA_MODEL = os.getenv("OLLAMA_MODEL", "llama3")


# ── LLM helpers ──────────────────────────────────────────────────────────────

def generate_answer(question: str) -> str:
    """Ask Ollama to answer the question."""
    response = ollama.chat(
        model=OLLAMA_MODEL,
        messages=[
            {
                "role": "system",
                "content": (
                    "You are a helpful, factual assistant. "
                    "Answer concisely and accurately. "
                    "Do not fabricate facts."
                ),
            },
            {"role": "user", "content": question},
        ],
    )
    return response["message"]["content"]


def generate_search_queries(question: str, answer: str) -> list[str]:
    """Ask Ollama to produce 3 search queries that could verify the answer."""
    prompt = (
        f"Question: {question}\n\n"
        f"Answer: {answer}\n\n"
        "Generate exactly 3 short web search queries (one per line, no numbering, "
        "no extra text) that someone could use to verify the key claims in the answer above."
    )
    response = ollama.chat(
        model=OLLAMA_MODEL,
        messages=[{"role": "user", "content": prompt}],
    )
    raw = response["message"]["content"]
    queries = [line.strip() for line in raw.strip().splitlines() if line.strip()]
    return queries[:3]


# ── Web search ────────────────────────────────────────────────────────────────

def search_web(query: str, num_results: int = 3) -> list[dict]:
    """Return top organic results from SerpAPI for the given query."""
    if not SERPAPI_KEY:
        return []
    params = {
        "engine": "google",
        "q": query,
        "num": num_results,
        "api_key": SERPAPI_KEY,
    }
    search = GoogleSearch(params)
    results = search.get_dict()
    organic = results.get("organic_results", [])
    return [
        {
            "title": r.get("title", ""),
            "url": r.get("link", ""),
            "snippet": r.get("snippet", ""),
        }
        for r in organic[:num_results]
    ]


# ── Screenshot ────────────────────────────────────────────────────────────────

async def take_screenshot(url: str) -> str | None:
    """Take a screenshot of url, save to disk, return relative path."""
    safe_name = "".join(c if c.isalnum() else "_" for c in url)[:80]
    timestamp = datetime.now().strftime("%Y%m%d_%H%M%S_%f")
    filename = f"{timestamp}_{safe_name}.png"
    filepath = SCREENSHOTS_DIR / filename

    try:
        async with async_playwright() as p:
            browser = await p.chromium.launch(headless=True)
            page = await browser.new_page(viewport={"width": 1280, "height": 800})
            await page.goto(url, timeout=15000, wait_until="domcontentloaded")
            await page.screenshot(path=str(filepath), full_page=False)
            await browser.close()
        return f"/screenshots/{filename}"
    except Exception as e:
        print(f"Screenshot failed for {url}: {e}")
        return None


async def take_screenshots_for_sources(sources: list[dict]) -> list[dict]:
    """Add screenshot_path to each source dict."""
    tasks = [take_screenshot(src["url"]) for src in sources]
    paths = await asyncio.gather(*tasks)
    for src, path in zip(sources, paths):
        src["screenshot"] = path
    return sources


# ── API routes ────────────────────────────────────────────────────────────────

@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    return templates.TemplateResponse("index.html", {"request": request})


@app.post("/ask")
async def ask(question: str = Form(...)):
    # 1. Generate answer
    answer = generate_answer(question)

    # 2. Generate search queries to verify the answer
    queries = generate_search_queries(question, answer)

    # 3. Search web for sources
    all_sources = []
    for query in queries:
        results = search_web(query, num_results=2)
        for r in results:
            if not any(s["url"] == r["url"] for s in all_sources):
                all_sources.append(r)
    all_sources = all_sources[:5]  # cap at 5 unique sources

    # 4. Take screenshots
    sources_with_screenshots = await take_screenshots_for_sources(all_sources)

    return JSONResponse(
        {
            "question": question,
            "answer": answer,
            "search_queries": queries,
            "sources": sources_with_screenshots,
        }
    )
