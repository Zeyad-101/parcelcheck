"""Capture real interactions. Only the subtitle strip is added for the recording."""
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parent
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel="chromium")
    size = {"width": 1440, "height": 1040}
    ctx = browser.new_context(viewport=size, record_video_dir=root/"captures", record_video_size=size)
    page = ctx.new_page()
    page.route("http://127.0.0.1:5687/", lambda route: route.fulfill(path=root/"desk.html", content_type="text/html; charset=utf-8"))
    page.goto("http://127.0.0.1:5687/")
    page.wait_for_selector("#list button")
    page.add_style_tag(content="""
        main { padding-block:15px 90px } #metrics { margin:12px 0 }
        .metric { padding:10px 20px } .line {padding-bottom:9px}
        .bubble { margin:8px 0 } .note { margin:10px 0 }
        #subtitle {position:fixed;bottom:0;left:0;right:0;background:#10274b;color:white;
          font: 600 23px/1.5 'Segoe UI';padding:18px 4%;border-top:4px solid #6be8c4}
        #subtitle b {color:#6be8c4;margin-right:20px}
        #list {max-height:490px}
    """)
    page.evaluate("""() => {
        const strip=document.createElement('div')
        strip.id='subtitle'
        strip.innerHTML='<b>ParcelCheck</b><span></span>'
        document.body.appendChild(strip)
    }""")
    def caption(text,ms=3200):
        page.evaluate("s=>document.querySelector('#subtitle span').textContent=s",text)
        page.wait_for_timeout(ms)
    def new_order():
        page.click("#new")
        page.wait_for_selector("#reply:visible")
    def send(text):
        page.fill("#message",text)
        page.wait_for_timeout(1600)
        page.click("#reply .primary")

    caption("Two cash-on-delivery orders, from checkout to dispatch. All events are simulated.")
    new_order()
    caption("A new cash-on-delivery order arrives. The store asks the customer to confirm.")
    caption("The customer replies in Egyptian Arabic and asks for XL.",1200)
    send("عايز اغير المقاس XL")
    page.wait_for_selector("#conversation:has-text('Revision 2')")
    caption("The size changes from L to XL. The original confirmation button expires.",4400)
    page.click("#confirm")
    page.wait_for_selector("#conversation:has-text('Booked')")
    caption("The customer approves the change. The courier accepts the booking but the receipt is delayed.",4400)
    caption("Two attempts, one booking. The courier reference appears in the decision history.",3900)
    page.screenshot(path=root/"preview.png",clip={"x":0,"y":0,"width":1440,"height":960})
    new_order()
    caption("A second customer asks to change their address. This needs an agent.",2000)
    send("Necesito cambiar mi dirección")
    page.wait_for_selector("#agent:visible")
    caption("The order is on hold. No shipment has been created.",3200)
    page.fill("#address","17 Demo Avenue, Cairo")
    page.select_option("#qty","2")
    caption("The agent checks the new address and updates the quantity to two.",3200)
    page.click("#agent button")
    page.wait_for_selector("#conversation:has-text('1300 EGP')")
    caption("The revised total is 1,300 EGP. Only the customer can release the order.",4000)
    page.click("#confirm")
    page.wait_for_selector("#conversation:has-text('Booked')")
    caption("The store can now trace each change back to the final booking.",3700)
    page.select_option("#queue","Review")
    caption("The review queue shows which orders still need a call.",4300)
    video=page.video
    ctx.close()
    video.save_as(root/"ParcelCheck.webm")
    video.delete()
    browser.close()
    print("Walkthrough saved")
