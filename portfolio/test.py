from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chromium")
    for width in (1360, 390):
        page = browser.new_page(viewport={"width": width, "height": 920})
        errors = []
        page.on("pageerror", lambda error: errors.append(error))
        page.on("request", lambda request: errors.append(request.url) if request.url.startswith("http") else None)
        page.goto((root / "dist/index.html").as_uri())
        page.set_default_timeout(3000)
        def check():
            assert page.evaluate("document.body.scrollWidth<=innerWidth")
            assert not errors, errors
        def click(action):
            page.locator(f'[data-action="{action}"]:visible').click()
            check()
        check()
        if width == 1360:
            page.screenshot(path=root / "portfolio/preview.png", full_page=True)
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
        assert page.locator('#list button').count() == 50
        check()
        print(width, "portfolio checks passed")
    browser.close()
