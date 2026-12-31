#!/usr/bin/env python3
"""Assemble a vertical 9:16 Hiro announcement video (voice only, no BGM) + UTF-8 SRT."""

from __future__ import annotations

import argparse
import json
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
# Strict safe zone: top 288, bottom 672, left 120, right 192
SAFE_LEFT = 120
SAFE_RIGHT = 192
SAFE_TOP = 288
SAFE_BOTTOM = 672
SAFE_W = W - SAFE_LEFT - SAFE_RIGHT  # 768 px
SAFE_CENTER_X = SAFE_LEFT + SAFE_W // 2  # 504 px
CAPTION_BOTTOM_Y = H - SAFE_BOTTOM - 16  # 1232 px (inside safe zone)


def run(cmd: list[str], capture: bool = False) -> str:
    res = subprocess.run(cmd, check=True, text=True, capture_output=capture)
    return (res.stdout or "") + (res.stderr or "")


def probe_duration(path: str) -> float:
    out = run(
        [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=duration",
            "-of",
            "default=noprint_wrappers=1:nokey=1",
            path,
        ],
        capture=True,
    ).strip()
    return float(out)


def fmt_srt_time(seconds: float) -> str:
    ms = max(0, int(round(seconds * 1000)))
    h, rem = divmod(ms, 3_600_000)
    m, rem = divmod(rem, 60_000)
    s, ms = divmod(rem, 1000)
    return f"{h:02d}:{m:02d}:{s:02d},{ms:03d}"


def wrap_lines(text: str, font: ImageFont.FreeTypeFont, max_w: int, max_chars: int = 42) -> list[str]:
    words = text.split()
    lines: list[str] = []
    cur: list[str] = []
    for w in words:
        cand = " ".join(cur + [w])
        if cur and (len(cand) > max_chars or font.getlength(cand) > max_w):
            lines.append(" ".join(cur))
            cur = [w]
        else:
            cur.append(w)
    if cur:
        lines.append(" ".join(cur))
    return lines[:2]


def render_caption_png(text: str, font_path: str, out_path: Path) -> None:
    font = ImageFont.truetype(font_path, 50)
    try:
        font.set_variation_by_axes([600])
    except Exception:
        pass

    lines = wrap_lines(text, font, SAFE_W - 24, max_chars=42)
    line_h = 62
    total_h = line_h * len(lines)
    top_y = CAPTION_BOTTOM_Y - total_h

    # Soft shadow layer
    shadow_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    sdraw = ImageDraw.Draw(shadow_img)
    for i, line in enumerate(lines):
        tw = font.getlength(line)
        x = int(round(SAFE_CENTER_X - tw / 2))
        y = top_y + i * line_h
        sdraw.text((x, y + 4), line, font=font, fill=(0, 0, 0, 210), stroke_width=4, stroke_fill=(0, 0, 0, 210))
    shadow_img = shadow_img.filter(ImageFilter.GaussianBlur(radius=6))

    # Crisp white text layer
    txt_img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    tdraw = ImageDraw.Draw(txt_img)
    for i, line in enumerate(lines):
        tw = font.getlength(line)
        x = int(round(SAFE_CENTER_X - tw / 2))
        y = top_y + i * line_h
        tdraw.text((x, y), line, font=font, fill=(255, 255, 255, 255), stroke_width=3, stroke_fill=(0, 0, 0, 220))

    out = Image.alpha_composite(shadow_img, txt_img)
    out.save(out_path)


