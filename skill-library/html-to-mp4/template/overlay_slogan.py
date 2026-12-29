"""
Overlay a slogan/caption onto an existing video (for when AI video models
produce good footage but can't render crisp text).

Pillow renders the slogan to a PNG locally, then ffmpeg composites it onto
the video for a chosen time range. Font / color / stroke / position / fade
are all tunable — iteration cost is one run (~10s).

Usage:
    python3 overlay_slogan.py <input.mp4> <output.mp4> "Your text"
    python3 overlay_slogan.py in.mp4 out.mp4 "YOUR SLOGAN" --style=neon
    python3 overlay_slogan.py in.mp4 out.mp4 "BRAND" --style=classic --sub="TAGLINE"
"""
from __future__ import annotations
import argparse
import pathlib
import subprocess
from PIL import Image, ImageDraw, ImageFont

# macOS default — change to your system's bold CJK-capable font:
#   Linux:   /usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc
#   Windows: C:/Windows/Fonts/msyhbd.ttc
FONT_BOLD = "/System/Library/Fonts/STHeiti Medium.ttc"

W, H = 1080, 1920


def make_neon_png(text: str, out_path: pathlib.Path):
    """Neon style: bright yellow text with thick black stroke, slight tilt (bottom overlay)."""
    canvas = Image.new("RGBA", (W, 280), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    font = ImageFont.truetype(FONT_BOLD, 150)
    draw.text((W // 2, 140), text, font=font,
              fill=(255, 225, 30, 255),
              stroke_width=12, stroke_fill=(0, 0, 0, 255),
              anchor="mm")
    draw.text((W // 2 - 4, 136), text, font=font,
              fill=(255, 255, 180, 255), anchor="mm")
    canvas = canvas.rotate(-3, resample=Image.BICUBIC, expand=True)
    canvas.save(out_path)


def make_classic_png(text: str, out_path: pathlib.Path, sub_text: str = ""):
    """Classic style: dark fullscreen overlay with centered gold text (end card)."""
    canvas = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, W, H], fill=(12, 8, 4, 220))

    cx, cy = W // 2, H // 2
    main_font = ImageFont.truetype(FONT_BOLD, 140)
    draw.text((cx, cy), text, font=main_font,
              fill=(232, 200, 120, 255),
              stroke_width=4, stroke_fill=(80, 50, 20, 255),
              anchor="mm")
    if sub_text:
        sub_font = ImageFont.truetype(FONT_BOLD, 52)
        draw.text((cx, cy + 130), sub_text, font=sub_font,
                  fill=(180, 150, 90, 230), anchor="mm")

    line_color = (232, 200, 120, 200)
    draw.rectangle([cx - 220, cy - 120, cx + 220, cy - 116], fill=line_color)
    draw.rectangle([cx - 220, cy + 90, cx + 220, cy + 94], fill=line_color)
    canvas.save(out_path)


def overlay_bottom(input_mp4, slogan_png, output_mp4, fade_start=12.0, bottom_padding=300):
    cmd = [
        "ffmpeg", "-y", "-i", str(input_mp4), "-i", str(slogan_png),
        "-filter_complex",
        f"[1:v]format=rgba,fade=in:st={fade_start}:d=0.6:alpha=1[s];"
        f"[0:v][s]overlay=(W-w)/2:H-h-{bottom_padding}:enable='gte(t,{fade_start})'",
        "-c:v", "libx264", "-preset", "slow", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-c:a", "copy", str(output_mp4),
    ]
    subprocess.run(cmd, check=True)


def overlay_fullscreen(input_mp4, overlay_png, output_mp4, fade_start=12.5):
    cmd = [
        "ffmpeg", "-y", "-i", str(input_mp4), "-i", str(overlay_png),
        "-filter_complex",
        f"[1:v]format=rgba,fade=in:st={fade_start}:d=0.8:alpha=1[s];"
        f"[0:v][s]overlay=0:0:enable='gte(t,{fade_start})'",
        "-c:v", "libx264", "-preset", "slow", "-crf", "20",
        "-pix_fmt", "yuv420p", "-movflags", "+faststart",
        "-c:a", "copy", str(output_mp4),
    ]
    subprocess.run(cmd, check=True)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("input", help="input video")
    p.add_argument("output", help="output video")
    p.add_argument("text", help="main slogan text")
    p.add_argument("--style", choices=["neon", "classic"], default="neon",
                   help="neon = bottom yellow text | classic = fullscreen end card with gold text")
    p.add_argument("--sub", default="", help="optional subtitle (classic style)")
    p.add_argument("--fade-start", type=float, default=12.0, help="seconds before fade-in begins")
    args = p.parse_args()

    tmp = pathlib.Path(args.output).parent / "_tmp_slogan.png"
    if args.style == "neon":
        make_neon_png(args.text, tmp)
        overlay_bottom(args.input, tmp, args.output, fade_start=args.fade_start)
    else:
        make_classic_png(args.text, tmp, sub_text=args.sub)
        overlay_fullscreen(args.input, tmp, args.output, fade_start=args.fade_start)
    print(f"✓ {args.output}")


if __name__ == "__main__":
    main()
