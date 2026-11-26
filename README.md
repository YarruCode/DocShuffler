# DocShuffler

Offline, single-file browser tools for `.docx` files. Nothing is uploaded and no
external libraries are bundled or fetched: each release build is one self-contained
HTML file that runs locally in your browser or straight from disk.

**Live GitHub Pages:**
- Launcher: https://yarrucode.github.io/DocShuffler/
- **DOCX Metadata Editor & Scrubber:** https://yarrucode.github.io/DocShuffler/docx-shuffler.html
- **DOCX Provenance Checker:** https://yarrucode.github.io/DocShuffler/docx-detector.html

## Tools

- **`dist/docx-shuffler.html`** — metadata editor and cleaner: accepts tracked
  changes, rewrites the edit history, clears generator traces, and rebuilds the
  package the way Word writes it.
- **`dist/docx-detector.html`** — provenance checker: a battery of forensic
  checks that surface concrete, explained signals that a file was not typed in
  Word over time (generator traces, re-written edit history), never a verdict.
- **`dist/index.html`** — launcher page linking both tools (also serves as the
  GitHub Pages entry point).

Open any `dist/*.html` directly in a browser and drop a `.docx` file into it.

## Layout

```text
src/index.html          landing / launcher page
src/<tool>/index.html   markup, with <link rel="stylesheet"> and <script src> tags
src/<tool>/style.css    styles
src/<tool>/js/*.js      code, one file per pipeline stage, loaded in order
scripts/build.mjs       release build: inlines the assets into dist/*.html
dist/*.html             build output (generated — do not edit)
tests/                  Playwright harnesses and regression tests
```

The sources are plain classic scripts on purpose: opening
`src/shuffler/index.html` or `src/detector/index.html` straight from the
filesystem works with no server and no build, so the dev loop is "edit, reload".
The release build restores the same script order in a single file.

## Build

```sh
npm run build     # src/ -> dist/ (no dependencies, Node >= 20)
npm run watch     # rebuild on every change under src/
npm run check     # exit 1 if dist/ is out of date
```

`dist/` is the deliverable; edit `src/`, never `dist/`.

## Tests

Python 3 with Playwright (Edge channel) and `python-docx`; Word 365 for the
open check.

```sh
npm test                                                            # chat-cleanup regression
python -I -X utf8 tests/run_pair.py dist/docx-shuffler.html dist/docx-detector.html examples out
python -I -X utf8 tests/summarize.py out/report.txt                  # what the checker still sees
python -I -X utf8 tests/word_open.py out                            # opens every output in Word
```