def two_pass_loudnorm(audio_in: str, audio_out: str) -> None:
    probe_log = run(
        [
            "ffmpeg",
            "-y",
            "-i",
            audio_in,
            "-af",
            "loudnorm=I=-14:TP=-1:LRA=11:print_format=json",
            "-f",
            "null",
            "-",
        ],
        capture=True,
    )
    m = re.search(r"\{[^{}]*\"input_i\"[^{}]*\}", probe_log, re.S)
    if m:
        stats = json.loads(m.group(0))
        af = (
            "loudnorm=I=-14:TP=-1:LRA=11:linear=true"
            f":measured_I={stats['input_i']}"
            f":measured_TP={stats['input_tp']}"
            f":measured_LRA={stats['input_lra']}"
            f":measured_thresh={stats['input_thresh']}"
            f":offset={stats['target_offset']}"
        )
    else:
        af = "loudnorm=I=-14:TP=-1:LRA=11"
    run(["ffmpeg", "-y", "-v", "error", "-i", audio_in, "-af", af, "-ar", "48000", "-ac", "2", audio_out])


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--clip", required=True, help="Spoken Hiro MP4 clip")
    ap.add_argument("--cues", required=True, help="JSON list of {start, end, text}")
    ap.add_argument("--endcard", required=True, help="Endcard PNG or MP4")
    ap.add_argument("--endcard-seconds", type=float, default=0.0, help="0 = full outro video duration (or 3.0s for PNG)")
    ap.add_argument("--clip-fade-out", type=float, default=0.25, help="Quick fade-out at end of Hiro clip before outro")
    ap.add_argument("--outro-fade-in", type=float, default=0.35, help="Quick fade-in at start of outro")
    ap.add_argument("--outro-fade-out", type=float, default=0.40, help="Quick fade-out at end of outro")
    ap.add_argument("--font", default="/tmp/fonts/Outfit.ttf")
    ap.add_argument("--out-mp4", required=True)
    ap.add_argument("--out-srt", required=True)
    ap.add_argument("--out-clean-mp4", default="", help="Optional cut without captions")
    args = ap.parse_args()

    cues = json.loads(Path(args.cues).read_text(encoding="utf-8"))
    clip_dur = probe_duration(args.clip)

    with tempfile.TemporaryDirectory() as td:
        tmp = Path(td)

        # 1. Extract and normalize voice-only audio from Hiro clip
        raw_wav = str(tmp / "voice_raw.wav")
        norm_wav = str(tmp / "voice_norm.wav")
        run(["ffmpeg", "-y", "-v", "error", "-i", args.clip, "-vn", "-ar", "48000", "-ac", "2", raw_wav])
        two_pass_loudnorm(raw_wav, norm_wav)

        # 2. Prepare 1080x1920 30fps Hiro segment (no audio yet)
        hiro_vid = str(tmp / "hiro_1080.mp4")
        hiro_vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},fps=30"
        if args.clip_fade_out > 0 and clip_dur > args.clip_fade_out:
            fade_st = max(0.0, clip_dur - args.clip_fade_out)
            hiro_vf += f",fade=t=out:st={fade_st:.3f}:d={args.clip_fade_out:.3f}"
        hiro_vf += ",format=yuv420p"
        run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                args.clip,
                "-an",
                "-vf",
                hiro_vf,
                "-c:v",
                "libx264",
                "-crf",
                "16",
                "-pix_fmt",
                "yuv420p",
                hiro_vid,
            ]
        )

        # 3. Prepare silent 1080x1920 30fps endcard segment (NO background music)
        end_vid = str(tmp / "endcard_1080.mp4")
        end_ext = Path(args.endcard).suffix.lower()
        if end_ext in (".png", ".jpg", ".jpeg", ".webp"):
            end_dur = args.endcard_seconds if args.endcard_seconds > 0 else 3.0
            end_vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},fps=30"
            if args.outro_fade_in > 0:
                end_vf += f",fade=t=in:st=0:d={args.outro_fade_in:.3f}"
            if args.outro_fade_out > 0 and end_dur > args.outro_fade_out:
                end_vf += f",fade=t=out:st={max(0.0, end_dur - args.outro_fade_out):.3f}:d={args.outro_fade_out:.3f}"
            end_vf += ",format=yuv420p"
            run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    "-loop",
                    "1",
                    "-t",
                    f"{end_dur:.3f}",
                    "-i",
                    args.endcard,
                    "-vf",
                    end_vf,
                    "-c:v",
                    "libx264",
                    "-crf",
                    "16",
                    "-pix_fmt",
                    "yuv420p",
                    end_vid,
                ]
            )
        else:
            outro_dur = probe_duration(args.endcard)
            if args.endcard_seconds > 0 and args.endcard_seconds < outro_dur:
                start_t = max(0.0, outro_dur - args.endcard_seconds)
                end_dur = args.endcard_seconds
                trim_args = ["-ss", f"{start_t:.3f}", "-t", f"{end_dur:.3f}"]
            else:
                end_dur = outro_dur
                trim_args = []
            end_vf = f"scale={W}:{H}:force_original_aspect_ratio=increase:flags=lanczos,crop={W}:{H},fps=30"
            if args.outro_fade_in > 0:
                end_vf += f",fade=t=in:st=0:d={args.outro_fade_in:.3f}"
            if args.outro_fade_out > 0 and end_dur > args.outro_fade_out:
                end_vf += f",fade=t=out:st={max(0.0, end_dur - args.outro_fade_out):.3f}:d={args.outro_fade_out:.3f}"
            end_vf += ",format=yuv420p"
            run(
                [
                    "ffmpeg",
                    "-y",
                    "-v",
                    "error",
                    *trim_args,
                    "-i",
                    args.endcard,
                    "-an",
                    "-vf",
                    end_vf,
                    "-c:v",
                    "libx264",
                    "-crf",
                    "16",
                    "-pix_fmt",
                    "yuv420p",
                    end_vid,
                ]
            )

        # 4. Concatenate Hiro + silent endcard, pad audio with silence for endcard
        total_dur = clip_dur + end_dur
        clean_mp4 = args.out_clean_mp4 or str(tmp / "clean_cut.mp4")
        Path(clean_mp4).parent.mkdir(parents=True, exist_ok=True)
        run(
            [
                "ffmpeg",
                "-y",
                "-v",
                "error",
                "-i",
                hiro_vid,
                "-i",
                end_vid,
                "-i",
                norm_wav,
                "-filter_complex",
                f"[0:v][1:v]concat=n=2:v=1:a=0[vout];[2:a]apad=whole_dur={total_dur:.3f}[aout]",
                "-map",
                "[vout]",
                "-map",
                "[aout]",
                "-c:v",
                "libx264",
                "-profile:v",
                "high",
                "-crf",
                "18",
                "-pix_fmt",
                "yuv420p",
                "-c:a",
                "aac",
                "-b:a",
                "192k",
                "-movflags",
                "+faststart",
                clean_mp4,
            ]
        )

        # 5. Render PIL caption PNGs and overlay onto clean cut
        inputs = ["-i", clean_mp4]
        filters = []
        prev = "[0:v]"
        for idx, cue in enumerate(cues, start=1):
            png = tmp / f"cap_{idx:02d}.png"
            render_caption_png(cue["text"], args.font, png)
            inputs += ["-i", str(png)]
            out_lbl = f"[v{idx}]"
            filters.append(
                f"{prev}[{idx}:v]overlay=0:0:enable='between(t,{cue['start']:.3f},{cue['end']:.3f})'{out_lbl}"
            )
            prev = out_lbl

        Path(args.out_mp4).parent.mkdir(parents=True, exist_ok=True)
        cmd = ["ffmpeg", "-y", "-v", "error"] + inputs
        if filters:
            cmd += ["-filter_complex", ";".join(filters), "-map", prev, "-map", "0:a"]
        else:
            cmd += ["-map", "0:v", "-map", "0:a"]
        cmd += [
            "-c:v",
            "libx264",
            "-profile:v",
            "high",
            "-crf",
            "18",
            "-pix_fmt",
            "yuv420p",
            "-c:a",
            "aac",
            "-b:a",
            "192k",
            "-movflags",
            "+faststart",
            args.out_mp4,
        ]
        run(cmd)

        # 6. Write UTF-8 SRT file
        srt_lines = []
        for idx, cue in enumerate(cues, start=1):
            srt_lines.append(str(idx))
            srt_lines.append(f"{fmt_srt_time(cue['start'])} --> {fmt_srt_time(cue['end'])}")
            srt_lines.append(cue["text"])
            srt_lines.append("")
        Path(args.out_srt).parent.mkdir(parents=True, exist_ok=True)
        Path(args.out_srt).write_text("\n".join(srt_lines), encoding="utf-8")

    print(f"Assembled: {args.out_mp4} ({total_dur:.2f}s) + {args.out_srt}")


if __name__ == "__main__":
    main()