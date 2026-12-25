import os, json, logging, time, requests
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger("scraper")

HN_API = "https://hacker-news.firebaseio.com/v0"
GITHUB_TRENDING = "https://github.com/trending"
TAG_MAP = {"AI": ["ai", "llm", "ml"], "Dev": ["dev", "engineering"], "Startup": ["startup"], "Design": ["design"]}

def fetch_hn(tag: str, limit: int = 5) -> List[Dict[str, Any]]:
    out = []
    try:
        ids = requests.get(f"{HN_API}/topstories.json", timeout=10).json()[: limit * 3]
    except Exception as e:
        log.warning("HN fetch failed: %s", e)
        return out
    for sid in ids:
        if len(out) >= limit:
            break
        try:
            it = requests.get(f"{HN_API}/item/{sid}.json", timeout=10).json()
        except Exception:
            continue
        if not it or it.get("type") != "story":
            continue
        title = (it.get("title") or "").lower()
        if not any(k in title for k in TAG_MAP.get(tag, [])):
            continue
        out.append({
            "title": it.get("title"),
            "url": it.get("url") or f"https://news.ycombinator.com/item?id={sid}",
            "score": it.get("score", 0),
            "source": "HackerNews",
            "tag": tag,
        })
        time.sleep(0.2)
    return out

def scrape(tag: str, limit: int = 3, url: Optional[str] = None) -> List[Dict[str, Any]]:
    if url:
        return [{"title": url, "url": url, "score": 0, "source": "url", "tag": tag}]
    return fetch_hn(tag, limit)
