<p align="center">
  <a href="README.md"><img alt="English" src="https://img.shields.io/badge/English-4F8EF7?style=for-the-badge"></a>
  <a href="README.ru.md"><img alt="Русский" src="https://img.shields.io/badge/%D0%A0%D1%83%D1%81%D1%81%D0%BA%D0%B8%D0%B9-9CA3AF?style=for-the-badge"></a>
</p>
<!-- Plain text: English (this page) · Русский: README.ru.md -->

# DocShuffler

One page, one drop zone, one file, for `.docx` documents that have to be handled offline.
`dist/index.html` opens a document and shows the provenance report and the metadata editor
together, with a single language switch. Drop a file, read the signals, clean the
metadata, compare the report before and after, then save. Files are never uploaded, the
page makes no network requests, and nothing is bundled from outside. The only
dependencies are the browser's own ZIP and XML APIs.

**Live:** https://yarrucode.github.io/DocShuffler/

**Releases:** the same file is attached to every GitHub Release — https://github.com/YarruCode/DocShuffler/releases

<p align="center">
  <a href="https://yarrucode.github.io/DocShuffler/"><img alt="Open DocShuffler" src="https://img.shields.io/badge/Open%20DocShuffler-4F8EF7?style=for-the-badge"></a>
</p>

## Tools

`dist/index.html` opens a package and keeps the whole job in one view: the provenance
report on top, the metadata editor right below it, the result at the end.

- Dropping a file shows the provenance report and the metadata editor together. The
  report is 15 checks over the ZIP container, `docProps`, styles, `w:rsid` history,
  statistics and text artifacts; each finding has a severity (`bad`, `warn`, `info`), an
  explanation and the evidence behind it, heuristic findings are marked as such, and the
  report issues no verdict.
- The editor edits core, extended and custom properties and the creation and
  modification times. It accepts tracked changes, drops comments and `people.xml`, and
  restamps the `w:rsid*` history: every paragraph gets the session it was typed in, a few
  runs carry one, and the session table in `settings.xml` lists several times more
  sessions than the text still shows, the way Word leaves it.
- It cleans text — LaTeX and typographic spaces, the mathematical minus, pasted Markdown
  and LaTeX markup, chat-assistant tokens, invisible characters and converter style names
  — and rewrites `docProps` in Word's element order and the ZIP the way Word for Windows
  writes it: 1980 placeholder dates, made-by version 45, flag bits `0x0006`,
  `[Content_Types].xml` first.
- Scrubbing re-runs the checks. The result shows the report before and after: the
  before/after counts, what each pass changed, and the metadata fields you edited by hand
  as before → after. The same report copies to the clipboard as text and downloads as
  `.txt`.
- The batch takes the first file as a template: pick or drop several `.docx` at once and
  the first one opens in the editor for configuration. The rest are processed with that
  profile — author, company, category, date style — with small variations: each file keeps
  its own title and description, its dates shift by a day or two, and its revision number
  goes up by one. The table shows the before/after counts for every file, findings you can
  expand per file, and everything arrives in one `docshuffler-batch.zip` with a
  `report.txt` inside; the same run also produces a `.csv` summary (UTF-8 with BOM, `;`
  separator, opens in Excel).
- Everything re-renders in place when you switch language.

### Input handling

The page identifies the file by magic number before parsing: an empty file, a
password-protected package, a legacy binary `.doc`, RTF, MHTML, HTML and PDF each get
their own message. ZIP entries are bounds-checked and CRC-verified, ZIP64 archives and
files over 120 MB are refused, and a failed load clears the previous report.

## Language

The page is bilingual, English and Russian. The switch in the header changes the whole
page at once: the active language is outlined in blue, the inactive one is grey and dimmed.
The choice is stored in `localStorage['docshuffler.lang']`, and a first visit follows the
browser language. These two READMEs are the same text in both languages; the badges at
the top link them to each other.

## Layout

