"""[24.12] Browser check on prepared saves (tools/make-saves.ts, tools/drive.ts): each save is resumed in dist/index.html, looked at
(screenshot + text of the screen), then the menu is pressed at random for a while. Reported: page errors, console errors, raw keys or
"undefined" / "NaN" on screen, a screen with no way on.
Usage: python3 tools/ui-walk.py savesDir outDir [clicks=40] [lang=ru]"""
import sys, pathlib, json, re, random
from playwright.sync_api import sync_playwright

saves, out = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
clicks = int(sys.argv[3]) if len(sys.argv) > 3 else 40
lang = sys.argv[4] if len(sys.argv) > 4 else "ru"
out.mkdir(parents=True, exist_ok=True)
url = pathlib.Path(__file__).resolve().parent.parent.joinpath("dist/index.html").as_uri()
RAW = re.compile(r"\b(?:log|action|ui|thought|loc|toy|outfit|factor|memory|sms|scene|detail)\.[a-z_0-9]+(?:\.[a-z_0-9#]+)+\b|\bundefined\b|\bNaN\b|\[object |\{[a-z]+\}")
report = []
with sync_playwright() as p:
    browser = p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--disable-background-networking", "--disable-sync", "--disable-component-update"])
    for f in sorted(saves.glob("*.json")):
        name = f.stem
        ctx = browser.new_context(viewport={"width": 1700, "height": 1000})
        ctx.add_init_script("try { if (!sessionStorage.getItem('seeded')) { localStorage.setItem('test-city.resume', %s); localStorage.setItem('test-city.lang', %s); sessionStorage.setItem('seeded', '1'); } } catch (e) {}" % (json.dumps(f.read_text()), json.dumps(lang)))
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append("PAGEERROR " + str(e)[:300]))
        page.on("console", lambda m: errors.append("CONSOLE " + m.text[:300]) if m.type == "error" and "ERR_" not in m.text and "Failed to load resource" not in m.text else None)
        page.goto(url)
        page.wait_for_selector(".app", timeout=20000)
        page.wait_for_timeout(400)
        if page.locator(".modal").count():  # a save that did not resume lands on "New game"
            report.append(f"{name}: DID NOT RESUME (new game dialog)")
            ctx.close()
            continue
        if lang == "en" and page.get_by_role("button", name="EN", exact=True).count():
            page.get_by_role("button", name="EN", exact=True).first.click()
        for b in (["Прозрачный режим"] if lang == "ru" else ["Transparent mode"]):
            t = page.get_by_role("button", name=b, exact=True)
            if t.count():
                t.first.click()
        page.wait_for_timeout(200)
        page.screenshot(path=str(out / f"{name}.png"))
        text = page.locator(".app").inner_text()
        (out / f"{name}.txt").write_text(text)
        bad = sorted(set(RAW.findall(text)))
        rnd = random.Random(7)
        seen_raw = set(bad)
        stuck = 0
        for i in range(clicks):
            items = page.locator(".menu2 .mitem:not([disabled]), .menu2 button:not([disabled])")
            n = items.count()
            if n == 0:
                stuck += 1
                break
            try:
                items.nth(rnd.randrange(n)).click(timeout=3000)
            except Exception as e:  # covered by a dialog, gone after a re-render: not a finding by itself
                closers = page.locator(".modal button")
                if closers.count():
                    closers.last.click()
                continue
            page.wait_for_timeout(60)
            t2 = page.locator(".app").inner_text()
            seen_raw |= set(RAW.findall(t2))
        page.screenshot(path=str(out / f"{name}-after.png"))
        (out / f"{name}-after.txt").write_text(page.locator(".app").inner_text())
        report.append(f"{name}: errors {len(errors)}, raw on screen {sorted(seen_raw)[:12]}, stuck {stuck}")
        for e in errors[:6]:
            report.append("    " + e)
        ctx.close()
    browser.close()
(out / "report.txt").write_text("\n".join(report))
print("\n".join(report))
