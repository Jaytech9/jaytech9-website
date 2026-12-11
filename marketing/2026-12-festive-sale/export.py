"""Export the festive flyer to PNG (post, story) and PDF (A4 print).

Usage:  pip install playwright && python -m playwright install chromium
        python export.py            # writes into exports/
"""
import asyncio
import pathlib

from playwright.async_api import async_playwright

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "exports"
URL = (HERE / "flyer.html").as_uri()


async def main() -> None:
    OUT.mkdir(exist_ok=True)
    async with async_playwright() as p:
        browser = await p.chromium.launch()
        for size, (w, h), name in [
            ("post", (1080, 1350), "jaytech9-festive-sale-post-1080x1350.png"),
            ("story", (1080, 1920), "jaytech9-festive-sale-story-1080x1920.png"),
        ]:
            page = await browser.new_page(viewport={"width": w, "height": h}, device_scale_factor=2)
            await page.goto(f"{URL}?size={size}")
            await page.wait_for_selector("body[data-ready]")
            await page.evaluate("document.fonts.ready")
            await page.locator("#flyer").screenshot(path=str(OUT / name))
            await page.close()
        page = await browser.new_page()
        await page.goto(f"{URL}?size=a4")
        await page.wait_for_selector("body[data-ready]")
        await page.evaluate("document.fonts.ready")
        await page.add_style_tag(content="@page{size:A4;margin:0} html,body{background:none}")
        await page.pdf(path=str(OUT / "jaytech9-festive-sale-A4-print.pdf"), format="A4", print_background=True,
                       margin={"top": "0", "right": "0", "bottom": "0", "left": "0"})
        await browser.close()
    print("Exported to", OUT)


asyncio.run(main())
