"""Round-trip harness: scrub a .docx with docx-shuffler.html, then check the result with docx-detector.html.

Usage: python -I -X utf8 run_pair.py <docx-shuffler.html> <detector.html> <in_dir> <out_dir> [--options opts.json] [--only substring]
Both value options accept `--opt value` and `--opt=value`.
Prints, per file, the detector findings before and after the scrub, and writes <out_dir>/report.txt.
Exits 1 if any page error was collected or a file produced no report, 2 on bad arguments.
"""
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

USAGE = (
    "usage: run_pair.py <docx-shuffler.html> <detector.html> <in_dir> <out_dir>"
    " [--options opts.json] [--only substring]"
)


def die(message):
    print(USAGE, file=sys.stderr)
    print(message, file=sys.stderr)
    sys.exit(2)


positional = []
opts_path = None
only = None
argv = sys.argv[1:]
i = 0
while i < len(argv):
    arg = argv[i]
    if arg.startswith("--"):
        name, sep, value = arg.partition("=")
        if name not in ("--options", "--only"):
            die(f"unknown option: {arg}")
        if not sep:
            i += 1
            if i >= len(argv):
                die(f"missing value for {name}")
            value = argv[i]
        if name == "--options":
            opts_path = value
        else:
            only = value
    else:
        positional.append(arg)
    i += 1
if len(positional) != 4:
    die(f"expected 4 positional arguments, got {len(positional)}")

seditor = Path(positional[0]).resolve().as_uri()
sdetector = Path(positional[1]).resolve().as_uri()
src_dir, out_dir = Path(positional[2]), Path(positional[3])
if not src_dir.is_dir():
    die(f"input dir does not exist: {src_dir}")
files = sorted(src_dir.glob("*.docx"))
if not files:
    die(f"no .docx files in {src_dir}")
out_dir.mkdir(parents=True, exist_ok=True)

opts = json.loads(Path(opts_path).read_text(encoding="utf-8")) if opts_path else {}

FINDINGS_JS = (
    "() => (typeof lastFindings!=='undefined' && lastFindings)"
    " ? lastFindings.map(x=>[x.id,x.severity,x.heuristic,x.evidence]) : null"
)


def detect(ctx, path):
    page = ctx.new_page()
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


def scrub(ctx, src, dst):
    page = ctx.new_page()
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
failures = []
def fmt(res):
    if res is None:
        return ["   (unreadable)"]
    if not res:
        return ["   (no findings)"]
    return [f"   {sev:5} {'H' if h else ' '} {fid:26} {ev[:120]}" for fid, sev, h, ev in res]
with sync_playwright() as p:
    browser = p.chromium.launch(channel="msedge", headless=True)
    # Pin the UI language so report text is deterministic regardless of the host locale.
    ctx = browser.new_context(locale="en-US")
    for f in files:
        if only and only not in f.name:
            continue
        t_before, before, facts_before, err_before = detect(ctx, f)
        dst = out_dir / (f.stem + "-clean.docx")
        report, serr = scrub(ctx, f, dst)
        failures.extend(f"page error in {f.name}: {err}" for err in err_before)
        if report is None:
            lines.append(f"### {f.name}")
            lines.append(f"  BEFORE {t_before} ({len(before or [])})")
            lines.extend(fmt(before))
            lines.append(f"  SCRUB  could not load: {serr}")
            print(f"SKIP {f.name}: {serr}")
            failures.append(f"no report for {f.name}")
            continue
        t_after, after, facts_after, err_after = detect(ctx, dst)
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
        failures.extend(f"page error in {f.name}: {err}" for err in err_after + serr)
        print("\n".join(lines[-len(fmt(after)) - 6:]))
        print()
    ctx.close()
    browser.close()

report_path = out_dir / "report.txt"
report_path.write_text("\n".join(lines), encoding="utf-8")
print("written", report_path)
if not lines:
    print("FAIL: summary missing — no files were processed")
    sys.exit(1)
if failures:
    print("FAIL: " + "; ".join(failures))
    sys.exit(1)
