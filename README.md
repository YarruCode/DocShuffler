<p align="center">
  <a href="README.md"><img alt="English" src="https://img.shields.io/badge/English-4F8EF7?style=for-the-badge"></a>
  <a href="README.ru.md"><img alt="Русский" src="https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-9CA3AF?style=for-the-badge"></a>
</p>
<!-- Plain text: English (this page) · Русский: README.ru.md -->

# DocShuffler

Two browser tools for `.docx` files that work offline. Each one ships as a single
HTML page: open it in a browser or straight from disk, drop a document in, and the
work happens in the tab. Files are never uploaded, the pages make no network
requests, and nothing is bundled from outside. The only dependencies are the
browser's own ZIP and XML APIs.

**Live:** https://yarrucode.github.io/DocShuffler/

<p align="center">
  <a href="https://yarrucode.github.io/DocShuffler/"><img alt="Open DocShuffler" src="https://img.shields.io/badge/Open%20DocShuffler-4F8EF7?style=for-the-badge"></a>
</p>

## Tools

### DOCX Metadata Editor & Scrubber

`dist/docx-shuffler.html` reads a package, edits it and saves a new `.docx`.

- Edits core, extended and custom properties, plus creation and modification times.
- Accepts tracked changes, drops comments and `people.xml`.
- Restamps the `w:rsid*` history: every paragraph gets the session it was typed in,
  a few runs carry one, and the session table in `settings.xml` lists several times
  more sessions than the text still shows, the way Word leaves it.
- Cleans text: LaTeX and typographic spaces, the mathematical minus, pasted Markdown
  and LaTeX markup, chat-assistant tokens, invisible characters and converter style
  names.
- Rewrites `docProps` in Word's element order and rebuilds the ZIP the way Word for
  Windows writes it: 1980 placeholder dates, made-by version 45, flag bits `0x0006`,
  `[Content_Types].xml` first.
- Reports what each pass changed, and lists the metadata fields you edited by hand as
  before → after. The same report copies to the clipboard as text.
- Batch mode: drop or pick several `.docx` at once and the automatic passes (history,
  text, styles) run on every file. A table gives the result for each file, and the
  cleaned documents arrive in one `docshuffler-batch.zip`. Each document keeps its own
  properties, so per-field hand edits apply to single-file mode only; the page says so.

### DOCX Provenance Checker

`dist/docx-detector.html` opens a package and reports what it finds. It does not
issue a verdict.

- 15 checks over the ZIP container, `docProps`, styles, `w:rsid` history, statistics
  and text artifacts.
- Each finding has a severity (`bad`, `warn`, `info`), an explanation and the evidence
  behind it. Heuristic findings are marked as such.
- Copies the report and downloads it as `.txt`.
- Re-renders in place when you switch language.
- Batch mode checks a whole set in one pass: a summary table with the severity counts
  for each file, findings you can expand per file, a `.csv` summary (UTF-8 with BOM,
  `;` separator, opens in Excel) and a combined `.txt` report.

### Launcher

`dist/index.html` links both tools and repeats the privacy note. It is also the
GitHub Pages entry point.

### Input handling

Both tools identify the file by magic number before parsing: an empty file, a
password-protected package, a legacy binary `.doc`, RTF, MHTML, HTML and PDF each get
their own message. ZIP entries are bounds-checked and CRC-verified, ZIP64 archives and
files over 120 MB are refused, and a failed load clears the previous report.

## Language

Both tools are bilingual, English and Russian. The switch sits in the page header: the
active language is outlined in blue, the inactive one is grey and dimmed. The choice is
stored in `localStorage['docshuffler.lang']`, and a first visit follows the browser
language. These two READMEs are the same text in both languages; the badges at the top
link them to each other.

## Layout

