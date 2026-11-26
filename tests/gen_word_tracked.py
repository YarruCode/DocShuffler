"""Build a genuine Word-saved document with tracked changes, a comment, a footnote,
a table, a hyperlink and an equation, so the scrubber has real history to accept.

Usage: python -I -X utf8 gen_word_tracked.py <out.docx>
"""
import sys
from pathlib import Path

import win32com.client as win32

out = Path(sys.argv[1]).resolve()
word = win32.DispatchEx("Word.Application")
word.Visible = False
word.DisplayAlerts = 0
try:
    doc = word.Documents.Add()
    doc.Content.Text = "Первый абзац черновика с обычным текстом.\rВторой абзац тоже на месте.\r"
    doc.TrackRevisions = True
    doc.Content.InsertAfter("Третий абзац добавлен позже — он должен попасть в отслеживаемые вставки.\r")
    doc.Content.InsertAfter("Четвертый абзац с формулой E = mc2 и сноской.\r")
    rng = doc.Content
    rng.Collapse(0)  # wdCollapseEnd
    # comment on the second paragraph
    para = doc.Paragraphs(2).Range
    doc.Comments.Add(para, "Проверить формулировку второго абзаца.")
    # footnote on the third paragraph
    para3 = doc.Paragraphs(3).Range
    para3.Collapse(0)
    doc.Footnotes.Add(para3, Text="Сноска к третьему абзацу.")
    # a table with 2x2 cells
    tbl = doc.Tables.Add(doc.Paragraphs(4).Range, 2, 2)
    tbl.Range.Text = "Материал;alpha;"
    # tracked deletion: delete a word from paragraph 1
    doc.Paragraphs(1).Range.Words(2).Delete()
    # hyperlink on the last paragraph
    r = doc.Paragraphs(5).Range
    r.Collapse(0)
    try:
        doc.Hyperlinks.Add(Anchor=r, Address="https://example.org/page",
                           TextToDisplay="example.org")
    except Exception as e:
        print("link skipped:", str(e)[:80])
    # an equation (OMML) so the m:t parts are exercised
    try:
        doc.OMaths.Add(doc.Paragraphs(4).Range)
    except Exception as e:
        print("equation skipped:", str(e)[:80])
    doc.SaveAs2(str(out), FileFormat=16)
    print("saved", out, "revisions:", doc.Revisions.Count, "comments:", doc.Comments.Count)
    doc.Close(False)
finally:
    word.Quit()