```text
src/index.html                        page shell: header, language switch, tool area
src/shared/                           shell code shared by the page
  i18n.js                             translation engine: catalogs, plurals, DOM binding
  i18n-shell.js                       shell strings: title, header
  shell.css                           shell styles
  lang-switch.css                     EN/RU switch styles
  docx-sniff.js                       format detection by magic number
src/shuffler/markup.html              page markup and layout
src/shuffler/style.css                editor styles
src/shuffler/js/00-i18n.js            editor catalog, English and Russian
src/shuffler/js/01…09-*.js            pipeline stages, loaded in order
src/detector/style.css                checker report styles
src/detector/js/00-ui-text.js         checker UI strings
src/detector/js/03b-findings-text.js  finding labels and explanations, English and Russian
src/detector/js/01…12-*.js            load, checks, report UI
scripts/build.mjs                     inlines the bundles into dist/index.html
dist/index.html                       the single output, do not edit
tests/                                regression tests and Playwright harnesses
.github/workflows/pages.yml           CI: npm run check, publish Pages, attach the release
```

The sources are plain classic scripts, so `src/index.html` opens from the filesystem with
no server and no build. Edit, reload, repeat. The release build inlines every bundle into
one file, `dist/index.html`, and `npm run check` fails when that file no longer matches
`src/`.

## Build

```sh
npm run build     # src/ -> dist/index.html (Node 22 or newer, no dependencies)
npm run watch     # rebuild on every change under src/
npm run check     # exit 1 if dist/index.html does not match src/
```

`dist/index.html` is the deliverable: one file, no assets beside it. `src/` is the
source of truth, so edit the sources and never the build output.

## Tests

```sh
npm test                                                             # all three suites, rebuilds dist/ first
python -I -X utf8 tests/test_chat_text.py dist/index.html            # text-cleanup regression, on the built page
python -I -X utf8 tests/test_i18n.py dist                            # translation coverage and the EN/RU switch
python -I -X utf8 tests/test_edges.py dist/index.html                # malformed and hostile files
python -I -X utf8 tests/run_pair.py dist/index.html examples out
python -I -X utf8 tests/run_scrub.py dist/index.html examples/your-file.docx out/scrub.docx
python -I -X utf8 tests/run_detector.py dist/index.html examples/your-file.docx
python -I -X utf8 tests/summarize.py out/report.txt                  # what the checker still sees
python -I -X utf8 tests/word_open.py out                             # opens every output in Word
```

`npm test` rebuilds `dist/` and runs three suites: the text-cleanup regression, the
translation check (every key present in both languages, the switch flips and persists,
no page errors) and the malformed-file suite (missing CRCs, an encrypted package, a
legacy `.doc`, RTF, an empty file, a PNG renamed to `.docx`).

The browser harnesses drive the built page against real `.docx` files: `run_pair.py`
round-trips a document through the editor and then the checker, `run_scrub.py` opens one
file in the editor and saves it, `run_detector.py` runs the checker and writes its
report. `summarize.py` condenses a run, and `word_open.py` opens every output in Word to
prove it still loads.

The harnesses need Python 3 with Playwright on the Edge channel, `python-docx` and
`pywin32`; the open check needs Word. `examples/` is a local folder and is not
committed, so the harness commands expect it to hold your own test files. The page
itself needs only a current Chromium, Edge, Firefox or Safari.

## Releases

Every push to `main` runs `npm run check`, deploys `dist/` to GitHub Pages and attaches
the same built file to the GitHub Release `v<version>` under the name
`docshuffler-<version>.html`. The asset is the page that was deployed, so it can be
downloaded once and used offline from then on.

## Privacy

No file leaves the browser. The page uploads nothing and makes no network request at
runtime. Open it from GitHub Pages, or copy `dist/index.html` to a machine with no
network and use it there. The only external link in the page is the repository link in
the footer, and it loads nothing until you click it.

## Limitations

- The container checks were calibrated on Word for Windows (365 and 2016+). Files saved
  by Word for Mac, Word Online, LibreOffice or Google Docs may trip them without
  anything being wrong; read those findings as questions, not answers.
- Encrypted and password-protected documents are refused, not decrypted.
- Files above 120 MB and ZIP64 archives are refused.
- Batch mode processes a set one file after another, not in parallel.
- The checker reports signals, not proof. A clean report means the checks found nothing,
  not that the file is authentic.

## License

MIT, copyright © 2026 YarruCode. The full text is in [`LICENSE`](LICENSE).
