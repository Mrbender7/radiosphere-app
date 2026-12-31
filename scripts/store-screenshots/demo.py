"""Shared demo data for the store screenshots: stations, browser storage, fake catalogue and fake stream.

Nothing here touches the app: the app runs unchanged on the dev server and this module
answers its network requests so that only the stations of stations.json ever appear.
"""
import json, re, subprocess, threading, time, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit, parse_qs, unquote

HERE = Path(__file__).parent
WORK = Path("/tmp/shots")
APP_URL = "http://localhost:8080"
LOGO_BASE = APP_URL + "/__demo/logos/"


def _free_port():
    import socket
    with socket.socket() as k:
        k.bind(("127.0.0.1", 0))
        return k.getsockname()[1]


STREAM_PORT = _free_port()   # one port per run, so several formats can be captured at the same time
PREMIUM_HASH = "a3f2b8c1d4e5"  # src/contexts/PremiumContext.tsx

DATA = json.loads((HERE / "stations.json").read_text(encoding="utf-8"))["stations"]
FORBIDDEN = [l.strip().lower() for l in (HERE / "forbidden.txt").read_text(encoding="utf-8").splitlines()
             if l.strip() and not l.startswith("#")]

SONGS = [  # earlier songs of the history: (station slug, artist, title) - plain text only, no artwork.
    # The song "playing now" comes from captions/<lang>.json and is added by the app itself.
    ("fip", "Air", "La Femme d'Argent"),
    ("jazz-fm", "Gregory Porter", "Liquid Spirit"), ("somafm-groove-salad", "Bonobo", "Kerala"),
    ("radio-paradise", "The War on Drugs", "Red Eyes"), ("80s80s-radio", "Tears for Fears", "Shout"),
    ("radio-swiss-jazz", "Melody Gardot", "Baby I'm a Fool"), ("classic-fm", "Ludovico Einaudi", "Nuvole Bianche"),
    ("bbc-radio-6-music", "Stereolab", "French Disko"), ("nts", "Floating Points", "Silhouettes"),
]
RECENT = ["kexp", "fip", "jazz-fm", "radio-paradise", "bbc-radio-6-music", "somafm-groove-salad", "classic-fm", "nts"]
DISCOVERIES = ["wwoz", "wqxr", "radio-swiss-jazz", "bbc-world-service", "80s80s-radio", "somafm-drone-zone", "france-inter", "classic-21"]


def ui(lang):
    """The app's own labels for one language, read from src/i18n/translations.ts."""
    lines = (HERE.parent.parent / "src/i18n/translations.ts").read_text(encoding="utf-8").splitlines()
    start = next(i for i, l in enumerate(lines) if re.match(r'^  "?%s"?: \{' % re.escape(lang), l))
    out = {}
    for l in lines[start + 1:]:
        if re.match(r"^  \},?\s*$", l):
            break
        m = re.match(r'^\s*("(?:[^"\\]|\\.)+"):\s*("(?:[^"\\]|\\.)*"),?\s*$', l)
        if m:
            out[json.loads(m.group(1))] = json.loads(m.group(2))
    return out


def check_forbidden(text, where):
    low = text.lower()
    hits = [w for w in FORBIDDEN if w in low]
    if hits:
        raise SystemExit(f"FORBIDDEN content in {where}: {hits}")


def stream_url(s):
    return f"http://127.0.0.1:{STREAM_PORT}/stream/{s['slug']}.mp3"


def station(s, favorite=False):
    """The app's RadioStation shape (src/types/radio.ts)."""
    r = s["record"]
    out = dict(id=r["stationuuid"], name=s["name"], streamUrl=stream_url(s), logo=LOGO_BASE + Path(s["logo"]).name,
               country=s["country"], countryCode=s["countryCode"], tags=s["tags"], language=r.get("language") or "",
               codec=r.get("codec") or "", bitrate=r.get("bitrate") or 0, votes=r.get("votes") or 0,
               homepage=r.get("homepage") or "")
    if favorite:
        if s.get("collection"):
            out["collectionName"] = s["collection"]
        out["isAndroidAuto"] = bool(s.get("androidAuto"))
    return out


