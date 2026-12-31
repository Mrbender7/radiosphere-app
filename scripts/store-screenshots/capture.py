"""Step 1: real captures of the running app (dev server on localhost:8080) with the demo stations.

usage: python3 capture.py <phone|tab7|tab10|tv> [lang] [shot,shot...]
Output: /tmp/shots/raw/<lang>/<format>/<shot>.png and .txt (the text visible on the screen).
"""
import asyncio, json, sys
from pathlib import Path
from playwright.async_api import async_playwright, expect
import demo

# viewport width, height, pixel ratio, address suffix
FORMATS = {"phone": (400, 800, 3, ""), "tab7": (600, 960, 2, ""), "tab10": (800, 1280, 2, ""), "tv": (960, 540, 2, "?tv=1")}
TBM_BUFFER_SECONDS = int(__import__("os").environ.get("TBM_BUFFER_SECONDS", 80))   # how much rewind buffer to let build up before the TimeBack shot
TBM_REWIND_PRESSES = 3

fmt = sys.argv[1]
lang_file = sys.argv[2] if len(sys.argv) > 2 else "en"
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
CAP = json.loads((demo.HERE / "captions" / f"{lang_file}.json").read_text(encoding="utf-8"))
T = demo.ui(CAP["appLanguage"])
W, H, DPR, QUERY = FORMATS[fmt]
tv = fmt == "tv"
OUT = demo.WORK / "raw" / lang_file / fmt
OUT.mkdir(parents=True, exist_ok=True)
expect.set_options(timeout=20000)

IMAGES_READY = """()=>[...document.images].filter(i=>{const r=i.getBoundingClientRect();
  return r.width>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth}).every(i=>i.complete&&i.naturalWidth>0)"""


def want(name):
    return only is None or name in only


