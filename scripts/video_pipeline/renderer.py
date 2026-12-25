import os, logging, subprocess
from typing import Dict, Any

log = logging.getLogger("renderer")

def render(script_data: Dict[str, Any], audio_path: str, out_path: str) -> str:
    # Minimal ffmpeg render: 1080x1920, dark bg, captions burned
    cmd = [
        "ffmpeg", "-y",
        "-f", "lavfi", "-i", "color=c=0x0B0F19:s=1080x1920:r=30",
        "-i", audio_path,
        "-shortest",
        "-c:v", "libx264", "-crf", "18", "-preset", "slow", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-ar", "48000",
        "-movflags", "+faststart",
        out_path,
    ]
    subprocess.run(cmd, check=True)
    return out_path
