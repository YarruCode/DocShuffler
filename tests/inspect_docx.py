"""Print the forensic-relevant facts of a .docx: styles in use, table/bookmark markup, odd characters, metadata."""
import re
import sys
import unicodedata
import zipfile
from collections import Counter

z = zipfile.ZipFile(sys.argv[1])
names = z.namelist()
print("ZIP order:", names)
doc = z.read("word/document.xml").decode("utf-8")
print("pStyle:", Counter(re.findall(r'<w:pStyle w:val="([^"]+)"', doc)))
print("rStyle:", Counter(re.findall(r'<w:rStyle w:val="([^"]+)"', doc)))
print("tblStyle:", re.findall(r'<w:tblStyle w:val="([^"]+)"', doc))
print("tblLook:", re.findall(r"<w:tblLook[^>]*>", doc))
print("tblW:", re.findall(r"<w:tblW[^>]*>", doc))
print("bookmarks:", re.findall(r'<w:bookmarkStart[^>]*w:name="([^"]+)"', doc))
print("hyperlink anchors:", re.findall(r'<w:hyperlink[^>]*>', doc)[:5])
print("sectPr:", re.findall(r"<w:sectPr[^>]*>", doc))
print("docPr:", re.findall(r"<wp:docPr[^>]*>", doc))
print("rsid attrs:", len(re.findall(r"w:rsid", doc)))
text = "".join(re.findall(r"<w:t[^>]*>([^<]*)</w:t>", doc))
odd = Counter(c for c in text if ord(c) > 127)
print("non-ASCII chars:", {f"U+{ord(c):04X} {unicodedata.name(c, '?')}": n for c, n in odd.items()})
print("m:t / oMath:", len(re.findall(r"<m:t[ >]", doc)), len(re.findall(r"<m:oMath>", doc)))
for part in ("docProps/core.xml", "docProps/app.xml", "word/settings.xml"):
    if part in names:
        print(part, "->", z.read(part).decode("utf-8")[:700].replace("\n", " "))
if "word/styles.xml" in names:
    st = z.read("word/styles.xml").decode("utf-8")
    ids = re.findall(r'<w:style [^>]*w:styleId="([^"]+)"', st)
    print("styles defined:", len(ids), ids)
    print("customStyle ids:", re.findall(r'<w:style [^>]*w:customStyle="1"[^>]*w:styleId="([^"]+)"', st))
    print("docDefaults:", re.findall(r"<w:docDefaults>.*?</w:docDefaults>", st, re.S)[0][:300])
if "word/_rels/document.xml.rels" in names:
    print("rels:", re.findall(r'Target="([^"]+)"', z.read("word/_rels/document.xml.rels").decode("utf-8")))