async def main():
    demo.start_stream_server()
    feat = demo.by_slug(CAP["featuredStation"])
    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True, args=["--autoplay-policy=no-user-gesture-required"])
        ctx = await browser.new_context(viewport={"width": W, "height": H}, device_scale_factor=DPR, locale=CAP["locale"])
        await ctx.add_init_script(f"({demo.INIT_JS})({json.dumps(demo.storage(CAP))})")
        await demo.install_routes(ctx)
        pg = await ctx.new_page()
        pg.on("pageerror", lambda e: print("PAGEERROR:", e))

        async def shot(name):
            await pg.evaluate("document.fonts.ready")
            try:
                await pg.wait_for_function(IMAGES_READY, timeout=10000)
            except Exception:
                bad = await pg.evaluate("()=>[...document.images].filter(i=>{const r=i.getBoundingClientRect();return r.width>0&&r.bottom>0&&r.top<innerHeight&&r.right>0&&r.left<innerWidth&&!(i.complete&&i.naturalWidth>0)}).map(i=>i.currentSrc||i.src)")
                print(fmt, name, "WARNING: image not loaded:", bad)
            await pg.wait_for_timeout(900)  # let entrance animations finish
            text = await pg.locator("body").inner_text()
            demo.check_forbidden(text, f"{fmt}/{name}")
            (OUT / f"{name}.txt").write_text(text, encoding="utf-8")
            await pg.screenshot(path=str(OUT / f"{name}.png"))
            print(fmt, "shot", name)

        async def tab(key):
            await pg.get_by_role("button", name=T[key], exact=True).first.click()

        try:
            await pg.goto(demo.APP_URL + "/" + QUERY, wait_until="domcontentloaded")
            await expect(pg.get_by_role("heading", name=T["home.recentlyPlayed"])).to_be_visible()
            if want("home"):
                await shot("home")

            if want("favorites"):
                await tab("nav.favorites")
                await pg.get_by_role("button", name=T["favorites.sortCollection"], exact=True).click()
                await pg.get_by_role("button", name=T["favorites.expandAll"], exact=True).click()
                await expect(pg.get_by_text(feat["name"], exact=True).first).to_be_visible()
                await shot("favorites")
                if not tv and (want("info") or want("favorites")):
                    # The "a replay exists" card of the favourite's settings, used as a callout on the station-info slide.
                    row = pg.locator(f'[data-station-row="{feat["record"]["stationuuid"]}"]')
                    await row.get_by_role("button", name=T["favorites.editFavorite"], exact=True).click()
                    card = pg.get_by_test_id("podcast-sphere-card")
                    await expect(card).to_be_visible()
                    await pg.evaluate("document.fonts.ready")
                    await pg.wait_for_function(IMAGES_READY, timeout=10000)
                    await pg.wait_for_timeout(600)
                    demo.check_forbidden(await card.inner_text(), f"{fmt}/podcast_card")
                    await card.screenshot(path=str(OUT / "podcast_card.png"))
                    print(fmt, "shot podcast_card")
                    await pg.keyboard.press("Escape")
                    await expect(card).to_be_hidden()

            if want("search") and tv:
                await tab("nav.search")
                box = pg.get_by_placeholder(T["search.placeholder"])
                await box.click()
                await pg.keyboard.press("Enter")
                await pg.keyboard.type(CAP["searchQuery"])
                await expect(pg.get_by_text("Jazz FM", exact=True).first).to_be_visible()
                await shot("search")

            if want("settings") and not tv:
                await tab("nav.settings")
                await pg.get_by_role("heading", name=T["alarm.title"]).click()
                await expect(pg.get_by_text(T["alarm.enable"], exact=True)).to_be_visible()
                # Shown only in a desktop browser, never on Android: not part of the phone app.
                await pg.get_by_text(T["alarm.desktopNote"]).evaluate("e=>{e.style.display='none'}")
                await pg.wait_for_timeout(700)  # the card finishes unfolding before it is measured
                # Scroll only as far as needed to show the whole alarm card, at most until Sleep Timer reaches the top.
                await pg.get_by_role("heading", name=T["sleepTimer.title"]).evaluate("""(sleep,alarmTitle)=>{let c=sleep.parentElement;
                  while(c&&!(c.scrollHeight>c.clientHeight+4&&/auto|scroll/.test(getComputedStyle(c).overflowY)))c=c.parentElement;
                  if(!c)return; c.style.scrollBehavior='auto'; c.scrollTop=0;
                  const box=c.getBoundingClientRect(), nav=parseFloat(getComputedStyle(c).paddingBottom)||0;
                  let card=[...c.querySelectorAll('h1,h2,h3,h4')].find(h=>h.textContent.trim()===alarmTitle);
                  while(card&&!card.contains(sleep)&&!card.parentElement.contains(sleep))card=card.parentElement;
                  const need=card.getBoundingClientRect().bottom-(box.bottom-nav-12), most=sleep.getBoundingClientRect().top-box.top-28;
                  c.scrollTop=Math.max(0,Math.min(need,most))}""", T["alarm.title"])
                await shot("settings")

            if any(want(n) for n in ("player", "info", "history", "timeback")):
                await tab("nav.home")
                await pg.get_by_role("button", name=feat["name"]).first.click()
                await expect(pg.get_by_test_id("mini-player")).to_be_visible()
                await pg.get_by_test_id("mini-player").click()
                controls = pg.get_by_test_id("full-player-controls")
                await expect(controls.get_by_role("button", name=T["player.pause"], exact=True)).to_be_visible()
                await pg.evaluate("raw=>window.dispatchEvent(new CustomEvent('radiosphere:debug-now-playing',{detail:{raw}}))", CAP["nowPlaying"])
                await expect(pg.get_by_test_id("full-player-song")).to_be_visible()
                if want("player"):
                    await shot("player")

                if want("info") and not tv:
                    await pg.get_by_role("button", name=T["stationInfo.title"], exact=True).click()
                    await expect(pg.get_by_role("dialog")).to_be_visible()
                    await expect(pg.get_by_role("dialog").get_by_text(feat["record"]["codec"]).first).to_be_visible()
                    await shot("info")
                    await pg.keyboard.press("Escape")
                    await expect(pg.get_by_role("dialog")).to_be_hidden()

                if want("history") and tv:
                    await pg.get_by_role("button", name=T["history.title"], exact=True).click()
                    await expect(pg.get_by_text(demo.SONGS[0][2]).first).to_be_visible()
                    await shot("history")
                    history = pg.get_by_role("dialog", name=T["history.title"])
                    await history.get_by_role("button", name=T["common.close"], exact=True).click()
                    await expect(history).to_be_hidden()

                if want("timeback"):
                    await controls.get_by_role("button", name="Timeback Machine", exact=True).click()
                    await expect(pg.get_by_role("heading", name="Timeback Machine")).to_be_visible()
                    m, s = divmod(TBM_BUFFER_SECONDS, 60)
                    await pg.wait_for_function(
                        "want=>{const m=document.body.innerText.match(/(\\d+):(\\d\\d) \\/ \\d+:\\d\\d/);return m&&(+m[1]*60+ +m[2])>=want}",
                        arg=TBM_BUFFER_SECONDS, timeout=(TBM_BUFFER_SECONDS + 60) * 1000)
                    rewind = pg.locator("button.transport-btn").first
                    for _ in range(TBM_REWIND_PRESSES):
                        await rewind.click()
                    await expect(pg.get_by_role("button", name=T["player.returnToLive"], exact=True)).to_be_visible()
                    await shot("timeback")
        except Exception:
            print("FAILED at", pg.url)
            print((await pg.locator("body").aria_snapshot())[:6000])
            await pg.screenshot(path=str(OUT / "failure.png"))
            raise
        finally:
            await browser.close()


asyncio.run(main())