def raw(s, details=False):
    """A Radio Browser record. Lists point to the local stream and logo; the details keep the real addresses."""
    r = dict(s["record"])
    r.update(name=s["name"], country=s["country"], countrycode=s["countryCode"], tags=",".join(s["tags"]))
    if details:
        r["favicon"] = s.get("logoSource", "")
    else:
        r.update(url=stream_url(s), url_resolved=stream_url(s), favicon=LOGO_BASE + Path(s["logo"]).name)
    return r


def by_slug(slug):
    return next(s for s in DATA if s["slug"] == slug)


def storage(cap, premium=True):
    now = int(time.time() * 1000)
    today = datetime.date.today()
    monday = (today - datetime.timedelta(days=today.weekday())).isoformat()
    favs = sorted((station(s, True) for s in DATA), key=lambda x: x["name"].lower())
    hist = [dict(id=f"h{i}", artist=a, title=t, display=f"{a} - {t}", at=now - (i * 7 + 3) * 60000,
                 station=station(by_slug(sl))) for i, (sl, a, t) in enumerate(SONGS)]
    feat = by_slug(cap["featuredStation"])
    d = {
        "radiosphere_onboarded": "true",
        "radiosphere_language": cap["appLanguage"],
        "radioflow_favorites": json.dumps(favs),
        "radioflow_recent": json.dumps([station(by_slug(x)) for x in RECENT]),
        "radiosphere_song_history": json.dumps(hist),
        "radioshere_weekly_discoveries": json.dumps(dict(weekKey=monday, stations=[station(by_slug(x)) for x in DISCOVERIES])),
        "radiosphere_geo_country": json.dumps(dict(country=feat["country"], countryCode=feat["countryCode"], timestamp=now)),
        "radiosphere_podcast_cache_v2": json.dumps({feat["record"]["stationuuid"]: dict(at=now, match=dict(
            id=1, title=cap["podcast"]["title"], author=cap["podcast"]["author"], artwork="", feedUrl=""))}),
        "radiosphere_premium_news_alarm_widget_seen": "true",
        "radiosphere_premium_theme_splash_seen": "true",
        "radiosphere_first_launch_ts": str(now),
        "radiosphere_5h_feedback_seen_v1": "true",
        "radiosphere_30d_feedback_seen_v1": "true",
        "radiosphere_theme": "standard",
        "radiosphere_alarm_v1": json.dumps(dict(enabled=True, hour=7, minute=0, days=[1, 2, 3, 4, 5],
                                                station=station(by_slug(cap["alarmStation"])), fadeMinutes=1, snoozeMinutes=9)),
    }
    if premium:
        d["radiosphere_premium"] = PREMIUM_HASH
    check_forbidden(json.dumps(d, ensure_ascii=False), "browser storage")
    return d


# Runs before the app: fills the storage once and keeps the update prompt closed.
INIT_JS = """(data)=>{ try{
  if(!sessionStorage.getItem('__demo_seeded')){ localStorage.clear(); for(const k in data) localStorage.setItem(k,data[k]); sessionStorage.setItem('__demo_seeded','1'); }
  sessionStorage.setItem('updateModalDismissed','true');
}catch(e){} }"""


# ---------- fake live stream: silence, sent at real-time speed like a radio ----------
def silence_mp3():
    WORK.mkdir(parents=True, exist_ok=True)
    f = WORK / "silence.mp3"
    if not f.exists():
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "lavfi", "-i", "anullsrc=r=44100:cl=mono", "-t", "10",
                        "-c:a", "libmp3lame", "-b:a", "64k", "-write_xing", "0", "-id3v2_version", "0", str(f)], check=True)
    return f.read_bytes()


class _Stream(BaseHTTPRequestHandler):
    body = b""
    protocol_version = "HTTP/1.0"

    def log_message(self, *a):
        pass

    def _head(self):
        self.send_response(200)
        self.send_header("Content-Type", "audio/mpeg")
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "*")
        self.end_headers()

    def do_HEAD(self):
        self._head()

    def do_GET(self):
        self._head()
        step, pos, sent, t0 = 2000, 0, 0, time.time()   # 64 kbit/s = 8000 bytes per second
        try:
            # A short head start lets the player begin at once, then real time.
            while True:
                chunk = (self.body * 2)[pos:pos + step]
                pos = (pos + step) % len(self.body)
                self.wfile.write(chunk)
                self.wfile.flush()
                sent += len(chunk)
                ahead = sent / 8000 - (time.time() - t0) - 3
                if ahead > 0:
                    time.sleep(min(ahead, 0.25))
        except (BrokenPipeError, ConnectionResetError, OSError):
            pass


