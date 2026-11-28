"""Regression tests for broken and foreign files on the built page.

The fixtures are made here from scratch (zipfile), so the suite never depends
on the gitignored examples/ folder: a minimal valid .docx plus corrupted,
encrypted, legacy, RTF, empty and PNG bytes. Each case pins the UI language and
matches a few stable English words, so a changed message fails loudly.

Usage: python -I -X utf8 test_edges.py <page.html>
"""
import shutil
import re
import struct
import sys
import tempfile
import zipfile
from pathlib import Path

from playwright.sync_api import sync_playwright

PAGE = Path(sys.argv[1]).resolve().as_uri()

CONTENT_TYPES = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
<Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/>
</Types>
"""
ROOT_RELS = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
<Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/>
</Relationships>
"""
DOCUMENT = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Hello</w:t></w:r></w:p></w:body></w:document>
"""
CORE = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>Edge fixture</dc:title><dc:creator>Fixture</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">2024-01-02T03:04:05Z</dcterms:created>
<dcterms:modified xsi:type="dcterms:W3CDTF">2024-01-02T03:04:05Z</dcterms:modified>
</cp:coreProperties>
"""
APP = """<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Office Word</Application><AppVersion>16.0000</AppVersion><Pages>1</Pages><Words>1</Words><Characters>5</Characters></Properties>
"""
OLE_HEADER = bytes.fromhex("D0CF11E0A1B11AE1")


