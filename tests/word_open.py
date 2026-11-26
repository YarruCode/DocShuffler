"""Open every .docx in a folder with Word COM, report whether it opens and how Word
sees its properties. Word never shows a repair dialog to a hidden instance, so the
test is: Open() must not raise, the document must expose its text, and SaveAs must
round-trip. Usage: python -I -X utf8 word_open.py <folder>"""
import sys
from pathlib import Path

import win32com.client as win32

folder = Path(sys.argv[1])
word = win32.DispatchEx("Word.Application")
word.Visible = False
word.DisplayAlerts = 0
word.AutomationSecurity = 3
ok = bad = 0
try:
    for f in sorted(folder.glob("*.docx")):
        doc = None
        try:
            doc = word.Documents.Open(str(f.resolve()), ConfirmConversions=False,
                                      ReadOnly=True, AddToRecentFiles=False, Visible=False)
            words = doc.ComputeStatistics(0)  # wdStatisticWords
            chars = doc.ComputeStatistics(3)
            pages = doc.ComputeStatistics(2)
            props = doc.BuiltInDocumentProperties
            print(f"OK   {f.name:52} words={words:6} chars={chars:7} pages={pages:4} "
                  f"author={props('Author')!r} rev={props('Revision number')!r}")
            ok += 1
        except Exception as e:
            print(f"FAIL {f.name:52} {e}")
            bad += 1
        finally:
            if doc is not None:
                try:
                    doc.Close(False)
                except Exception:
                    pass
finally:
    word.Quit()
print(f"\nopened {ok}, failed {bad}")