def start_stream_server():
    _Stream.body = silence_mp3()
    srv = ThreadingHTTPServer(("127.0.0.1", STREAM_PORT), _Stream)
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


# ---------- fake Radio Browser catalogue ----------
def _filter(path, q):
    parts = [unquote(p) for p in path.split("/")]
    items = list(DATA)
    def has(s, key, val):
        val = val.lower()
        if key == "name": return val in s["name"].lower()
        if key == "tag": return any(val in t.lower() for t in s["tags"])
        if key == "country": return val in (s["country"].lower(), s["countryCode"].lower())
        if key == "language": return val in (s["record"].get("language") or "").lower()
        return True
    if len(parts) >= 3 and parts[1] in ("bytag", "bytagexact"): items = [s for s in items if has(s, "tag", parts[2])]
    if len(parts) >= 3 and parts[1] in ("bycountry", "bycountryexact", "bycountrycodeexact"): items = [s for s in items if has(s, "country", parts[2])]
    if len(parts) >= 3 and parts[1] in ("byname",): items = [s for s in items if has(s, "name", parts[2])]
    for key, param in (("name", "name"), ("tag", "tag"), ("tag", "tagList"), ("country", "country"), ("country", "countrycode"), ("language", "language")):
        v = (q.get(param) or [""])[0].strip()
        if v:
            if key == "tag":
                wanted = [x.strip() for x in v.split(",") if x.strip()]
                items = [s for s in items if any(has(s, "tag", w) for w in wanted)]
            else:
                items = [s for s in items if has(s, key, v)]
    if (q.get("order") or [""])[0] == "name":
        items.sort(key=lambda s: s["name"].lower())
    else:
        items.sort(key=lambda s: -(s["record"].get("votes") or 0))
    off = int((q.get("offset") or ["0"])[0] or 0)
    lim = int((q.get("limit") or ["100"])[0] or 100)
    return [raw(s) for s in items[off:off + lim]]


async def install_routes(context, log=None):
    def say(*a):
        if log: log(*a)

    async def api(route):
        u = urlsplit(route.request.url)
        path = u.path.split("/json/", 1)[-1].strip("/")
        q = parse_qs(u.query)
        if path == "servers":
            body = [dict(name="de1.api.radio-browser.info", ip="127.0.0.1")]
        elif path == "stats":
            return await route.continue_()
        elif path.startswith("stations/byuuid"):
            uid = unquote(path.split("/")[-1])
            body = [raw(s, True) for s in DATA if s["record"]["stationuuid"] == uid]
        elif path.startswith("stations"):
            body = _filter(path, q)
        elif path == "countries":
            names = {}
            for s in DATA: names.setdefault((s["country"], s["countryCode"]), 0); names[(s["country"], s["countryCode"])] += 1
            body = [dict(name=n, iso_3166_1=c, stationcount=k) for (n, c), k in sorted(names.items())]
        else:
            body = []
        say("api", path, dict((k, v[0]) for k, v in q.items()), "->", len(body))
        await route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"},
                            body=json.dumps(body, ensure_ascii=False))

    async def logo(route):
        f = HERE / "logos" / urlsplit(route.request.url).path.rsplit("/", 1)[-1]
        if f.exists():
            await route.fulfill(status=200, content_type="image/webp", body=f.read_bytes())
        else:
            await route.fulfill(status=404, body="")

    async def empty_json(route):
        await route.fulfill(status=200, content_type="application/json", headers={"Access-Control-Allow-Origin": "*"}, body="[]")

    async def block(route):
        say("blocked", route.request.url[:100])
        await route.abort()

    await context.route(re.compile(r"https?://[^/]*radio-browser\.info/"), api)
    await context.route(re.compile(r".*/__demo/logos/.*"), logo)
    await context.route(re.compile(r"https://raw\.githubusercontent\.com/.*RadioBrowserAPIBackup.*"), empty_json)
    await context.route(re.compile(r"https://(ipapi\.co|ipwho\.is|itunes\.apple\.com)/.*"), block)
