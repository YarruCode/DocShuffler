"""Regression tests for the language switch and catalog coverage.

For the built page it checks that every key the DOM and the inlined scripts ask
for exists in both catalogs, that no label renders a raw {placeholder}, and
that switching languages updates the page and survives a reload.

The page carries one switch and both tool catalogs; the build inlines every
bundle, so I18N.t('literal') calls are all in the file. Keys assembled by
concatenation are out of reach of this scan, which makes the script-derived key
list a lower bound, not a complete inventory.

Usage: python -I -X utf8 test_i18n.py [dist_dir]
"""
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

DIST = Path(sys.argv[1] if len(sys.argv) > 1 else "dist").resolve()
PAGES = ["index.html"]
KEY_ATTRS = [
    "data-i18n",
    "data-i18n-html",
    "data-i18n-placeholder",
    "data-i18n-title",
    "data-i18n-aria-label",
]
# Split from tp on purpose: a plural key is stored as "<key>.<category>".
# A literal glued to a '+' (`I18N.t('dt.sev.'+f)`) is a prefix, not a key; the
# catalog-completeness case covers the keys it builds.
SRC_T = re.compile(r"I18N\.t\(\s*['\"]([a-z0-9._]+)['\"](?!\s*\+)")
SRC_TP = re.compile(r"I18N\.tp\(\s*['\"]([a-z0-9._]+)['\"]")
PLACEHOLDER = re.compile(r"\{[A-Za-z_]\w*\}")


def source_keys(path):
    text = path.read_text(encoding="utf-8")
    return sorted(set(SRC_T.findall(text))), sorted(set(SRC_TP.findall(text)))


