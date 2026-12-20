from pathlib import Path
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chromium')
    for width in [1360,390]:
        page=browser.new_page(viewport={"width":width,"height":950})
        errors=[]
        page.on("pageerror",lambda error:errors.append(error))
        page.goto(Path("index.html").resolve().as_uri())
        assert not errors,errors
        assert page.locator('#list button').count()==50
        assert page.evaluate('document.body.scrollWidth<=innerWidth')
        assert 'SIM-1042' in page.inner_text('#log')
        if width>1000: page.screenshot(path='preview.png',full_page=True)
        page.select_option('#queue','Review')
        assert page.locator('#list button').count()==8
        page.fill('#search','1044')
        assert 'Incomplete address' in page.inner_text('#log')
        page.select_option('#market','IN')
        assert 'No matching' in page.inner_text('#chat')
        page.fill('#search','')
        page.locator('#list button').first.click()
        assert 'Aarav' in page.inner_text('#chat')
        assert not errors,errors
        print(width,'passed')
    browser.close()