```text
src/index.html                        launcher page
src/shared/                           code used by all three pages
  i18n.js                             translation engine: catalogs, plurals, DOM binding
  i18n-launcher.js                    launcher strings
  lang-switch.css                     EN/RU switch styles
  docx-sniff.js                       format detection by magic number
src/shuffler/index.html               editor markup and layout
src/shuffler/style.css                editor styles
src/shuffler/js/00-i18n.js            editor catalog, English and Russian
src/shuffler/js/01…09-*.js            pipeline stages, loaded in order
src/detector/index.html               checker markup and layout
src/detector/style.css                checker styles
src/detector/js/00-ui-text.js         checker UI strings
src/detector/js/03b-findings-text.js  finding labels and explanations, English and Russian
src/detector/js/01…12-*.js            load, checks, report UI
scripts/build.mjs                     inlines src/ into dist/
dist/                                 build output: the three pages, do not edit
tests/                                regression tests and Playwright harnesses
.github/workflows/pages.yml           CI: npm run check, then publish dist/
```

The sources are plain classic scripts, so `src/shuffler/index.html` and
`src/detector/index.html` open from the filesystem with no server and no build. Edit,
reload, repeat. The release build puts the same scripts back in order inside one file.

## Build

```sh
npm run build     # src/ -> dist/ (Node 22 or newer, no dependencies)
npm run watch     # rebuild on every change under src/
npm run check     # exit 1 if dist/ does not match src/
```

`dist/` is the deliverable; `src/` is the source of truth. Edit the sources, never the
build output.

## Tests

```sh
npm test                                                            # all three suites, rebuilds dist/ first
python -I -X utf8 tests/test_chat_text.py dist/docx-shuffler.html   # text-cleanup regression, on a built page
python -I -X utf8 tests/test_i18n.py dist                           # translation coverage and the EN/RU switch
python -I -X utf8 tests/test_edges.py dist/docx-shuffler.html dist/docx-detector.html   # malformed and hostile files
python -I -X utf8 tests/run_pair.py dist/docx-shuffler.html dist/docx-detector.html examples out
python -I -X utf8 tests/run_scrub.py dist/docx-shuffler.html examples/your-file.docx out/scrub.docx
python -I -X utf8 tests/run_detector.py dist/docx-detector.html examples/your-file.docx
python -I -X utf8 tests/summarize.py out/report.txt                 # what the checker still sees
python -I -X utf8 tests/word_open.py out                            # opens every output in Word
```

`npm test` rebuilds `dist/` and runs three suites — the text-cleanup regression, the
translation check (every key present in both languages, the switch flips and persists,
no page errors) and the malformed-file suite (missing CRCs, an encrypted package, a
legacy `.doc`, RTF, an empty file, a PNG renamed to `.docx`).

The browser harnesses drive the real pages against real `.docx` files: `run_pair.py`
round-trips a document through both tools, `run_scrub.py` opens one file in the editor
and saves it, `run_detector.py` runs the checker and writes its report. `summarize.py`
condenses a run, and `word_open.py` opens every output in Word to prove it still loads.

The harnesses need Python 3 with Playwright on the Edge channel, `python-docx` and
`pywin32`; the open check needs Word. `examples/` is a local folder and is not
committed, so the harness commands expect it to hold your own test files. The pages
themselves need only a current Chromium, Edge, Firefox or Safari.

## Privacy

No file leaves the browser. None of the three pages uploads anything or makes a network
request at runtime. Open them from GitHub Pages or copy the `dist/*.html` files to a
machine with no network and use them there. The only external link in the pages is
the repository link in the footer, and it loads nothing until you click it.

## Limitations

- The container checks were calibrated on Word for Windows (365 and 2016+). Files saved
  by Word for Mac, Word Online, LibreOffice or Google Docs may trip them without
  anything being wrong; read those findings as questions, not answers.
- Encrypted and password-protected documents are refused, not decrypted.
- Files above 120 MB and ZIP64 archives are refused.
- One document at a time in the single-file tools. Batch mode processes a set one file
  after another, not in parallel.
- The checker reports signals, not proof. A clean report means the checks found nothing,
  not that the file is authentic.

## License

MIT, copyright © 2026 YarruCode. The full text is in [`LICENSE`](LICENSE).
