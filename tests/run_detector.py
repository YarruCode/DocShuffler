"""Load the built page, feed each .docx through the shared picker, print the analysis findings.

The report is read from the rendered #sh-analysis panel, not a test-only global,
so the harness sees exactly what a person sees.

Usage: python -I -X utf8 run_detector.py <page.html> <file.docx> [<file.docx> ...] [--shot=out.png]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SHOT = next((a[7:] for a in sys.argv if a.startswith("--shot=")), None)
args = [a for a in sys.argv[1:] if not a.startswith("--shot=")]
html = Path(args[0]).resolve().as_uri()
files = args[1:]

FINDINGS_JS = """() => [...document.querySelectorAll('#sh-analysis .finding')].map(el => {
  const dot = el.querySelector('.dot');
  const sev = dot ? [...dot.classList].find(c => c !== 'dot') || '' : '';
  const ev = el.querySelector('.evid');
  return [el.getAttribute('data-id'), sev, !!el.querySelector('.heur'), ev ? ev.textContent : ''];
})"""

with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    # Pin the UI language so report text is deterministic regardless of the host locale.
    ctx = browser.new_context(locale="en-US")
    failures = []
    for f in files:
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(html)
        page.set_input_files("#sh-picker", f)
        try:
            page.wait_for_selector("#sh-analysis:not(.hidden)", timeout=15000)
        except Exception:
            res = None
        else:
            res = page.evaluate(FINDINGS_JS)
        print("==", Path(f).name)
        if res is None:
            print("   (no analysis panel)")
        else:
            for fid, sev, heur, ev in res:
                print(f"   {sev:5} {'H' if heur else ' '} {fid:24} {ev[:110]}")
            if not res:
                print("   (no findings)")
        if SHOT:
            page.set_viewport_size({"width": 1100, "height": 900})
            page.screenshot(path=SHOT, full_page=True)
        if errors:
            print("   PAGE ERRORS:", errors)
            failures.append(f"page errors in {Path(f).name}")
        if res is None:
            failures.append(f"no analysis for {Path(f).name}")
        page.close()
    ctx.close()
    browser.close()

if failures:
    print("FAIL: " + "; ".join(failures))
    sys.exit(1)