def build_fixtures(tmp):
    good = tmp / "valid.docx"
    with zipfile.ZipFile(good, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("[Content_Types].xml", CONTENT_TYPES)
        z.writestr("_rels/.rels", ROOT_RELS)
        z.writestr("word/document.xml", DOCUMENT)
        z.writestr("docProps/core.xml", CORE)
        z.writestr("docProps/app.xml", APP)

    corrupt = tmp / "corrupt.docx"
    data = bytearray(good.read_bytes())
    eocd = data.rfind(b"PK\x05\x06")
    assert eocd != -1, "fixture has no end-of-central-directory record"
    cd = struct.unpack_from("<I", data, eocd + 16)[0]
    assert data[cd:cd + 4] == b"PK\x01\x02", "fixture has no central directory"
    struct.pack_into("<I", data, cd + 16, 0xDEADBEEF)
    corrupt.write_bytes(bytes(data))

    # Same valid package, but one entry's local header flags disagree with the
    # central directory (a repacker that rebuilt only the index leaves this).
    mismatch = tmp / "header-mismatch.docx"
    data = bytearray(good.read_bytes())
    with zipfile.ZipFile(good) as z:
        info = z.infolist()[0]
    assert data[info.header_offset:info.header_offset + 4] == b"PK\x03\x04", \
        "fixture has no local file header"
    struct.pack_into("<H", data, info.header_offset + 6, info.flag_bits ^ 0x0002)
    mismatch.write_bytes(bytes(data))

    (tmp / "encrypted.docx").write_bytes(
        OLE_HEADER + "EncryptedPackage".encode("utf-16-le") + b"\x00" * 512
    )
    (tmp / "legacy.docx").write_bytes(OLE_HEADER + b"\x00" * 512)
    (tmp / "rtf.docx").write_bytes(b"{\\rtf1\\ansi test}")
    (tmp / "empty.docx").write_bytes(b"")
    (tmp / "image.docx").write_bytes(b"\x89PNG\r\n\x1a\n" + b"\x00" * 32)
    return tmp


def open_page(browser, uri):
    ctx = browser.new_context(locale="en-US")
    page_errors = []
    page = ctx.new_page()
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.goto(uri, wait_until="load")
    page.evaluate("() => I18N.setLang('en')")
    return ctx, page, page_errors


def wait_error_toast(page, prefix):
    page.wait_for_function(
        """(p) => {
          const t = document.querySelector('#' + p + '-toast');
          return t.classList.contains('err') && t.textContent.trim().length > 0;
        }""",
        arg=prefix,
        timeout=20000,
    )
    return page.evaluate(
        """(p) => ({
          msg: document.querySelector('#' + p + '-toast').textContent.trim(),
          cls: document.querySelector('#' + p + '-toast').className,
          editorHidden: document.querySelector('#' + p + '-editor')
            ? document.querySelector('#' + p + '-editor').classList.contains('hidden') : null,
          fileInfo: document.querySelector('#' + p + '-fileInfo').textContent.trim(),
        })""",
        prefix,
    )


def read_analysis(page):
    page.wait_for_selector("#sh-analysis:not(.hidden)", timeout=20000)
    return page.evaluate(
        """() => [...document.querySelectorAll('#sh-analysis .finding')].map(el => {
          const dot = el.querySelector('.dot');
          return [el.getAttribute('data-id'), dot ? [...dot.classList].find(c => c !== 'dot') : ''];
        })"""
    )


def record(label, observed, problems):
    status = "PASS" if not problems else "FAIL"
    print(f"{status}  {label}")
    print(f"      {observed}")
    for p in problems:
        print("      -", p)
    return not problems


ENGINE_STRINGS = ["DataView", "typed array", "undefined"]


def shuffler_error(browser, path):
    ctx, page, errors = open_page(browser, PAGE)
    try:
        page.set_input_files("#sh-picker", str(path))
        return wait_error_toast(page, "sh"), errors
    finally:
        ctx.close()


def main():
    tmp = Path(tempfile.mkdtemp(prefix="docx-edges-"))
    ok = []
    try:
        build_fixtures(tmp)
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel="msedge", headless=True)
            try:
                out, errors = shuffler_error(browser, tmp / "corrupt.docx")
                p = []
                if not ("corrupt" in out["msg"].lower() or "damaged" in out["msg"].lower()):
                    p.append("message does not say corrupt/damaged")
                if not out["editorHidden"]:
                    p.append("editor is visible after a failed load")
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + corrupt.docx", repr(out["msg"]), p))

                out, errors = shuffler_error(browser, tmp / "encrypted.docx")
                p = [] if "password-protected" in out["msg"].lower() else [
                    "message does not mention password protection"]
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + encrypted.docx", repr(out["msg"]), p))

                out, errors = shuffler_error(browser, tmp / "legacy.docx")
                low = out["msg"].lower()
                p = [] if ("binary" in low and ".doc" in low) else [
                    "message does not identify an old binary .doc"]
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + legacy.docx", repr(out["msg"]), p))

                out, errors = shuffler_error(browser, tmp / "rtf.docx")
                p = [] if "rtf" in out["msg"].lower() else ["message does not mention RTF"]
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + rtf.docx", repr(out["msg"]), p))

                out, errors = shuffler_error(browser, tmp / "empty.docx")
                p = [] if "empty" in out["msg"].lower() else ["message does not mention an empty file"]
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + empty.docx", repr(out["msg"]), p))

                out, errors = shuffler_error(browser, tmp / "image.docx")
                p = []
                if "err" not in out["cls"]:
                    p.append("toast is not an error")
                p += [f"message leaks engine string {s!r}" for s in ENGINE_STRINGS
                      if s in out["msg"]]
                p += [f"pageerror: {e}" for e in errors]
                ok.append(record("shuffler + image.docx", repr(out["msg"]), p))

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.set_input_files("#sh-picker", str(tmp / "valid.docx"))
                    page.wait_for_selector("#sh-editor:not(.hidden)", timeout=20000)
                    info = page.evaluate(
                        "() => document.querySelector('#sh-fileInfo').textContent.trim()")
                    p = []
                    if not page.is_visible("#sh-editor"):
                        p.append("#editor is not visible")
                    if not info:
                        p.append("#fileInfo is empty")
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("shuffler + valid.docx", repr(info), p))
                finally:
                    ctx.close()

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.set_input_files("#sh-picker", str(tmp / "corrupt.docx"))
                    findings = read_analysis(page)
                    rendered = page.evaluate(
                        "() => document.querySelector('#sh-analysisBody').textContent.trim().length")
                    p = []
                    if ["crc-mismatch", "bad"] not in findings:
                        p.append(f"crc-mismatch/bad not in findings: {findings[:8]}")
                    if not rendered:
                        p.append("report body is empty")
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("detector + corrupt.docx", f"findings={findings[:4]}", p))
                finally:
                    ctx.close()

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.set_input_files("#sh-picker", str(tmp / "valid.docx"))
                    read_analysis(page)
                    page.set_input_files("#sh-picker", str(tmp / "rtf.docx"))
                    page.wait_for_function(
                        """() => {
                          const t = document.querySelector('#sh-toast');
                          return document.querySelector('#sh-analysis').classList.contains('hidden')
                            && t.classList.contains('err');
                        }""",
                        timeout=20000,
                    )
                    state = page.evaluate(
                        """() => ({
                          hidden: document.querySelector('#sh-analysis').classList.contains('hidden'),
                          findings: document.querySelectorAll('#sh-analysis .finding').length,
                          body: document.querySelector('#sh-analysisBody').textContent.trim(),
                          toast: document.querySelector('#sh-toast').textContent.trim(),
                        })"""
                    )
                    rtf_expected = page.evaluate("() => I18N.t('sh.err.rtf')")
                    p = []
                    if not state["hidden"]:
                        p.append("#analysis is still visible")
                    if state["findings"] or state["body"]:
                        p.append(f"stale report survived: {state['findings']} findings, {state['body']!r}")
                    if state["toast"] != rtf_expected:
                        p.append(f"toast {state['toast']!r} != catalog {rtf_expected!r}")
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("detector valid then rtf.docx", repr(state), p))
                finally:
                    ctx.close()

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.set_input_files("#sh-picker", str(tmp / "image.docx"))
                    out = wait_error_toast(page, "sh")
                    expected = page.evaluate("() => I18N.t('sh.err.zipNoStructure')")
                    p = []
                    if "err" not in out["cls"]:
                        p.append("toast is not an error")
                    if out["msg"] != expected:
                        p.append(f"toast {out['msg']!r} != catalog {expected!r}")
                    p += [f"message leaks engine string {s!r}" for s in ENGINE_STRINGS
                          if s in out["msg"]]
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("detector + image.docx", repr(out["msg"]), p))
                finally:
                    ctx.close()

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.evaluate("() => I18N.setLang('ru')")
                    page.set_input_files("#sh-picker", str(tmp / "image.docx"))
                    out = wait_error_toast(page, "sh")
                    p = []
                    if not re.search("[А-Яа-я]", out["msg"]):
                        p.append(f"toast has no Cyrillic: {out['msg']!r}")
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("detector ru + image.docx", repr(out["msg"]), p))
                finally:
                    ctx.close()

                ctx, page, errors = open_page(browser, PAGE)
                try:
                    page.set_input_files("#sh-picker", str(tmp / "header-mismatch.docx"))
                    findings = read_analysis(page)
                    p = []
                    if ["header-mismatch", "warn"] not in findings:
                        p.append(f"header-mismatch/warn not in findings: {findings[:8]}")
                    p += [f"pageerror: {e}" for e in errors]
                    ok.append(record("detector + header-mismatch.docx", f"findings={findings[:4]}", p))
                finally:
                    ctx.close()
            finally:
                browser.close()
    finally:
        shutil.rmtree(tmp, ignore_errors=True)

    passed = sum(ok)
    print(f"\n{passed}/{len(ok)} cases passed")
    return 0 if passed == len(ok) else 1


sys.exit(main())
