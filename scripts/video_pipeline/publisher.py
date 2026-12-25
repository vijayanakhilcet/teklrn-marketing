import os, logging, requests
from typing import Dict, Any
from dotenv import load_dotenv

load_dotenv()
log = logging.getLogger("publisher")

SUPABASE_URL = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
SERVICE_KEY = os.getenv("SUPABASE_SERVICE_ROLE_KEY")

def publish(video_path: str, thumb_path: str, script_data: Dict[str, Any]) -> str:
    if not SUPABASE_URL or not SERVICE_KEY:
        raise RuntimeError("Supabase credentials missing")
    payload = {
        "author_id": "teklrn-ai-bot",
        "author_name": "Teklrn AI",
        "author_username": "teklrnai",
        "author_from_color": "#3b82f6",
        "author_to_color": "#9b72f2",
        "author_verified": True,
        "body": script_data.get("script", "")[:500],
        "topic": script_data.get("tag", "AI"),
        "img_url": thumb_path,
        "video_url": video_path,
        "outlet": "Teklrn AI",
        "source_link": "",
    }
    r = requests.post(
        f"{SUPABASE_URL}/rest/v1/posts",
        headers={"apikey": SERVICE_KEY, "Authorization": f"Bearer {SERVICE_KEY}", "Content-Type": "application/json", "Prefer": "return=representation"},
        json=payload,
        timeout=30,
    )
    r.raise_for_status()
    data = r.json()
    post_id = data[0]["id"] if isinstance(data, list) and data else data.get("id")
    log.info("Published post %s", post_id)
    return post_id
