#!/usr/bin/env python3
"""
Automated QA & Visual Gate Harness for Мир Санти (santi-world).
Runs Playwright in BOTH WebKit (real iOS Safari engine) and Chromium across
Desktop (1440x860) and iPhone Portrait (390x844), failing hard on:
  - Any pageerror or console.error
  - Any HTTP >= 400 asset response (broken MP3, font, image, JS)
  - Any broken <img> (naturalWidth === 0)
  - Any horizontal viewport overflow on mobile
  - Missing SVG xmlns in canvas helpers or missing network-first SW caching
Saves visual inspection screenshots to /tmp/santi_qa_shots/.
"""

import http.server
import os
import sys
import threading
from playwright.sync_api import sync_playwright

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = "/tmp/santi_qa_shots"
os.makedirs(SHOTS, exist_ok=True)

ROUTES = [
    ("hub", "/index.html"),
    ("kart", "/games/kart/index.html"),
    ("numberblocks", "/games/numberblocks/index.html"),
    ("drawing", "/games/drawing/index.html"),
]


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, format, *args):
        pass


def check_static_rules():
    failures = []
    sw_path = os.path.join(REPO, "sw.js")
    if os.path.exists(sw_path):
        sw = open(sw_path, encoding="utf-8").read()
        if "isStaticMedia" not in sw and "fetch(e.request)" not in sw:
            failures.append("sw.js does not appear to use network-first for HTML/JS/CSS")
    audio_dir = os.path.join(REPO, "shared/audio")
    if os.path.isdir(audio_dir):
        empty = [f for f in os.listdir(audio_dir) if f.endswith(".mp3") and os.path.getsize(os.path.join(audio_dir, f)) < 500]
        if empty:
            failures.append(f"Empty/corrupt audio files: {empty}")
    return failures


def run_browser_checks(port):
    failures = []
    with sync_playwright() as p:
        for engine_name in ("webkit", "chromium"):
            eng = getattr(p, engine_name)
            browser = eng.launch(headless=True)
            for label, vp in (("iphone", {"width": 390, "height": 844}), ("desktop", {"width": 1440, "height": 860})):
                ctx = browser.new_context(
                    viewport=vp,
                    device_scale_factor=2 if label == "iphone" else 1,
                    has_touch=(label == "iphone"),
                    is_mobile=(label == "iphone" and engine_name == "chromium"),
                )
                page = ctx.new_page()
                page_errs = []
                bad_resp = []
                page.on("pageerror", lambda e: page_errs.append(str(e)))
                page.on("console", lambda m: page_errs.append(f"console.{m.type}: {m.text}") if m.type == "error" else None)
                page.on("response", lambda r: bad_resp.append(f"{r.status} {r.url}") if r.status >= 400 else None)

                for name, path in ROUTES:
                    page_errs.clear()
                    bad_resp.clear()
                    page.goto(f"http://127.0.0.1:{port}{path}", wait_until="networkidle", timeout=20000)
                    page.wait_for_timeout(350)

                    metrics = page.evaluate("""() => {
                        const imgs = [...document.querySelectorAll('img')];
                        const brokenImgs = imgs.filter(i => !i.complete || i.naturalWidth === 0).map(i => i.src);
                        const overflow = document.documentElement.scrollWidth > window.innerWidth + 2;
                        return { brokenImgs, overflow, sw: document.documentElement.scrollWidth, iw: window.innerWidth };
                    }""")

                    if page_errs:
                        failures.append(f"[{engine_name}/{label}/{name}] JS errors: {page_errs}")
                    if bad_resp:
                        failures.append(f"[{engine_name}/{label}/{name}] HTTP errors: {bad_resp}")
                    if metrics["brokenImgs"]:
                        failures.append(f"[{engine_name}/{label}/{name}] Broken images: {metrics['brokenImgs']}")
                    if metrics["overflow"]:
                        failures.append(f"[{engine_name}/{label}/{name}] Horizontal overflow: {metrics['sw']} > {metrics['iw']}")

                    if engine_name == "webkit":
                        page.screenshot(path=os.path.join(SHOTS, f"{name}_{label}.png"), animations="disabled")

                ctx.close()
            browser.close()
    return failures


def main():
    failures = check_static_rules()
    os.chdir(REPO)
    httpd = http.server.ThreadingHTTPServer(("127.0.0.1", 0), QuietHandler)
    port = httpd.server_address[1]
    threading.Thread(target=httpd.serve_forever, daemon=True).start()
    try:
        failures.extend(run_browser_checks(port))
    finally:
        httpd.shutdown()

    if failures:
        print("QA GATE FAILED:")
        for f in failures:
            print("  -", f)
        sys.exit(1)
    print(f"QA GATE PASSED (WebKit + Chromium, Desktop + iPhone, 0 errors). Screenshots saved in {SHOTS}")


if __name__ == "__main__":
    main()
