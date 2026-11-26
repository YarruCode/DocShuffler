"""Round-trip harness: scrub a .docx with docx-shuffler.html, then check the result with docx-detector.html.

Usage: python -I -X utf8 run_pair.py <docx-shuffler.html> <detector.html> <in_dir> <out_dir> [--options opts.json] [--only substring]
Prints, per file, the detector findings before and after the scrub, and writes <out_dir>/report.txt.
"""
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

args = [a for a in sys.argv[1:] if not a.startswith("--")]
opts_path = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--options=")), None)
only = next((a.split("=", 1)[1] for a in sys.argv if a.startswith("--only=")), None)
seditor = Path(args[0]).resolve().as_uri()
sdetector = Path(args[1]).resolve().as_uri()
src_dir, out_dir = Path(args[2]), Path(args[3])
out_dir.mkdir(parents=True, exist_ok=True)

opts = json.loads(Path(opts_path).read_text(encoding="utf-8")) if opts_path else {}

FINDINGS_JS = (
    "() => (typeof lastFindings!=='undefined' && lastFindings)"
    " ? lastFindings.map(x=>[x.id,x.severity,x.heuristic,x.evidence]) : null"
)


def detect(browser, path):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(sdetector)
    page.set_input_files("#picker", str(path))
    page.wait_for_function("document.querySelector('#toast').textContent !== ''", timeout=20000)
    toast = page.inner_text("#toast")
    res = page.evaluate(FINDINGS_JS)
    facts = None
    if res is not None:
        try:
            facts = page.evaluate(
                "() => ({rev:getVal(lastPkg.coreDoc,NS.cp,'revision'),"
                "app:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'Application'):null,"
                "ver:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'AppVersion'):null,"
                "tt:lastPkg.appDoc?getVal(lastPkg.appDoc,NS.ep,'TotalTime'):null,"
                "rsidAttrs:lastPkg.rsidAttrs.size,rsidTable:lastPkg.rsidTable.size,"
                "paraRsid:lastPkg.rsidSequence.length,paras:lastPkg.paraCount,"
                "runMarks:lastPkg.runMarks,year:lastPkg.files.length})"
            )
        except Exception:
            pass
    page.close()
    return toast, res, facts, errors


def scrub(browser, src, dst):
    page = browser.new_page()
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.goto(seditor)
    page.set_input_files("#picker", str(src))
    try:
        page.wait_for_selector("#editor:not(.hidden)", timeout=20000)
    except Exception:
        toast = ""
        try:
            toast = page.inner_text("#toast")
        except Exception:
            pass
        page.close()
        return None, errors + ["could not load: " + toast]
    for key, val in opts.items():
        if isinstance(val, bool):
            page.set_checked(key, val)
        elif isinstance(val, (int, float)):
            page.fill(key, str(val))
        else:
            page.select_option(key, str(val))
    page.click("#scrubBtn")
    page.wait_for_selector("#report:not(.hidden)", timeout=60000)
    report = page.inner_text("#report").replace("\n", " | ")[:500]
    with page.expect_download(timeout=60000) as dl:
        page.click("#saveBtn")
    dl.value.save_as(dst)
    page.close()
    return report, errors


lines = []
def fmt(res):
    if res is None:
        return ["   (unreadable)"]
    if not res:
        return ["   (no findings)"]
    return [f"   {sev:5} {'H' if h else ' '} {fid:26} {ev[:120]}" for fid, sev, h, ev in res]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    for f in sorted(src_dir.glob("*.docx")):
        if only and only not in f.name:
            continue
        t_before, before, facts_before, err_before = detect(browser, f)
        dst = out_dir / (f.stem + "-clean.docx")
        report, serr = scrub(browser, f, dst)
        if report is None:
            lines.append(f"### {f.name}")
            lines.append(f"  BEFORE {t_before} ({len(before or [])})")
            lines.extend(fmt(before))
            lines.append(f"  SCRUB  could not load: {serr}")
            print(f"SKIP {f.name}: {serr}")
            continue
        t_after, after, facts_after, err_after = detect(browser, dst)
        lines.append(f"### {f.name}")
        lines.append(f"  BEFORE {t_before} ({len(before or [])})")
        lines.extend(fmt(before))
        lines.append(f"  SCRUB  {report}")
        lines.append(f"  AFTER  {t_after} ({len(after or [])})")
        lines.extend(fmt(after))
        if facts_before or facts_after:
            lines.append(f"  facts before {facts_before}")
            lines.append(f"  facts after  {facts_after}")
        if err_before or err_after or serr:
            lines.append(f"  ERRORS scrub={serr} before={err_before} after={err_after}")
        print("\n".join(lines[-len(fmt(after)) - 6:]))
        print()
    browser.close()

report_path = out_dir / "report.txt"
report_path.write_text("\n".join(lines), encoding="utf-8")
print("written", report_path)