def run_page(browser, name):
    problems = []
    uri = (DIST / name).resolve().as_uri()
    ctx = browser.new_context(locale="en-US")
    page_errors, console_errors = [], []

    def on_console(msg):
        if msg.type == "error" and "Uncaught" in msg.text:
            console_errors.append(msg.text)

    page = ctx.new_page()
    page.on("pageerror", lambda e: page_errors.append(str(e)))
    page.on("console", on_console)
    keys, tp_keys = [], []
    cat_sizes = {"en": 0, "ru": 0}
    ru_categories = []
    try:
        page.goto(uri, wait_until="load")
        page.evaluate("() => I18N.setLang('en')")

        sw = page.evaluate(
            """() => {
              const buttons = [...document.querySelectorAll('[data-lang-switch] button[data-lang]')];
              return {
                groups: document.querySelectorAll('[data-lang-switch]').length,
                values: buttons.map(b => b.getAttribute('data-lang')),
                pressed: buttons.filter(b => b.getAttribute('aria-pressed') === 'true')
                                .map(b => b.getAttribute('data-lang')),
                lang: document.documentElement.lang,
              };
            }"""
        )
        if sw["groups"] != 1:
            problems.append(f"expected 1 [data-lang-switch], found {sw['groups']}")
        if sorted(sw["values"]) != ["en", "ru"]:
            problems.append(f"expected buttons en+ru, found {sw['values']}")
        if sw["pressed"] != ["en"] or sw["lang"] != "en":
            problems.append(f"initial state not en: pressed={sw['pressed']} lang={sw['lang']}")

        dom = page.evaluate(
            """(attrs) => {
              const out = new Set();
              for (const a of attrs) {
                document.querySelectorAll('[' + a + ']').forEach(el => out.add(el.getAttribute(a)));
              }
              return [...out].sort();
            }""",
            KEY_ATTRS,
        )
        t_keys, tp_keys = source_keys(DIST / name)
        # Lower bound: literals only, no keys built by concatenation.
        keys = sorted(set(dom) | set(t_keys))
        # Strict per-catalog lookup: hasIn ignores the fallback, so a key
        # translated only in English fails the Russian check instead of passing.
        missing = {}
        for lang in ("en", "ru"):
            missing[lang] = page.evaluate(
                """([lang, keys]) => {
                  I18N.setLang(lang);
                  return keys.filter(k => !I18N.hasIn(lang, k));
                }""",
                [lang, keys],
            )
            missing_tp = page.evaluate(
                """([lang, keys]) => {
                  I18N.setLang(lang);
                  return keys.filter(k => !I18N.has(k + '.other'));
                }""",
                [lang, tp_keys],
            )
            if missing[lang]:
                problems.append(
                    f"{lang}: {len(missing[lang])} missing, first 10: {missing[lang][:10]}"
                )
            if missing_tp:
                problems.append(f"{lang}: missing plural base(s): {missing_tp[:10]}")

        dk_keys = page.evaluate(
            "() => [...document.querySelectorAll('[data-i18n]')].map(el => el.getAttribute('data-i18n'))"
        )
        # The rendered textContent is I18N.t(key); capture it per language.
        en_texts = page.evaluate(
            """(lang) => {
              I18N.setLang(lang);
              return [...document.querySelectorAll('[data-i18n]')].map(el => el.textContent);
            }""",
            "en",
        )
        ru_texts = page.evaluate(
            """(lang) => {
              I18N.setLang(lang);
              return [...document.querySelectorAll('[data-i18n]')].map(el => el.textContent);
            }""",
            "ru",
        )
        unique = sorted(set(dk_keys))
        cat = {}
        for lang in ("en", "ru"):
            cat[lang] = dict(
                zip(
                    unique,
                    page.evaluate(
                        """([lang, keys]) => {
                          I18N.setLang(lang);
                          return keys.map(k => I18N.t(k));
                        }""",
                        [lang, unique],
                    ),
                )
            )
        for key, et, rt in zip(dk_keys, en_texts, ru_texts):
            if not et.strip():
                problems.append(f"empty label for {key}")
            if PLACEHOLDER.search(et) or PLACEHOLDER.search(rt):
                problems.append(f"raw placeholder in {key}: {et!r} / {rt!r}")
            if cat["en"][key].strip() != cat["ru"][key].strip() and et.strip() == rt.strip():
                problems.append(f"{key}: catalogs differ but the rendered label does not")

        page.evaluate("() => I18N.setLang('en')")
        en_title = page.title()
        en_h1 = page.evaluate("() => document.querySelector('.tool h2').textContent")
        page.click('[data-lang-switch] button[data-lang="ru"]')
        ru_state = page.evaluate(
            """() => ({
              lang: document.documentElement.lang,
              pressed: [...document.querySelectorAll('[data-lang-switch] button[data-lang]')]
                         .filter(b => b.getAttribute('aria-pressed') === 'true')
                         .map(b => b.getAttribute('data-lang')),
              stored: localStorage.getItem('docshuffler.lang'),
            })"""
        )
        ru_title = page.title()
        ru_h1 = page.evaluate("() => document.querySelector('.tool h2').textContent")
        if ru_state["lang"] != "ru" or ru_state["pressed"] != ["ru"]:
            problems.append(f"RU switch did not take: {ru_state}")
        if ru_title == en_title:
            problems.append(f"title did not change on RU: {ru_title!r}")
        if ru_h1 == en_h1:
            problems.append("tool heading did not change on RU")
        if ru_state["stored"] != "ru":
            problems.append(f"localStorage not persisted: {ru_state['stored']!r}")

        page.click('[data-lang-switch] button[data-lang="en"]')
        en_state = page.evaluate(
            """() => ({
              lang: document.documentElement.lang,
              pressed: [...document.querySelectorAll('[data-lang-switch] button[data-lang]')]
                         .filter(b => b.getAttribute('aria-pressed') === 'true')
                         .map(b => b.getAttribute('data-lang')),
              stored: localStorage.getItem('docshuffler.lang'),
            })"""
        )
        if en_state["lang"] != "en" or en_state["pressed"] != ["en"]:
            problems.append(f"EN switch back did not take: {en_state}")
        if page.title() != en_title or page.evaluate(
            "() => document.querySelector('.tool h2').textContent"
        ) != en_h1:
            problems.append("title/tool heading did not return to English")
        if en_state["stored"] != "en":
            problems.append(f"localStorage not restored to en: {en_state['stored']!r}")

        # Leave RU selected, then reload a fresh page in the same context.
        page.click('[data-lang-switch] button[data-lang="ru"]')
        page2 = ctx.new_page()
        page2.on("pageerror", lambda e: page_errors.append("reload: " + str(e)))
        page2.on("console", on_console)
        page2.goto(uri, wait_until="load")
        restored = page2.evaluate(
            """() => ({
              lang: document.documentElement.lang,
              pressed: [...document.querySelectorAll('[data-lang-switch] button[data-lang]')]
                         .filter(b => b.getAttribute('aria-pressed') === 'true')
                         .map(b => b.getAttribute('data-lang')),
            })"""
        )
        if restored["lang"] != "ru" or restored["pressed"] != ["ru"]:
            problems.append(f"persisted RU not restored: {restored}")

        # Catalog completeness: every key registered in English must exist in
        # Russian (no silent fallback), and plural families must cover every
        # category Intl.PluralRules('ru') requires.
        ru_categories = page.evaluate(
            "() => new Intl.PluralRules('ru').resolvedOptions().pluralCategories"
        )
        en_catalog = page.evaluate("() => I18N.keys('en')")
        ru_catalog = page.evaluate("() => I18N.keys('ru')")
        cat_sizes = {"en": len(en_catalog), "ru": len(ru_catalog)}
        en_set, ru_set = set(en_catalog), set(ru_catalog)
        missing_ru = [k for k in en_catalog if k not in ru_set]
        if missing_ru:
            problems.append(f"ru: {len(missing_ru)} missing, first 10: {missing_ru[:10]}")
        plural_missing = []
        for key in en_catalog:
            if not key.endswith(".one"):
                continue
            base = key[:-4]
            for category in ru_categories:
                form = f"{base}.{category}"
                if form not in ru_set:
                    plural_missing.append(form)
        if plural_missing:
            problems.append(
                f"ru: missing plural form(s), first 10: {sorted(plural_missing)[:10]}"
            )
        # Russian-only keys are the extra plural categories: each must belong to
        # a family whose English counterpart exists.
        for key in ru_catalog:
            if key in en_set:
                continue
            base = key.rsplit(".", 1)[0]
            if f"{base}.one" not in en_set and f"{base}.other" not in en_set:
                problems.append(f"ru-only key has no en family: {key}")

        if page_errors:
            problems.append(f"pageerror: {page_errors[:3]}")
        if console_errors:
            problems.append(f"console Uncaught: {console_errors[:3]}")
    finally:
        ctx.close()

    status = "PASS" if not problems else "FAIL"
    print(
        f"{status}  {name}  ({len(keys)} DOM keys, "
        f"{cat_sizes['en']} en / {cat_sizes['ru']} ru catalog keys)"
    )
    for p in problems[:20]:
        print("      -", p)
    return not problems


def main():
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="msedge", headless=True)
        try:
            ok = [run_page(browser, name) for name in PAGES]
        finally:
            browser.close()
    passed = sum(ok)
    print(f"\n{passed}/{len(PAGES)} cases passed")
    return 0 if passed == len(PAGES) else 1


sys.exit(main())
