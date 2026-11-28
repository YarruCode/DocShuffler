"""Round-trip harness: drop a .docx on the built page, read the checker's report,
scrub it in the same view, read the report again after cleaning, then save.

One page, one flow: the analysis panel (#sh-analysis) shows the findings before
the scrub, the after block (#sh-after) shows them for the packed result, and
both are read from the rendered DOM — no test-only globals.

Usage: python -I -X utf8 run_pair.py <page.html> <in_dir> <out_dir> [--options opts.json] [--only substring]
Both value options accept `--opt value` and `--opt=value`.
Prints, per file, the detector findings before and after the scrub, and writes <out_dir>/report.txt.
Exits 1 if any page error was collected or a file produced no report, 2 on bad arguments.
"""
import sys
import json
from pathlib import Path
from playwright.sync_api import sync_playwright

USAGE = (
    "usage: run_pair.py <page.html> <in_dir> <out_dir>"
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
if len(positional) != 3:
    die(f"expected 3 positional arguments, got {len(positional)}")

PAGE = Path(positional[0]).resolve().as_uri()
src_dir, out_dir = Path(positional[1]), Path(positional[2])
if not src_dir.is_dir():
    die(f"input dir does not exist: {src_dir}")
files = sorted(src_dir.glob("*.docx"))
if not files:
    die(f"no .docx files in {src_dir}")
out_dir.mkdir(parents=True, exist_ok=True)

opts = json.loads(Path(opts_path).read_text(encoding="utf-8")) if opts_path else {}

# Read the findings a panel renders: id from data-id, severity from the dot.
FINDINGS_JS = """(sel) => [...document.querySelectorAll(sel + ' .finding')].map(el => {
  const dot = el.querySelector('.dot');
  const sev = dot ? [...dot.classList].find(c => c !== 'dot') || '' : '';
  const ev = el.querySelector('.evid');
  return [el.getAttribute('data-id'), sev, !!el.querySelector('.heur'), ev ? ev.textContent : ''];
})"""

# Collected on the single page; each run slices the part it caused.
errors = []


def detect(page, path):
    start = len(errors)
    page.set_input_files("#sh-picker", str(path))
    try:
        page.wait_for_selector("#sh-analysis:not(.hidden)", timeout=20000)
        res = page.evaluate(FINDINGS_JS, "#sh-analysis")
    except Exception:
        toast = ""
        try:
            toast = page.inner_text("#sh-toast")
        except Exception:
            pass
        return None, errors[start:] + ["could not load: " + toast]
    return res, errors[start:]


def scrub(page, dst):
    start = len(errors)
    for key, val in opts.items():
        if isinstance(val, bool):
            page.set_checked(key, val)
        elif isinstance(val, (int, float)):
            page.fill(key, str(val))
        else:
            page.select_option(key, str(val))
    page.click("#sh-scrubBtn")
    try:
        page.wait_for_selector("#sh-report:not(.hidden)", timeout=60000)
        page.wait_for_selector("#sh-after:not(.hidden)", timeout=60000)
        report = page.inner_text("#sh-report").replace("\n", " | ")[:500]
        after = page.evaluate(FINDINGS_JS, "#sh-after")
    except Exception:
        try:
            serr = page.inner_text("#sh-toast")
        except Exception:
            serr = "scrub timed out"
        return None, None, errors[start:] + [serr]
    with page.expect_download(timeout=60000) as dl:
        page.click("#sh-saveBtn")
    dl.value.save_as(dst)
    return report, after, errors[start:]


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
    page = ctx.new_page()
    page.on("pageerror", lambda e: errors.append(str(e)))
    for f in files:
        if only and only not in f.name:
            continue
        page.goto(PAGE)
        before, err_before = detect(page, f)
        dst = out_dir / (f.stem + "-clean.docx")
        report, after, serr = scrub(page, dst)
        failures.extend(f"page error in {f.name}: {err}" for err in err_before)
        if report is None:
            lines.append(f"### {f.name}")
            lines.append(f"  BEFORE ({len(before or [])})")
            lines.extend(fmt(before))
            lines.append(f"  SCRUB  could not load: {serr}")
            print(f"SKIP {f.name}: {serr}")
            failures.append(f"no report for {f.name}")
            continue
        lines.append(f"### {f.name}")
        lines.append(f"  BEFORE ({len(before or [])})")
        lines.extend(fmt(before))
        lines.append(f"  SCRUB  {report}")
        lines.append(f"  AFTER  ({len(after or [])})")
        lines.extend(fmt(after))
        if err_before or serr:
            lines.append(f"  ERRORS before={err_before} scrub={serr}")
        failures.extend(f"page error in {f.name}: {err}" for err in err_before + serr)
        print("\n".join(lines[-len(fmt(after)) - 6:]))
        print()
    page.close()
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
