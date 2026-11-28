"""Load docx-detector.html in headless Edge, feed each .docx, print finding ids/severities.

Usage: python -I -X utf8 run_detector.py <detector.html> <file.docx> [<file.docx> ...]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

SHOT = next((a[7:] for a in sys.argv if a.startswith("--shot=")), None)
args = [a for a in sys.argv[1:] if a != "--dump" and not a.startswith("--shot=")]
DUMP = "--dump" in sys.argv
html = Path(args[0]).resolve().as_uri()
files = args[1:]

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
        # expose findings for tests by re-running the pipeline directly
        page.set_input_files("#picker", f)
        page.wait_for_function(
            "document.querySelector('#toast').textContent !== ''", timeout=15000
        )
        toast = page.inner_text("#toast")
        res = page.evaluate(
            "() => (typeof lastFindings!=='undefined' && lastFindings)"
            " ? lastFindings.map(x=>[x.id,x.severity,x.heuristic,x.evidence]) : null"
        )
        print("==", Path(f).name, "| toast:", toast)
        if res is None:
            print("   (no findings object)")
        else:
            for fid, sev, heur, ev in res:
                print(f"   {sev:5} {'H' if heur else ' '} {fid:24} {ev[:110]}")
            if not res:
                print("   (no findings)")
        if DUMP:
            rows = page.evaluate(
                "() => lastPkg.files.map(f=>[f.order,f.name,f.cdFlags,f.lhoFlags,f.lhoExtraLen,"
                "f.cdVersionMadeBy,f.lhoVersion,f.method,f.rawDate,f.rawTime])"
            )
            for r in rows:
                print("   zip", r)
            facts = page.evaluate(
                "() => ({rev: getVal(lastPkg.coreDoc,NS.cp,'revision'),"
                " mod: getVal(lastPkg.coreDoc,NS.dcterms,'modified'),"
                " app: lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'Application'):null,"
                " rsidAttrs: [...lastPkg.rsidAttrs], rsidTable: [...lastPkg.rsidTable],"
                " paraRsids: lastPkg.rsidSequence, stats: lastPkg.textStats})"
            )
            print("   facts", facts)
        if SHOT:
            page.set_viewport_size({"width": 1100, "height": 900})
            page.screenshot(path=SHOT, full_page=True)
        if errors:
            print("   PAGE ERRORS:", errors)
            failures.append(f"page errors in {Path(f).name}")
        if res is None:
            failures.append(f"no findings object for {Path(f).name}")
        page.close()
    ctx.close()
    browser.close()

if failures:
    print("FAIL: " + "; ".join(failures))
    sys.exit(1)
