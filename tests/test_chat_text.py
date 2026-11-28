"""Regression tests for the chat-leftover cleanup in the docx shuffler.

Builds a python-docx file with the strings that used to survive the cleanup
("…healthy adults []." from an unpaired [oaicite:0], "com/study)." from a
sentence cut at the dot of a URL), scrubs it headlessly and checks the text.

Usage: python -I -X utf8 test_chat_text.py <page.html> [--keep]
"""
import sys
import tempfile
from pathlib import Path

from docx import Document
from playwright.sync_api import sync_playwright

PAGE = Path(sys.argv[1]).resolve().as_uri()
KEEP = "--keep" in sys.argv

CASES = [
    ("token in brackets", [("The review covered healthy adults [oaicite:0].", {})],
     ["healthy adults."], ["[]", "oaicite"]),
    ("sentence with a URL", [("As an AI language model, I cannot open links like "
                              "https://example.com/study). The rest of the paragraph is "
                              "the author's own text.", {})],
     ["The rest of the paragraph is the author's own text."],
     ["com/study", "example.com", "as an ai", "The rest of the paragraph. com"]),
    ("sentence split across runs",
     [("As an AI language model, I cannot ", {}),
      ("check e.g. https://example.org/a.b/c?x=1. Next sentence stays.", {})],
     ["Next sentence stays."], ["check e.g.", "example.org", "as an ai"]),
    ("ordinary text with dots", [("Distance 1.5 km, e.g. on Tuesday. This sentence must "
                                  "survive untouched. See also https://ok.example/a.b.", {})],
     ["Distance 1.5 km, e.g. on Tuesday. This sentence must survive untouched."],
     []),
    ("standing alone", [("As an AI language model, I cannot verify this value.", {})],
     [], ["as an ai", "verify this value"]),
    ("token with attribute", [("contentReference[oaicite:0]{index=0} The result is stable.", {})],
     ["The result is stable."], ["index=0", "contentReference", "oaicite", "[]"]),
    ("tracking parameter", [("Reference: https://example.org/page?utm_source=chatgpt.com", {})],
     ["https://example.org/page"], ["utm_source"]),
    ("source marker", [("【4:0†source】", {})], [], ["source】", "【"]),
]


def build(path, case):
    doc = Document()
    runs = case[1]
    p = doc.add_paragraph()
    for text, _opts in runs:
        p.add_run(text)
    for i in range(3):
        doc.add_paragraph(f"Ordinary filler paragraph {i} keeps the document realistic.")
    doc.save(path)


def scrub(src, dst):
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=True)
        # Pin the UI language so report text is deterministic regardless of the host locale.
        ctx = browser.new_context(locale="en-US")
        page = ctx.new_page()
        errors = []
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.goto(PAGE)
        page.set_input_files("#sh-picker", str(src))
        page.wait_for_selector("#sh-editor:not(.hidden)", timeout=20000)
        page.click("#sh-scrubBtn")
        page.wait_for_selector("#sh-report:not(.hidden)", timeout=60000)
        with page.expect_download(timeout=60000) as dl:
            page.click("#sh-saveBtn")
        dl.value.save_as(dst)
        ctx.close()
        browser.close()
    if errors:
        raise RuntimeError("page errors: " + "; ".join(errors))


def main():
    tmp = Path(tempfile.mkdtemp(prefix="chatclean-"))
    failures = 0
    try:
        for label, _, must, forbidden in CASES:
            src, dst = tmp / "in.docx", tmp / "out.docx"
            build(src, (label, _, must, forbidden))
            scrub(src, dst)
            text = "\n".join(p.text for p in Document(dst).paragraphs)
            problems = []
            for needle in must:
                if needle not in text:
                    problems.append(f"missing {needle!r}")
            for needle in forbidden:
                if needle.lower() in text.lower():
                    problems.append(f"leftover {needle!r}")
            if "as an ai" in text.lower():
                problems.append("leftover AI boilerplate")
            status = "PASS" if not problems else "FAIL"
            print(f"{status}  {label}")
            print(f"      text: {text.splitlines()[0] if text.splitlines() else '(empty)'!r}")
            if problems:
                failures += 1
                for p in problems:
                    print("      -", p)
                print("      full text:", repr(text))
        print(f"\n{len(CASES) - failures}/{len(CASES)} cases passed")
    finally:
        if not KEEP:
            for f in tmp.glob("*"):
                f.unlink()
            tmp.rmdir()
        else:
            print("kept:", tmp)
    return 1 if failures else 0


sys.exit(main())
