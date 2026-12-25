import argparse, logging, os, tempfile
from scraper import scrape
from scriptwriter import summarize
from media_gen import tts
from renderer import render
from publisher import publish

logging.basicConfig(level=logging.INFO)

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", default="AI")
    ap.add_argument("--limit", type=int, default=3)
    ap.add_argument("--url", default=None)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    items = scrape(args.tag, args.limit, args.url)
    script_data = summarize(items, args.tag)
    tmp = tempfile.mkdtemp()
    audio = os.path.join(tmp, "narration.mp3")
    video = os.path.join(tmp, "out.mp4")
    thumb = os.path.join(tmp, "thumb.jpg")
    tts(script_data["script"], audio)
    render(script_data, audio, video)
    if args.dry_run:
        print("Dry run OK:", video)
        return
    publish(video, thumb, script_data)

if __name__ == "__main__":
    main()
