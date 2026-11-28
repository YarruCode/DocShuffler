"""Run docx-detector.html over every .docx in a folder, label scrubbed vs not by file-name prefix, write a UTF-8 report.

Usage: python -I -X utf8 run_examples.py <detector.html> <folder> <report.txt> [--dump] [--prefix=scrubbed]
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
SCRUBBED_PREFIX = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--prefix=")), "scrubbed")
html = Path(args[0]).resolve().as_uri()
folder = Path(args[1])
report = Path(args[2])
dump = "--dump" in sys.argv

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
        page.set_input_files("#picker", str(f))
        page.wait_for_function("document.querySelector('#toast').textContent !== ''", timeout=20000)
        res = page.evaluate(
            "() => (typeof lastFindings!=='undefined' && lastFindings)"
            " ? lastFindings.map(x=>[x.id,x.severity,x.heuristic,x.evidence]) : null"
        )
        lines.append(f"== [{label}] {f.name} | {page.inner_text('#toast')}")
        for fid, sev, heur, ev in res or []:
            lines.append(f"   {sev:5} {'H' if heur else ' '} {fid:26} {ev[:130]}")
        if res == []:
            lines.append("   (no findings)")
        if dump and res is not None:
            rows = page.evaluate(
                "() => lastPkg.files.map(f=>[f.order,f.name,f.cdFlags,f.lhoExtraLen,f.cdVersionMadeBy,f.method,f.rawDate,f.rawTime])"
            )
            for r in rows:
                lines.append(f"   zip {r}")
            facts = page.evaluate(
                "() => ({rev:getVal(lastPkg.coreDoc,NS.cp,'revision'),cre:getVal(lastPkg.coreDoc,NS.dcterms,'created'),"
                "mod:getVal(lastPkg.coreDoc,NS.dcterms,'modified'),lmb:getVal(lastPkg.coreDoc,NS.cp,'lastModifiedBy'),"
                "app:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'Application'):null,"
                "ver:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'AppVersion'):null,"
                "tt:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'TotalTime'):null,"
                "rsidAttrs:lastPkg.rsidAttrs.size,rsidTable:lastPkg.rsidTable.size,paraRsid:lastPkg.rsidSequence.length,"
                "paras:lastPkg.paraCount,runMarks:lastPkg.runMarks,rsidDoc:lastPkg.rsidDoc.size})"
            )
            lines.append(f"   facts {facts}")
        if errors:
            lines.append(f"   PAGE ERRORS: {errors}")
        page.close()
    ctx.close()
    browser.close()
report.write_text("\n".join(lines), encoding="utf-8")
print("written", report, len(lines), "lines")
