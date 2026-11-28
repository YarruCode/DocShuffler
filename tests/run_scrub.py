"""Drive the editor section of the built page headlessly: load a .docx, press 'Scrub', save the result.

Usage: python -I -X utf8 run_scrub.py <page.html> <in.docx> <out.docx> [--recluster]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
recluster = "--recluster" in sys.argv
html, src, dst = Path(args[0]).resolve().as_uri(), args[1], args[2]

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    # Pin the UI language so report text is deterministic regardless of the host locale.
    ctx = browser.new_context(locale="en-US")
    page = ctx.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(html)
    page.set_input_files("#sh-picker", src)
    page.wait_for_selector("#sh-editor:not(.hidden)", timeout=15000)
    if recluster:
        page.check("#sh-optRecluster")
    page.click("#sh-scrubBtn")
    page.wait_for_selector("#sh-report:not(.hidden)", timeout=30000)
    print("report:", page.inner_text("#sh-report").replace("\n", " | ")[:400])
    with page.expect_download(timeout=30000) as dl:
        page.click("#sh-saveBtn")
    dl.value.save_as(dst)
    print("saved", dst, "errors:", errors)
    ctx.close()
    browser.close()

missing = not Path(dst).exists()
if errors or missing:
    print(f"FAIL: {len(errors)} page error(s), result missing={missing}")
    sys.exit(1)
