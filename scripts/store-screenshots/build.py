"""One command for the whole set: captures, layout, checks, contact sheets and one ZIP per category.

usage: python3 scripts/store-screenshots/build.py [lang] [--reuse-captures]      (lang = a file of captions/, default "en")
Needs the app's dev server on http://localhost:8080. Everything is written under /tmp/shots, nothing in the project.
"""
import glob, json, os, subprocess, sys, zipfile
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

HERE = Path(__file__).parent
WORK = Path("/tmp/shots")
args = [a for a in sys.argv[1:] if not a.startswith("--")]
lang = args[0] if args else "en"
reuse = "--reuse-captures" in sys.argv   # lay out again without capturing (after a text or template change)
version = json.loads((HERE.parent.parent / "public/version.json").read_text())["latestVersion"]
EXPECTED = {"phone": (1080, 1920), "tablet-7in": (1080, 1920), "tablet-10in": (1440, 2560), "android-tv": (1920, 1080)}
(WORK / "logs").mkdir(parents=True, exist_ok=True)


def capture(fmt):
    log = WORK / "logs" / f"capture-{lang}-{fmt}.txt"
    with open(log, "w") as f:
        code = subprocess.run([sys.executable, "-u", str(HERE / "capture.py"), fmt, lang], stdout=f, stderr=subprocess.STDOUT, cwd=HERE).returncode
    print(f"capture {fmt}: {'ok' if code == 0 else 'FAILED, see ' + str(log)}", flush=True)
    return code


if not reuse:
    with ThreadPoolExecutor(2) as pool:   # two browsers at a time keeps memory low
        codes = list(pool.map(capture, ["phone", "tv", "tab7", "tab10"]))
    if any(codes):
        raise SystemExit("capture failed")
subprocess.run([sys.executable, "-u", str(HERE / "render.py"), lang], check=True, cwd=HERE)

(WORK / "zip").mkdir(exist_ok=True)
for label, size in EXPECTED.items():
    files = sorted(glob.glob(str(WORK / "out" / lang / label / "*.png")))
    assert len(files) == 6, (label, len(files))
    for f in files:
        im = Image.open(f)
        assert im.size == size and im.mode == "RGB", (f, im.size, im.mode)
        assert os.path.getsize(f) < 8 * 1024 * 1024, f
    tw, th = (640, 360) if label == "android-tv" else (360, 640)
    cols = 3 if label == "android-tv" else 6
    sheet = Image.new("RGB", (cols * (tw + 6), (6 // cols) * (th + 6)), (50, 50, 50))
    for i, f in enumerate(files):
        sheet.paste(Image.open(f).resize((tw, th), Image.LANCZOS), ((i % cols) * (tw + 6), (i // cols) * (th + 6)))
    sheet.save(WORK / f"final_{lang}_{label}.png")
    z = WORK / "zip" / f"radio-sphere-play-store-{version}-{lang}-{label}.zip"
    with zipfile.ZipFile(z, "w", zipfile.ZIP_DEFLATED) as zf:
        for f in files:
            zf.write(f, os.path.basename(f))
    print(z.name, f"{os.path.getsize(z) // 1024} KB", "6 images", size)
print("Contact sheets to review:", WORK / f"final_{lang}_*.png")
