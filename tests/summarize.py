"""Summarise a run_pair.py report: one line per file with the findings left after the scrub.

Usage: python -I -X utf8 summarize.py <report.txt>
"""
import sys
from pathlib import Path

rows = []
cur = None
after = []
mode = None
for line in Path(sys.argv[1]).read_text(encoding="utf-8").splitlines():
    if line.startswith("### "):
        if cur:
            rows.append((cur, after))
        cur, after, mode = line[4:], [], None
        continue
    if line.strip().startswith("AFTER"):
        mode = "after"
        continue
    if line.strip().startswith(("SCRUB", "facts")):
        mode = None
        continue
    if mode == "after" and line.startswith("   "):
        after.append(line.strip())
if cur:
    rows.append((cur, after))

for name, items in rows:
    if items == ["(no findings)"]:
        print(f"OK    {name}")
    else:
        print(f"LEFT  {name}")
        for item in items:
            print(f"        {item}")
