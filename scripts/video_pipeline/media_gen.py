import os, logging, subprocess
try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    import shutil
    FFMPEG = shutil.which("ffmpeg") or "ffmpeg"
from typing import Dict, Any

load_dotenv() if False else None
try:
    from dotenv import load_dotenv
    load_dotenv()
except Exception:
    pass
log = logging.getLogger("media_gen")

def tts(script: str, out_path: str) -> str:
    # Uses edge-tts if available; falls back to silent
    try:
        import edge_tts, asyncio
        async def run():
            comm = edge_tts.Communicate(script, "en-US-GuyNeural")
            await comm.save(out_path)
        asyncio.run(run())
        return out_path
    except Exception as e:
        log.warning("TTS unavailable (%s); creating silent audio", e)
        subprocess.run([FFMPEG, "-y", "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", "10", "-c:a", "aac", "-b:a", "192k", out_path], check=False)
        return out_path
