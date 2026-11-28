"""Drive docx-shuffler.html's scrubber headlessly: load a .docx, press 'Scrub', save the result.

Usage: python -I -X utf8 run_scrub.py <docx-shuffler.html> <in.docx> <out.docx> [--recluster]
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
    page.set_input_files("#picker", src)
    page.wait_for_selector("#editor:not(.hidden)", timeout=15000)
    if recluster:
        page.check("#optRecluster")
    page.click("#scrubBtn")
    page.wait_for_selector("#report:not(.hidden)", timeout=30000)
    print("report:", page.inner_text("#report").replace("\n", " | ")[:400])
    with page.expect_download(timeout=30000) as dl:
        page.click("#saveBtn")
    dl.value.save_as(dst)
    print("saved", dst, "errors:", errors)
    ctx.close()
    browser.close()

missing = not Path(dst).exists()
if errors or missing:
    print(f"FAIL: {len(errors)} page error(s), result missing={missing}")
    sys.exit(1)
