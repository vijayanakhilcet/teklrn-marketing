import os, json, logging
from typing import List, Dict, Any
from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger("scriptwriter")

def summarize(items: List[Dict[str, Any]], tag: str) -> Dict[str, Any]:
    # Lightweight deterministic summarizer (LLM optional via env)
    scenes = []
    for i, it in enumerate(items):
        scenes.append({
            "t": i * 8,
            "title": it.get("title", ""),
            "body": f"From {it.get('source','')}: {it.get('title','')}",
            "tag": f"#{tag}",
        })
    script = " ".join(s["body"] for s in scenes)
    return {"tag": tag, "scenes": scenes, "script": script, "duration": len(scenes) * 8}
