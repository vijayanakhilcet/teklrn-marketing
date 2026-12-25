import os, logging, subprocess, shutil
try:
    import imageio_ffmpeg
    FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
except Exception:
    FFMPEG = shutil.which("ffmpeg") or "ffmpeg"

log = logging.getLogger("renderer")

def render(script_data, audio_path, out_path):
    cmd = [
        FFMPEG, "-y",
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
