"""Build malformed / edge-case .docx files from a genuine Word-made one.

Usage: python -I -X utf8 gen_edge.py <genuine.docx> <out_dir>
"""
import struct
import sys
import zipfile
from pathlib import Path

src, out = sys.argv[1], Path(sys.argv[2])
raw = Path(src).read_bytes()

(out / "edge_zero_bytes.docx").write_bytes(b"")
(out / "edge_not_zip.docx").write_bytes(b"this is plain text, not a docx\n" * 50)
(out / "edge_truncated.docx").write_bytes(raw[: len(raw) // 2])


def rezip(name, keep):
    with zipfile.ZipFile(src) as zin, zipfile.ZipFile(out / name, "w", zipfile.ZIP_DEFLATED) as zout:
        for info in zin.infolist():
            if keep(info.filename):
                zout.writestr(info.filename, zin.read(info.filename))


rezip("edge_no_docprops.docx", lambda n: not n.startswith("docProps/"))
rezip("edge_no_document.docx", lambda n: n != "word/document.xml")
rezip("edge_no_styles_settings.docx", lambda n: n not in ("word/styles.xml", "word/settings.xml"))


def patch_central(name, offset_in_entry, fmt, value):
    data = bytearray(raw)
    eocd = data.rfind(b"PK\x05\x06")
    cd = struct.unpack_from("<I", data, eocd + 16)[0]
    struct.pack_into(fmt, data, cd + offset_in_entry, value)
    (out / name).write_bytes(bytes(data))


patch_central("edge_encrypted_flag.docx", 8, "<H", 1)
patch_central("edge_unsupported_method.docx", 10, "<H", 14)
print("ok")
