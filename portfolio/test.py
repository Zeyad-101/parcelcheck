import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except (BrokenPipeError, ConnectionResetError):
            # Closing the video stops the download early.
            if not self.path.endswith(".webm"):
                raise

    def log_message(self, *args):
        pass

if len(sys.argv) > 1:
    base = sys.argv[1].rstrip("/") + "/"
else:
    server = ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=str(root / "dist")))
    Thread(target=server.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{server.server_port}/"

with sync_playwright() as p:
    browser = p.chromium.launch(channel="chromium")
    for width in (1360, 390):
        page = browser.new_page(viewport={"width": width, "height": 920})
        errors = []
        page.on("pageerror", lambda error: errors.append(error))
        page.on("request", lambda request: errors.append(request.url) if request.url.startswith("http") and not request.url.startswith(base) else None)
        page.set_default_timeout(15000)
        page.goto(base + "portfolio/")
        page.wait_for_url(base)
        page.wait_for_function('document.images.length===3 && [...document.images].every(i=>i.naturalWidth>0)')
        def check():
            assert page.evaluate("document.body.scrollWidth<=innerWidth")
            assert not errors, errors
        def click(action):
            page.locator(f'[data-action="{action}"]:visible').click()
            check()
        check()
        page.get_by_text("Try the live demo").click()
        page.wait_for_url(base + "demo/")
        check()
        click("edit")
        assert "XL" in page.inner_text("#product")
        click("stale")
        assert "Previous confirmation declined" in page.inner_text("#timeline")
        assert "Pending" in page.inner_text("#status")
        click("confirm")
        assert "Booked" in page.inner_text("#status")
        click("duplicate")
        assert "1 booking" in page.inner_text("#count")
        click("address")
        click("confirm")
        assert "Review" in page.inner_text("#status")
        click("fix")
        assert "Pending" in page.inner_text("#status")
        click("confirm")
        assert "Booked" in page.inner_text("#status")
        click("silence")
        click("remind")
        click("escalate")
        assert "Added to the call queue" in page.inner_text("#timeline")
        click("reset")
        assert "Pending" in page.inner_text("#status")
        click("size")
        click("cancel")
        assert "Cancelled" in page.inner_text("#status")
        click("video")
        page.wait_for_function("document.querySelector('video').readyState >= 1")
        page.keyboard.press("Escape")
        page.get_by_role("link", name="50-order report").click()
        page.locator('#list button').first.wait_for()
        assert page.locator('#list button').count() == 50
        check()
        page.get_by_text("Back to orders").click()
        page.wait_for_url(base + "demo/")
        page.get_by_text("Back to portfolio").click()
        page.wait_for_url(base)
        frame = page.frame_locator('iframe')
        page.get_by_text("View order report").click()
        frame.locator('#list button').first.wait_for()
        assert frame.locator('#list button').count()==50
        page.get_by_text("Back to portfolio").click()
        check()
        assert not page.locator('dialog').is_visible()
        print(width, base, "portfolio, redirect, screenshots, demo and report passed")
        page.close()
    browser.close()
if len(sys.argv) == 1:
    server.shutdown()
    server.server_close()
