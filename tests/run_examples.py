"""Run the checker over every .docx in a folder, label scrubbed vs not by file-name prefix, write a UTF-8 report.

The report is read from the rendered #sh-analysis panel, so the harness drives
the same one flow a person does.

Usage: python -I -X utf8 run_examples.py <page.html> <folder> <report.txt> [--prefix=scrubbed]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
SCRUBBED_PREFIX = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--prefix=")), "scrubbed")
html = Path(args[0]).resolve().as_uri()
folder = Path(args[1])
report = Path(args[2])

FINDINGS_JS = """() => [...document.querySelectorAll('#sh-analysis .finding')].map(el => {
  const dot = el.querySelector('.dot');
  const sev = dot ? [...dot.classList].find(c => c !== 'dot') || '' : '';
  const ev = el.querySelector('.evid');
  return [el.getAttribute('data-id'), sev, !!el.querySelector('.heur'), ev ? el.textContent : ''];
})"""

lines = []
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    # Pin the UI language so report text is deterministic regardless of the host locale.
    ctx = browser.new_context(locale="en-US")
    for f in sorted(folder.glob("*.docx")):
        label = "SCRUBBED" if f.name.startswith(SCRUBBED_PREFIX) else "plain"
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(html)
        page.set_input_files("#sh-picker", str(f))
        res = None
        try:
            page.wait_for_selector("#sh-analysis:not(.hidden)", timeout=20000)
            res = page.evaluate(FINDINGS_JS)
        except Exception:
            pass
        lines.append(f"== [{label}] {f.name}")
        for fid, sev, heur, ev in res or []:
            lines.append(f"   {sev:5} {'H' if heur else ' '} {fid:26} {ev[:130]}")
        if res == []:
            lines.append("   (no findings)")
        if errors:
            lines.append(f"   PAGE ERRORS: {errors}")
        page.close()
    ctx.close()
    browser.close()
report.write_text("\n".join(lines), encoding="utf-8")
print("written", report, len(lines), "lines")
