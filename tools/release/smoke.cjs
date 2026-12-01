const puppeteer = require("puppeteer-core");
(async () => {
  const file = process.argv[2]; const shot = process.argv[3];
  const browser = await puppeteer.launch({ executablePath: "/usr/bin/google-chrome", headless: "new", args: ["--no-sandbox", "--allow-file-access-from-files"] });
  const page = await browser.newPage(); await page.setViewport({ width: 1500, height: 950 });
  const errors = []; page.on("pageerror", (e) => errors.push("pageerror: " + String(e.message).slice(0, 200))); page.on("console", (m) => m.type() === "error" && errors.push("console: " + m.text().slice(0, 200)));
  const t0 = Date.now(); await page.goto("file://" + file, { waitUntil: "load" }); await new Promise((r) => setTimeout(r, 1500));
  const boot = Date.now() - t0;
  const text = async () => (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, " ");
  console.log("boot ms", boot, "| first screen:", (await text()).slice(0, 160));
  await page.screenshot({ path: shot + "-1.png" });
  const clickText = async (re) => page.evaluate((src) => { const r = new RegExp(src, "i"); const b = [...document.querySelectorAll("button")].find((x) => r.test(x.innerText) && !x.disabled); if (b) { b.click(); return b.innerText.slice(0, 60); } return null; }, re.source);
  console.log("age:", await clickText(/18 or older/)); await new Promise((r) => setTimeout(r, 400));
  console.log("after age:", (await text()).slice(0, 200));
  await page.screenshot({ path: shot + "-2.png" });
  // through the new-game dialogs: press whatever primary button there is until the game menu appears
  for (let i = 0; i < 8; i++) { const hasMenu = await page.evaluate(() => !!document.querySelector(".menu2")); const over = await page.evaluate(() => !!document.querySelector(".overlay")); if (hasMenu && !over) break; const c = await page.evaluate(() => { const o = document.querySelector(".overlay") || document.body; const b = [...o.querySelectorAll("button.primary, .dialog-actions button, .hero-card button, button")].filter((x) => !x.disabled); const p = b.find((x) => x.classList.contains("primary")) || b[0]; if (p) { p.click(); return p.innerText.slice(0, 50); } return null; }); console.log(" setup click:", c); await new Promise((r) => setTimeout(r, 500)); }
  await page.screenshot({ path: shot + "-3.png" });
  // play: press the first enabled button of the action column, many times
  const t1 = Date.now(); let moves = 0;
  for (let i = 0; i < 250; i++) {
    const ok = await page.evaluate((i) => { if (document.querySelector(".overlay")) { const b = [...document.querySelectorAll(".overlay button")].filter((x) => !x.disabled); const p = b[b.length - 1]; p && p.click(); return "overlay"; } const b = [...document.querySelectorAll(".menu2 button, .rgrid button")].filter((x) => !x.disabled); if (!b.length) return null; b[(i * 7) % b.length].click(); return "ok"; }, i);
    if (!ok) { console.log("nothing to press at", i); break; } moves++; await new Promise((r) => setTimeout(r, 15));
  }
  console.log("moves", moves, "ms per move", Math.round((Date.now() - t1) / Math.max(1, moves)));
  await page.screenshot({ path: shot + "-4.png" });
  const top = await page.evaluate(() => (document.querySelector("header")?.innerText ?? "").replace(/\s+/g, " ").slice(0, 300));
  console.log("header:", top); console.log("crash screen:", /The game crashed/.test(await text()));
  console.log("errors:", errors.length, errors.slice(0, 4).join(" || "));
  await browser.close();
})().catch((e) => { console.log("DRIVER FAILED", e.message); process.exit(1); });
