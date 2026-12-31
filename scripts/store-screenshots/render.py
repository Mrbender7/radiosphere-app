"""Step 2: lay the raw captures out on the store template.

usage: python3 render.py [lang] [phone|tab7|tab10|tv ...]
Output: /tmp/shots/out/<lang>/<label>/NN-radio-sphere-<label>-<slug>-<W>x<H>.png
"""
import asyncio, base64, html, json, sys, urllib.request
from pathlib import Path
from PIL import Image
from playwright.async_api import async_playwright
import demo

lang_file = sys.argv[1] if len(sys.argv) > 1 else "en"
wanted = sys.argv[2:] or ["phone", "tab7", "tab10", "tv"]
CAP = json.loads((demo.HERE / "captions" / f"{lang_file}.json").read_text(encoding="utf-8"))
RAW = demo.WORK / "raw" / lang_file
OUT = demo.WORK / "out" / lang_file
TMP = demo.WORK / "compose"
TMP.mkdir(parents=True, exist_ok=True)

# (file slug, captions key, raw capture, optional callout capture)
PORTRAIT = [("discover", "discover", "home", None), ("now-playing", "now-playing", "player", None),
            ("timeback-machine", "timeback-machine", "timeback", None), ("station-info", "station-info", "info", "podcast_card"),
            ("favorites", "favorites", "favorites", None), ("radio-alarm", "radio-alarm", "settings", None)]
TV = [("discover", "tv-discover", "home", None), ("now-playing", "now-playing", "player", None),
      ("timeback-machine", "timeback-machine", "timeback", None), ("favorites", "favorites", "favorites", None),
      ("search", "search", "search", None), ("song-history", "song-history", "history", None)]
# w/h: logical canvas; scale: output pixels per logical pixel; shotw: width of the capture inside the frame
FORMATS = {
    "phone": dict(w=1080, h=1920, scale=1, kind="phone", shotw=648, slides=PORTRAIT, label="phone"),
    "tab7": dict(w=1080, h=1920, scale=1, kind="tablet", shotw=820, slides=PORTRAIT, label="tablet-7in"),
    "tab10": dict(w=1080, h=1920, scale=4 / 3, kind="tablet", shotw=820, slides=PORTRAIT, label="tablet-10in"),
    "tv": dict(w=1920, h=1080, scale=1, kind="tv", shotw=1056, slides=TV, label="android-tv"),
}
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com"><link href="https://fonts.googleapis.com/css2?'
         'family=Inter:wght@400;500;600;700&family=Poppins:wght@600;700&family=Noto+Sans+JP:wght@400;700&'
         'family=Noto+Sans+Arabic:wght@400;700&display=swap" rel="stylesheet">')


def brand_logo():
    """The app's own transparent sphere (same file as the welcome page)."""
    f = TMP / "logo.png"
    if not f.exists():
        try:
            url = json.loads((demo.HERE.parent.parent / "src/assets/welcome-radio-sphere.png.asset.json").read_text())["url"]
            req = urllib.request.Request(demo.APP_URL + url, headers={"User-Agent": "Mozilla/5.0"})
            f.write_bytes(urllib.request.urlopen(req, timeout=20).read())
            Image.open(f).verify()
        except Exception as e:
            print("brand logo: using the app icon instead:", e)
            f.unlink(missing_ok=True)
            return demo.HERE.parent.parent / "public/android-chrome-512x512.png"
    return f


def uri(path):
    mime = "image/webp" if str(path).endswith(".webp") else "image/png"
    return f"data:{mime};base64," + base64.b64encode(Path(path).read_bytes()).decode()


def page_html(F, fmt, i, slide):
    slug, key, shot, callout = slide
    c = CAP["slides"][key]
    e = html.escape
    extra = ""
    if callout and (RAW / fmt / f"{callout}.png").exists():
        extra = f'<div class="callout"><img src="{uri(RAW / fmt / (callout + ".png"))}"></div>'
    if F["kind"] == "tv":
        extra += '<div class="stand"></div>'
    direction = ' dir="rtl"' if CAP.get("rtl") else ""
    return f"""<!doctype html><html{direction}><head><meta charset="utf-8">{FONTS}
<style>{(demo.HERE / 'style.css').read_text(encoding='utf-8')}
.canvas{{width:{F['w']}px;height:{F['h']}px}} .device .screen{{width:{F['shotw']}px}}</style></head>
<body><div class="canvas {F['kind']}"><div class="stars"></div>
<div class="brand"><img src="{uri(brand_logo())}"><span>{e(CAP['brand'])}</span></div>
<div class="count">{i:02d} / {len(F['slides']):02d}</div>
<div class="copy"><div class="kicker">{e(c['kicker'])}</div>
<h1><span>{e(c['line1'])}</span><span class="l2">{e(c['line2'])}</span></h1><p class="sub">{e(c['sub'])}</p></div>
<div class="device"><div class="screen"><img src="{uri(RAW / fmt / (shot + '.png'))}"></div></div>{extra}
</div></body></html>"""


async def main():
    for key in CAP["slides"]:
        demo.check_forbidden(json.dumps(CAP["slides"][key]), f"captions/{lang_file}.json {key}")
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        for fmt in wanted:
            F = FORMATS[fmt]
            out = OUT / F["label"]
            out.mkdir(parents=True, exist_ok=True)
            for old in out.glob("*.png"):
                old.unlink()
            ctx = await browser.new_context(viewport={"width": F["w"], "height": F["h"]}, device_scale_factor=F["scale"])
            pg = await ctx.new_page()
            W, H = round(F["w"] * F["scale"]), round(F["h"] * F["scale"])
            for i, slide in enumerate(F["slides"], 1):
                src = TMP / f"{fmt}-{i}.html"
                src.write_text(page_html(F, fmt, i, slide), encoding="utf-8")
                await pg.goto(src.as_uri(), wait_until="load")
                await pg.evaluate("document.fonts.ready")
                await pg.wait_for_function("()=>document.fonts.check('700 68px Poppins')&&document.fonts.check('400 30px Inter')&&[...document.images].every(i=>i.complete&&i.naturalWidth>0)")
                # Nothing may run off the canvas or be cut: the text block must end above the device (portrait) or fit its column (TV).
                fit = await pg.evaluate("""()=>{const c=document.querySelector('.copy').getBoundingClientRect(),d=document.querySelector('.device').getBoundingClientRect(),
                  k=document.querySelector('.canvas').getBoundingClientRect(),tv=document.querySelector('.canvas').classList.contains('tv');
                  const wide=[...document.querySelectorAll('.copy *')].some(n=>n.scrollWidth>n.clientWidth+1);
                  return {text: tv? c.right<=d.left-10 : c.bottom<=d.top-16, device: d.bottom<=k.bottom-20&&d.right<=k.right-20, wide}}""")
                if not (fit["text"] and fit["device"]) or fit["wide"]:
                    raise SystemExit(f"LAYOUT problem on {fmt} slide {i} ({slide[0]}): {fit}")
                name = out / f"{i:02d}-radio-sphere-{F['label']}-{slide[0]}-{W}x{H}.png"
                await pg.screenshot(path=str(name))
                im = Image.open(name).convert("RGB")
                assert im.size == (W, H), (name, im.size)
                im.save(name, optimize=True)
                print("rendered", name.name)
            await ctx.close()
        await browser.close()


asyncio.run(main())
