// =====================================================================
// 3b. Finding texts (en/ru) — the `en` values reproduce the strings the
// checks used to build inline, byte for byte; ru is the translation.
// =====================================================================
I18N.register({
  en: {
    // --- 04-revision ---
    "find.no-rsid.label": "No editing-session fingerprints anywhere in the document",
    "find.no-rsid.expl": "Word stamps every paragraph/run it touches with a w:rsid* session id; Google Docs, LibreOffice and many other editors do not, so this only matters when the file names Word as its editor. In that case a body without any of them is consistent with a converter or script having written the XML directly.",
    "find.no-rsid.ev": "w:rsid* attributes found: 0 (across all word/*.xml parts); Application: {app}",

    "find.body-no-rsid.label": "{bare} of {total} body paragraphs carry no session id",
    "find.body-no-rsid.expl": "Word stamps every paragraph it creates with the session (w:rsidR) in which it was typed. Session ids that exist only in template leftovers (styles, section settings), while the body paragraphs have none, are consistent with text written into the file by a program (python-docx and similar libraries never set this attribute). Editors other than Word (Google Docs, LibreOffice) also omit it, so this is only strong when the file names Word as its editor.",
    "find.body-no-rsid.ev": "paragraphs with rsidR: {withRsid} / {total}; distinct rsid values elsewhere in the package: {distinct}; Application: {app}",

    "find.rsid-revision-ratio.label": "Only {sessions} editing session(s) for {revision} recorded saves",
    "find.rsid-revision-ratio.expl": "cp:revision is incremented by Word on every save; genuine files accumulate a session id per sitting, so a wide gap between save count and distinct session ids suggests the saves were not real interactive Word sessions, or the session ids were rewritten afterwards.",
    "find.rsid-revision-ratio.ev": "distinct rsid values: {distinct}, cp:revision: {revision}",

    "find.no-rsid-table.label": "word/settings.xml has no rsid table",
    "find.no-rsid-table.expl": "Word keeps a running table of every session id it has ever used in settings.xml, in addition to stamping them on paragraphs. Text carrying session ids with no table listing them is inconsistent with how Word actually writes a file.",
    "find.no-rsid-table.ev": "rsid values in text: {distinct}, rsid values listed in settings.xml: 0",

    "find.rsid-table-incomplete.label": "{n} session id(s) used in text but not listed in settings.xml",
    "find.rsid-table-incomplete.expl": "Every session id Word stamps on text is also added to the settings.xml table; ids present in the body but absent from that table are a structural inconsistency.",
    "find.rsid-table-incomplete.ev": "missing from table: {list}",

    "find.created-after-modified.label": "\"Created\" timestamp is after \"Modified\"",
    "find.created-after-modified.expl": "docProps/core.xml claims the file was last modified before it was created. Normal Word use does not produce this; it can result from dates being edited by hand or by software, or from a clock/timezone problem on the author's machine.",
    "find.created-after-modified.ev": "created: {created}, modified: {modified}",

    "find.totaltime-near-zero.label": "TotalTime is {total} minute(s) for a {words}-word document",
    "find.totaltime-near-zero.expl": "app.xml TotalTime is Word's own running count of editing time across every session. A near-zero value on a substantial document can be consistent with content being pasted in one shot, but also with a file converted or re-saved by another program.",
    "find.totaltime-near-zero.ev": "TotalTime: {total} min, Words: {words}",

    "find.totaltime-low.label": "Only ~{rate} editing minute(s) per 1,000 words",
    "find.totaltime-low.expl": "This is on the low end for composing original text; it can reflect large blocks being pasted in, but also text written elsewhere and brought into Word.",
    "find.totaltime-low.ev": "TotalTime: {total} min, Words: {words}",

    "find.no-trace-high-revision.label": "No tracked changes or comments survive, despite {revision} recorded saves",
    "find.no-trace-high-revision.expl": "Not unusual on its own (many people never turn on Track Changes), but combined with other findings here it is also exactly what accepting-and-stripping tracked changes produces.",
    "find.no-trace-high-revision.ev": "revision: {revision}, tracked ins/del/comments: 0",

    // --- 05-generator ---
    "find.highlight-styles.label": "{count} syntax-highlighting styles ({sample}...) are defined",
    "find.highlight-styles.expl": "Pandoc's reference document defines a full set of source-code colouring styles named ...Tok. Word has no such styles, so a file containing them went through pandoc (or was made from a template that did, such as a school or journal template), whether or not it contains any code.",
    "find.highlight-styles.ev": "style ids ending in \"Tok\": {count}",

    "find.generator-styles.label": "{count} style name(s) specific to a document converter",
    "find.generator-styles.expl": "Pandoc and LaTeX-to-Word pipelines emit style names (\"Compact\", \"First Paragraph\", \"Source Code\", \"Image Caption\", ...) that Word does not create on its own. Their presence means the .docx passed through such a converter at some point, whatever it looks like now.",
    "find.generator-styles.ev": "matched styles: {styles}",

    "find.generator-styles-generic.label": "{count} style names common to document converters",
    "find.generator-styles-generic.expl": "None of these is converter-only (Word has \"Body Text\", \"Table\", ... built in), but several together match the default style set of pandoc-style exports.",
    "find.generator-styles-generic.ev": "matched styles: {styles}",

    "find.generator-styles-weak.label": "Style name(s) also used by converters: {names}",
    "find.generator-styles-weak.expl": "These are built-in Word styles that converters also emit; on their own they prove nothing.",
    "find.generator-styles-weak.ev": "matched styles: {styles}",

    "find.no-application.label": "docProps/app.xml has no Application name",
    "find.no-application.expl": "Word always records its own name here. A missing value — while not proof by itself, since some libraries copy a Word-made template that still carries this field — is consistent with a non-Word writer.",
    "find.no-application.ev": "Application: (empty)",

    "find.no-app-xml.label": "Package has no docProps/app.xml at all",
    "find.no-app-xml.expl": "Word always writes this part. Its complete absence is consistent with a package assembled by a script rather than saved from Word — though some converters add a blank one, so check the other findings too.",

    "find.latex-spaces.label": "{count} fixed-width Unicode space character(s) (U+2000 to U+200A, U+205F, U+3000) in the body text",
    "find.latex-spaces.expl": "These typographic spaces are what LaTeX and many PDF/Markdown-to-Word converters emit in place of a plain space (pandoc turns a LaTeX thin space \\, into U+2006); typing in Word rarely produces them, but pasting from a web page or PDF can.",
    "find.latex-spaces.ev": "occurrences: {count}",

    "find.math-minus.label": "{count} mathematical minus sign(s) (U+2212) in the body text",
    "find.math-minus.expl": "This is the Unicode minus used by LaTeX/MathML-derived content and by some AI-generated math notation, as opposed to the plain hyphen a keyboard produces. It also arrives with text copied from web pages and PDFs.",
    "find.math-minus.ev": "occurrences: {count}",

    "find.markdown-leftovers.label": "{count} paragraph(s) contain unconverted markup: {kinds}",
    "find.markdown-leftovers.expl": "Markup left as literal characters in the paragraph text (Markdown bold/headings/tables/code/links, pandoc citations and attributes, LaTeX commands, HTML tags) — rather than as real Word formatting/styles — suggest the text was written as Markdown (a common output format of AI chat tools) and pasted in without conversion. A person can also type these deliberately.",
    "find.markdown-leftovers.ev": "matching paragraphs: {count}",

    // --- 06-container ---
    "find.zip-real-timestamps.label": "{real}/{total} ZIP entries carry real timestamps (Word for Windows writes a 1980-01-01 placeholder)",
    "find.zip-real-timestamps.expl": "Files saved by Word for Windows have the same placeholder date in every ZIP entry. Real dates mean the package was last written by another tool (a script, converter, Google Docs/LibreOffice export, or a \"clean-up\" utility that re-zips the file). Word for Mac and other editors may legitimately differ, so compare with a file the same person made earlier.",
    "find.zip-real-timestamps.ev": "example: {example}",

    "find.zip-metadata-mismatch.label": "ZIP entry timestamps don't match the file's own \"Modified\" date (closest is ~{hours}h off)",
    "find.zip-metadata-mismatch.expl": "Parts of a .docx are written in the same instant the editor saves it, so ZIP timestamps should sit close to the Modified value in docProps/core.xml. A large gap means the package was rewritten after that save. That can be a metadata edit, but also an archive tool, mail gateway or sync client repacking an untouched file.",
    "find.zip-metadata-mismatch.ev": "Modified: {modified}, nearest ZIP entry timestamp: {nearest}",

    "find.zip-timestamp-spread.label": "ZIP entry timestamps span ~{days} day(s) within one package",
    "find.zip-timestamp-spread.expl": "A single Word save stamps every part with the same moment. A wide spread means parts were added/rewritten independently over time — consistent with manual post-processing rather than one normal save.",
    "find.zip-timestamp-spread.ev": "earliest: {earliest}, latest: {latest}",

    "find.early-docprops.label": "docProps are stored before word/document.xml and styles in the ZIP (the order converters use)",
    "find.early-docprops.expl": "Genuine Word output writes docProps near the end of the package, after the document body and its supporting parts (styles, settings, theme, fonts). Converters such as pandoc and libraries such as python-docx characteristically write docProps right after the document body. This is about how the package was assembled, not its content, so it survives simple metadata edits.",
    "find.early-docprops.ev": "ZIP order: word/document.xml=#{doc}, word/styles.xml=#{styles}, docProps=#{docProps}",

    "find.claims-word-not-word-zip.label": "File says it was saved by \"{app}\", but its ZIP container is not what Word for Windows writes",
    "find.claims-word-not-word-zip.expl": "The package container (made-by version, flag bits, timestamps) is a signature of whichever program last wrote the file. docProps/app.xml names Word, yet the container matches a different writer — typical of a file edited or generated outside Word that kept Word's metadata, including one rewritten by a metadata \"clean-up\" tool. Word for Mac and Word Online may write containers differently, so compare with a file the same person made earlier before drawing conclusions.",
    "find.claims-word-not-word-zip.ev": "first deviating entry: {sig}",

    "find.non-word-zip.label": "Package was last written by a tool other than Word for Windows{extra}",
    "find.non-word-zip.expl": "Informational: Google Docs, LibreOffice, Word for Mac and many scripts all produce different ZIP containers. Only meaningful alongside the other findings.",
    "find.non-word-zip.ev": "first deviating entry: {sig}",

    "find.crc-mismatch.label": "{count} part(s) fail their CRC checksum",
    "find.crc-mismatch.expl": "The stored checksum in the ZIP directory does not match the bytes actually in the file, so at least one part changed after the package was written: bit rot, a truncated download, or a tool that replaced content without updating the directory. Everything below is read from those damaged bytes, so treat the result with caution.",
    "find.crc-mismatch.ev": "{names}",

    "find.header-mismatch.label": "{count} ZIP {word} where the local header disagrees with the central directory",
    "find.header-mismatch.expl": "Each entry carries its flags twice: in the central directory and in front of the data. Writers always keep the two in step. A disagreement means the archive was repacked by a tool that rebuilt the index (the cheapest way to rewrite a .docx without touching its content), while editors write both copies fresh on every save. Compare the two rows it flags with the other findings.",
    "find.header-mismatch.ev": "{list}",

    "find.unparsed-parts.label": "{count} XML part(s) could not be read and were skipped",
    "find.unparsed-parts.expl": "These parts are not valid UTF-8 XML (or are damaged), so the checks above did not look inside them. The result for this file is therefore less complete.",
    "find.unparsed-parts.ev": "{list}",

    // --- 07-markup-chat ---
    "find.chat-artifacts.label": "{count} leftover(s) of a chat assistant's citation/link markup",
    "find.chat-artifacts.expl": "Strings such as \"oaicite\", \"contentReference[...]\" or【4:0†source】 are inserted by chat assistants into their answers and survive copy-paste into a document. They do not occur in text written by hand.",
    "find.chat-artifacts.ev": "{list}",

    "find.chat-link-params.label": "{count} link(s) carry a chat assistant's tracking parameter (utm_source=chatgpt.com)",
    "find.chat-link-params.expl": "Chat assistants append this parameter to the links they cite. A source an author found through such a tool keeps it, so this shows how a source was found, not that the text was generated; look at the text around the link.",
    "find.chat-link-params.ev": "{list}",

    "find.chat-phrases.label": "{count} line(s) contain chat-interface wording",
    "find.chat-phrases.expl": "Phrases like \"As an AI language model\", \"ChatGPT said:\" or \"Copy code\" come from the chat interface or its boilerplate; a quotation in the essay can legitimately contain them, so read the context.",
    "find.chat-phrases.ev": "{list}",

    "find.invisible-chars.label": "{count} invisible character(s) (zero-width space, soft hyphen, word joiner, BOM, bidi control) in the body text",
    "find.invisible-chars.expl": "These characters are invisible on screen. They arrive with text copied from web pages, PDFs and some chat tools, and Word rarely produces them by typing.",
    "find.invisible-chars.ev": "occurrences: {count}",

    // --- 08-skeleton ---
    "find.pandoc-styles-in-use.label": "{count} paragraph(s) are set in styles only pandoc-style converters create",
    "find.pandoc-styles-in-use.expl": "Styles such as \"Compact\", \"First Paragraph\", \"Table Caption\", \"Source Code\" are not part of Word's own style set. Paragraphs set in them were produced by a converter (pandoc or a tool built on its reference document), even if the file was later opened and saved in Word.",
    "find.pandoc-styles-in-use.ev": "{used}",

    "find.pandoc-tables.label": "{count} table(s) use the converter's \"Table\" style",
    "find.pandoc-tables.expl": "Word's own tables use styles such as \"Table Grid\" or \"Table Normal\"; a plain style called \"Table\" with a table-look code of 0020 or 0000 (Word writes 04A0 by default) is how pandoc writes tables.",
    "find.pandoc-tables.ev": "tblLook values: {looks}",

    "find.pandoc-bookmarks-hash.label": "{count} bookmark(s) named like a content hash",
    "find.pandoc-bookmarks-hash.expl": "Word names its automatic bookmarks _Toc…, _Ref…, _Hlk… . Underscore plus a 40-character hex string is how pandoc names anchors for tables, figures and citations.",
    "find.pandoc-bookmarks-hash.ev": "{names}",

    "find.pandoc-bookmarks-slug.label": "{count} bookmark(s) named like a lower-case heading slug ({examples})",
    "find.pandoc-bookmarks-slug.expl": "Pandoc creates one bookmark per heading from its lower-case text (\"_introduction\"). Word's automatic bookmarks use _Toc/_Ref numbers instead.",

    "find.picture-name.label": "Picture objects have a name or id that Word never assigns (\"Picture\", \"Picture 0\", \"Drawing 0\" or id 0)",
    "find.picture-name.expl": "Word numbers inserted pictures from 1 (\"Picture 1\", \"Picture 2\", ...) with ids from 1. The bare \"Picture\" is what pandoc writes, \"Picture 0\" officegen, \"Drawing 0\" with id 0 Apache POI.",
    "find.picture-name.ev": "names: {names}",

    "find.pandoc-app-string.label": "Application is \"{app}\", not a string Word itself writes",
    "find.pandoc-app-string.expl": "Word writes \"Microsoft Office Word\" in app.xml. A version-numbered \"Microsoft Word 12.0.0\" is the value stored in pandoc's reference document, which every pandoc-made .docx inherits.",
    "find.pandoc-app-string.ev": "Application: {app}",

    "find.pandoc-reference-stats.label": "Document statistics are identical to pandoc's reference document",
    "find.pandoc-reference-stats.expl": "app.xml carries Words/Characters/Paragraphs/TotalTime from the template pandoc starts every conversion from (seen in pandoc 3.13); Word recalculates them on every save, so they match the real text. A template inherited from pandoc output (for example a school or journal template) carries the same figures.",
    "find.pandoc-reference-stats.ev": "{stats}",

    "find.empty-comments-part.label": "Package contains an empty comments part",
    "find.empty-comments-part.expl": "Word does not write word/comments.xml unless the document has comments; pandoc writes an empty one.",

    "find.xml-serializer.label": "word/document.xml is serialised differently from Word",
    "find.xml-serializer.expl": "Word writes <?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?> followed by a line break, and self-closing tags without a space (\"/>\"). Pandoc omits standalone and writes \" />\"; other libraries differ again. Parts that were re-serialised by a clean-up tool will not show this.",
    "find.xml-serializer.ev": "declaration: {decl}; \" />\" tags: {spaced}/{total}",

    // --- 09-stats-history ---
    "find.stats-zero.label": "app.xml says 0 words, the text has about {actual}",
    "find.stats-zero.expl": "Word writes the real word count when it saves. Zero statistics next to text are what libraries such as python-docx and officegen leave, because they never recount.",
    "find.stats-zero.ev": "Words: 0, counted: {actual}",

    "find.stats-stale.label": "app.xml says {words} words, the text has about {actual}",
    "find.stats-stale.expl": "Word recalculates its word count on every save, so the stored figure should be close to the real one. A large gap means the text was changed or generated after the statistics were written, or the file started from a template with fixed statistics.",
    "find.stats-stale.ev": "Words: {words}, counted: {actual}",

    "find.totaltime-exceeds-span.label": "{total} editing minute(s) recorded, but only {span} minute(s) between Created and Modified",
    "find.totaltime-exceeds-span.expl": "Editing time cannot exceed the time elapsed between creation and the last save. This happens when a file is built from a template that already carries an editing time, or when dates were changed afterwards.",
    "find.totaltime-exceeds-span.ev": "TotalTime: {total} min, Created→Modified: {rawSpan} min",

    "find.core-missing-word-fields.label": "No revision number and no \"last modified by\" although the file names Word",
    "find.core-missing-word-fields.expl": "Word always writes both on save. Their absence together suggests the file was produced by a converter or script that copied Word's application name.",

    "find.run-marks-excess.label": "{share}% of text runs carry their own session id",
    "find.run-marks-excess.expl": "Word writes a session id on a run only when it differs from the paragraph's default, which is the case for roughly 5–15% of runs in ordinary documents. A share of 30% or more is also reached by honestly revised drafts (many later sessions inserting words inside old paragraphs); the tell of a re-labelling tool is that most of those marks merely repeat the paragraph's own id.",
    "find.run-marks-excess.ev": "marked runs: {marked} / {total} ({pct}%); of these equal to the paragraph's own id: {redundant}%",

    "find.run-marks-redundant.label": "{pct}% of marked runs repeat their paragraph's session id",
    "find.run-marks-redundant.expl": "Word omits a run's session id when it equals the paragraph default. Marks that repeat it are not what Word writes and point to a tool that added them.",
    "find.run-marks-redundant.ev": "marked runs: {marked}, redundant: {redundant}",

    "find.rsid-table-without-text.label": "The session table lists {sessions} editing sessions, but no paragraph carries any session id",
    "find.rsid-table-without-text.expl": "Word keeps the table and the stamps on the text in step. A long table with an unstamped body means the history was written into settings.xml without the text ever having been edited in Word.",
    "find.rsid-table-without-text.ev": "rsid in settings.xml: {sessions}, rsid in body: 0",

    "find.rsid-table-tight.label": "The session table ({table}) is barely larger than the sessions still visible in the text ({text}) after {revision} saves",
    "find.rsid-table-tight.expl": "Word never removes a session from the table, so after dozens of saves it is normally several times larger than the set of sessions that still own text (3–7× in real files). A table that matches the text one-to-one is what a tool produces when it rebuilds the table from the text.",
    "find.rsid-table-tight.ev": "ratio {ratio}",

    "find.zip-time-equals-modified.label": "Every ZIP entry carries exactly the \"Modified\" time (to the second, with :00 seconds)",
    "find.zip-time-equals-modified.expl": "Editors write ZIP timestamps when the file is saved, which differs from the metadata value by at least a second or two; a perfect match is what a tool produces when it sets the ZIP dates from the metadata afterwards.",
    "find.zip-time-equals-modified.ev": "Modified: {modified}",

    "find.unknown-application.label": "Application is \"{app}\", not a word processor the checker knows",
    "find.unknown-application.expl": "Mainstream editors identify themselves as Microsoft Word, LibreOffice, Google Docs, Pages, WPS and so on. An unfamiliar name means the file came from a tool of another kind (a generator, converter or editing utility).",
    "find.unknown-application.ev": "Application: {app}",

    "find.app-fields-missing.label": "{revision} revisions recorded, yet app.xml has neither AppVersion nor TotalTime",
    "find.app-fields-missing.expl": "Word writes both on every save. A high revision count without them means the revision number was set by something other than Word.",

    // --- 10-traces ---
    "find.generator-name.label": "The document properties name a document-generating library",
    "find.generator-name.expl": "Some libraries write their own name into creator, description or Application (python-docx, officegen, Apache POI, html-to-docx, ...). A file that says so was produced by that library, however it looks. The author may also have edited the file afterwards, so read it together with the other rows.",
    "find.generator-name.ev": "{names}",

    "find.template-core-dates.label": "Created/Modified is 2013-12-23 23:15 UTC, the date baked into python-docx's default template",
    "find.template-core-dates.expl": "Files made with python-docx keep this fixed date unless the author sets their own. Other tools built on that template inherit it.",
    "find.template-core-dates.ev": "created: {created}, modified: {modified}",

    "find.alt-chunk.label": "The body is an embedded HTML/MHTML chunk (altChunk), not Word content",
    "find.alt-chunk.expl": "Word imports such a chunk only when the file is opened. Libraries such as html-docx-js build a .docx by wrapping a web page this way instead of writing real paragraphs and styles.",
    "find.alt-chunk.ev": "{names}",

    "find.zip-directory-entries.label": "The ZIP contains {count} directory {word} ({names})",
    "find.zip-directory-entries.expl": "Word does not store folder entries in a .docx. They are added by general-purpose ZIP libraries (JSZip/PizZip and similar), which means the package was written or re-written by such a tool.",

    "find.content-types-not-first.label": "[Content_Types].xml is not the first ZIP entry (it is #{index}, first is {first})",
    "find.content-types-not-first.expl": "Word and most Office-aware writers put [Content_Types].xml first; some JavaScript and Java libraries do not.",

    "find.zip-mixed-timestamps.label": "{ph} ZIP entries carry Word's 1980 placeholder date and {real} carry real dates",
    "find.zip-mixed-timestamps.expl": "A package saved by Word has the placeholder everywhere. A mixture means some parts were rewritten by another tool afterwards (typical of template-filling libraries that replace document.xml, settings and docProps in a Word-made template).",

    "find.zip-stored-xml.label": "{count} XML part(s) are stored without compression",
    "find.zip-stored-xml.expl": "Word deflates XML parts and stores only already-compressed media uncompressed. Writers that store XML uncompressed are usually JavaScript HTML-to-docx libraries.",
    "find.zip-stored-xml.ev": "{names}",

    "find.missing-standard-parts.label": "Standard Word parts are missing: {missing}",
    "find.missing-standard-parts.expl": "Word always writes styles, settings, fonts and theme. A package without several of them was assembled by a library that writes only what the text needs (Apache POI, html-to-docx and similar).",

    "find.no-core-xml.label": "Package has no docProps/core.xml",
    "find.no-core-xml.expl": "Word always writes it (author, dates, revision). Its absence is typical of HTML-to-docx libraries.",

    "find.core-no-modified.label": "core.xml has no \"Modified\" date",
    "find.core-no-modified.expl": "Word writes the modification date on every save; Apache POI and some other libraries write only creator and created.",

    "find.app-xml-minimal.label": "app.xml holds only {count} element(s)",
    "find.app-xml-minimal.expl": "Word writes about fifteen fields (pages, words, characters, template, company, version, ...). A near-empty app.xml comes from a library that writes just the application name.",

    "find.no-sectpr.label": "The body has no section properties (w:sectPr)",
    "find.no-sectpr.expl": "Word ends every document body with page size, margins and orientation. Libraries that write only paragraphs (Apache POI, officegen without options) omit it.",

    "find.toggle-val-on.label": "Formatting toggles are written as w:val=\"on\"",
    "find.toggle-val-on.expl": "Word writes <w:b/> (or val=\"1\"/\"true\"); the literal \"on\" is how Apache POI writes bold and italics.",

    "find.dangling-relationships.label": "{count} relationship(s) point to parts that are not in the package",
    "find.dangling-relationships.expl": "Word never writes a relationship file for a missing part or a link to a missing target. Libraries that copy or generate relationship files without the parts they describe do (officegen leaves header/footer .rels without the header/footer).",
    "find.dangling-relationships.ev": "{list}",

    "find.preserve-on-all-text.label": "{preserve} of {total} text elements carry xml:space=\"preserve\" although they have no leading, trailing or double space",
    "find.preserve-on-all-text.expl": "Word adds the attribute only to text that starts or ends with a space (or contains runs of spaces). Putting it on text that needs no protection is how converters and template engines (pandoc, docxtpl, docxtemplater) write the runs they produce.",

    "find.mixed-xml-declarations.label": "XML parts use {count} different declaration styles",
    "find.mixed-xml-declarations.expl": "Word writes the same declaration in every part. Parts with different quoting, standalone flag or line break were written by different programs, i.e. some of the parts were replaced after Word saved the file.",
    "find.mixed-xml-declarations.ev": "{list}",

    "find.unfilled-values.label": "{count} line(s) show a literal \"undefined\"/\"null\"/\"NaN\" after a label",
    "find.unfilled-values.expl": "Template engines such as docxtemplater print \"undefined\" where a value was not supplied. An essay about programming can quote the word too, so read the line.",
    "find.unfilled-values.ev": "{list}",

    // --- check runner ---
    "find.check-error.label": "A check could not run ({fn})",
    "find.check-error.expl": "An unexpected error stopped this check, so its result is missing from this report. Do not read an absence of findings as a clean result.",
    "find.check-error.ev": "{err}"
  },

  ru: {
    // --- 04-revision ---
    "find.no-rsid.label": "Ни одного идентификатора сеанса редактирования в документе",
    "find.no-rsid.expl": "Word помечает каждый абзац и каждый фрагмент, которых касается, идентификатором сеанса w:rsid*. Google Docs, LibreOffice и многие другие редакторы этого не делают, поэтому сигнал важен, только когда файл называет Word своим редактором. В таком случае тело документа без единого такого идентификатора согласуется с тем, что XML напрямую записал конвертер или скрипт.",
    "find.no-rsid.ev": "Атрибутов w:rsid* найдено: 0 (по всем частям word/*.xml); Application: {app}",

    "find.body-no-rsid.label": "Абзацев тела без идентификатора сеанса: {bare} из {total}",
    "find.body-no-rsid.expl": "Word помечает каждый создаваемый абзац идентификатором сеанса (w:rsidR), в котором он набран. Если идентификаторы сеансов есть только в остатках шаблона (стили, параметры раздела), а в абзацах тела их нет, это согласуется с текстом, записанным в файл программой (python-docx и подобные библиотеки этот атрибут никогда не ставят). Редакторы, отличные от Word (Google Docs, LibreOffice), тоже его опускают, поэтому сигнал силён, только когда файл называет Word своим редактором.",
    "find.body-no-rsid.ev": "Абзацев с rsidR: {withRsid} / {total}; различных значений rsid в остальном пакете: {distinct}; Application: {app}",

    "find.rsid-revision-ratio.label": "Записанных сохранений: {revision}, а различных сеансов редактирования всего: {sessions}",
    "find.rsid-revision-ratio.expl": "cp:revision увеличивается в Word при каждом сохранении; в настоящих файлах на каждый сеанс работы накапливается идентификатор сеанса, поэтому большой разрыв между числом сохранений и числом различных идентификаторов сеансов говорит о том, что сохранения были не настоящими интерактивными сеансами Word либо идентификаторы сеансов переписали задним числом.",
    "find.rsid-revision-ratio.ev": "различных значений rsid: {distinct}, cp:revision: {revision}",

    "find.no-rsid-table.label": "В word/settings.xml нет таблицы rsid",
    "find.no-rsid-table.expl": "Word ведёт в settings.xml постоянно пополняемую таблицу всех идентификаторов сеансов, которые когда-либо использовал, помимо проставления их в абзацах. Текст с идентификаторами сеансов, которых нет в этой таблице, не согласуется с тем, как Word на самом деле записывает файл.",
    "find.no-rsid-table.ev": "значений rsid в тексте: {distinct}, значений rsid в таблице settings.xml: 0",

    "find.rsid-table-incomplete.label": "Идентификаторов сеансов, которых нет в settings.xml: {n}",
    "find.rsid-table-incomplete.expl": "Каждый идентификатор сеанса, который Word ставит на текст, также добавляется в таблицу settings.xml; идентификаторы, присутствующие в теле, но отсутствующие в этой таблице — структурная несогласованность.",
    "find.rsid-table-incomplete.ev": "нет в таблице: {list}",

    "find.created-after-modified.label": "Дата «Создан» позже даты «Изменён»",
    "find.created-after-modified.expl": "В docProps/core.xml дата изменения раньше даты создания. Нормальная работа в Word такого не даёт; это может быть следствием правки дат вручную или программой либо проблемы с часами или часовым поясом на машине автора.",
    "find.created-after-modified.ev": "created: {created}, modified: {modified}",

    "find.totaltime-near-zero.label": "TotalTime: {total} мин · слов в документе: {words}",
    "find.totaltime-near-zero.expl": "TotalTime в app.xml — собственный счётчик Word, суммирующий время редактирования по всем сеансам. Почти нулевое значение у содержательного документа может согласовываться с содержимым, вставленным за один раз, но и с файлом, сконвертированным или пересохранённым другой программой.",
    "find.totaltime-near-zero.ev": "TotalTime: {total} мин, Words: {words}",

    "find.totaltime-low.label": "Всего ~{rate} мин редактирования на 1 000 слов",
    "find.totaltime-low.expl": "Это мало для написания оригинального текста; так бывает при вставке крупных блоков, но и когда текст написан в другом месте и перенесён в Word.",
    "find.totaltime-low.ev": "TotalTime: {total} мин, Words: {words}",

    "find.no-trace-high-revision.label": "Ни отслеживаемых правок, ни комментариев не осталось, хотя сохранений: {revision}",
    "find.no-trace-high-revision.expl": "Само по себе не редкость (многие никогда не включают режим отслеживаемых правок), но вместе с другими находками здесь это ровно то, что получается, если принять и очистить отслеживаемые правки.",
    "find.no-trace-high-revision.ev": "revision: {revision}, отслеживаемых вставок/удалений/комментариев: 0",

    // --- 05-generator ---
    "find.highlight-styles.label": "Определено стилей подсветки синтаксиса: {count} ({sample}…)",
    "find.highlight-styles.expl": "Эталонный документ pandoc определяет полный набор стилей раскраски исходного кода с именами ...Tok. В Word таких стилей нет, поэтому файл с ними прошёл через pandoc (или сделан из шаблона, который через него прошёл, например из вузовского или журнального шаблона), независимо от того, есть ли в нём код.",
    "find.highlight-styles.ev": "id стилей, оканчивающихся на «Tok»: {count}",

    "find.generator-styles.label": "Стилевых имён, характерных для конвертера документов: {count}",
    "find.generator-styles.expl": "Pandoc и конвейеры LaTeX-to-Word порождают имена стилей («Compact», «First Paragraph», «Source Code», «Image Caption», …), которых Word сам не создаёт. Их наличие означает, что .docx в какой-то момент прошёл через такой конвертер, как бы он ни выглядел сейчас.",
    "find.generator-styles.ev": "совпавших стилей: {styles}",

    "find.generator-styles-generic.label": "Стилевых имён, обычных для конвертеров документов: {count}",
    "find.generator-styles-generic.expl": "Ни одно из них не встречается только у конвертеров (в Word есть встроенные «Body Text», «Table», …), но несколько вместе совпадают с набором стилей по умолчанию у экспорта в стиле pandoc.",
    "find.generator-styles-generic.ev": "совпавших стилей: {styles}",

    "find.generator-styles-weak.label": "Стилевые имена, которые используют и конвертеры: {names}",
    "find.generator-styles-weak.expl": "Это встроенные стили Word, которые также выводят конвертеры; сами по себе они ничего не доказывают.",
    "find.generator-styles-weak.ev": "совпавших стилей: {styles}",

    "find.no-application.label": "В docProps/app.xml нет имени Application",
    "find.no-application.expl": "Word всегда записывает здесь своё имя. Отсутствие значения — хотя само по себе это не доказательство, ведь некоторые библиотеки копируют шаблон, сделанный в Word, и поле в нём сохраняется — согласуется с редактором, отличным от Word.",
    "find.no-application.ev": "Application: (пусто)",

    "find.no-app-xml.label": "В пакете вообще нет docProps/app.xml",
    "find.no-app-xml.expl": "Word всегда записывает эту часть. Её полное отсутствие согласуется с пакетом, собранным скриптом, а не сохранённым из Word — впрочем, некоторые конвертеры добавляют пустую, так что проверьте и другие находки.",

    "find.latex-spaces.label": "Символов-пробелов фиксированной ширины Unicode (U+2000–U+200A, U+205F, U+3000) в тексте тела: {count}",
    "find.latex-spaces.expl": "Это типографские пробелы, которые LaTeX и многие конвертеры PDF/Markdown-to-Word ставят вместо обычного пробела (pandoc превращает тонкий пробел LaTeX \\, в U+2006); при наборе в Word они появляются редко, но при вставке с веб-страницы или из PDF — могут.",
    "find.latex-spaces.ev": "вхождений: {count}",

    "find.math-minus.label": "Знаков математического минуса (U+2212) в тексте тела: {count}",
    "find.math-minus.expl": "Это минус Unicode, который используют материалы на основе LaTeX/MathML и часть формул, сгенерированных ИИ, в отличие от обычного дефиса на клавиатуре. Он также приходит с текстом, скопированным с веб-страниц и из PDF.",
    "find.math-minus.ev": "вхождений: {count}",

    "find.markdown-leftovers.label": "Абзацев с неконвертированной разметкой: {count} ({kinds})",
    "find.markdown-leftovers.expl": "Разметка, оставшаяся в тексте абзаца буквальными символами (жирный текст, заголовки, таблицы, код и ссылки Markdown, цитаты и атрибуты pandoc, команды LaTeX, теги HTML), а не настоящим форматированием или стилями Word, говорит о том, что текст написан как Markdown (частый формат вывода ИИ-чатов) и вставлен без конвертации. Человек тоже может набрать такое намеренно.",
    "find.markdown-leftovers.ev": "совпавших абзацев: {count}",

    // --- 06-container ---
    "find.zip-real-timestamps.label": "ZIP-записей с настоящими метками времени: {real} из {total} (Word для Windows пишет заглушку 1980-01-01)",
    "find.zip-real-timestamps.expl": "У файлов, сохранённых Word для Windows, во всех ZIP-записях одна и та же дата-заглушка. Настоящие даты означают, что пакет в последний раз записал другой инструмент (скрипт, конвертер, экспорт из Google Docs/LibreOffice или инструмент очистки, пересобирающий архив). Word для Mac и другие редакторы могут законно отличаться, поэтому сравните с файлом, который тот же человек сделал раньше.",
    "find.zip-real-timestamps.ev": "пример: {example}",

    "find.zip-metadata-mismatch.label": "Метки времени ZIP-записей не совпадают с датой «Изменён» самого файла (ближайшая отличается примерно на {hours} ч)",
    "find.zip-metadata-mismatch.expl": "Части .docx записываются в тот же момент, когда редактор сохраняет файл, поэтому метки времени ZIP должны быть близки к значению Modified в docProps/core.xml. Большой разрыв означает, что пакет перезаписали после этого сохранения. Это может быть правка метаданных, но и архиватор, почтовый шлюз или клиент синхронизации, пересобравшие нетронутый файл.",
    "find.zip-metadata-mismatch.ev": "Modified: {modified}, ближайшая метка ZIP-записи: {nearest}",

    "find.zip-timestamp-spread.label": "Метки времени ZIP-записей разнятся примерно на {days} сут внутри одного пакета",
    "find.zip-timestamp-spread.expl": "Одно сохранение в Word ставит всем частям один и тот же момент. Большой разброс означает, что части добавляли или переписывали независимо со временем — это согласуется с ручной постобработкой, а не с одним обычным сохранением.",
    "find.zip-timestamp-spread.ev": "самая ранняя: {earliest}, самая поздняя: {latest}",

    "find.early-docprops.label": "docProps хранятся в ZIP перед word/document.xml и styles (порядок конвертеров)",
    "find.early-docprops.expl": "Настоящий вывод Word пишет docProps ближе к концу пакета, после тела документа и его вспомогательных частей (стили, параметры, тема, шрифты). Конвертеры вроде pandoc и библиотеки вроде python-docx характерно пишут docProps сразу после тела документа. Речь о том, как собран пакет, а не о его содержимом, поэтому это переживает простую правку метаданных.",
    "find.early-docprops.ev": "порядок в ZIP: word/document.xml=#{doc}, word/styles.xml=#{styles}, docProps=#{docProps}",

    "find.claims-word-not-word-zip.label": "Файл говорит, что его сохранила программа «{app}», но его ZIP-контейнер не тот, что пишет Word для Windows",
    "find.claims-word-not-word-zip.expl": "Контейнер пакета (версия программы, флаги, метки времени) — подпись программы, записавшей файл последней. docProps/app.xml называет Word, но контейнер соответствует другому редактору — типично для файла, отредактированного или созданного вне Word с сохранением метаданных Word, в том числе перезаписанного инструментом очистки метаданных. Word для Mac и Word Online могут писать контейнер иначе, поэтому, прежде чем делать выводы, сравните с файлом, который тот же человек сделал раньше.",
    "find.claims-word-not-word-zip.ev": "первая отклоняющаяся запись: {sig}",

    "find.non-word-zip.label": "Пакет в последний раз записан инструментом, отличным от Word для Windows{extra}",
    "find.non-word-zip.expl": "Информационно: Google Docs, LibreOffice, Word для Mac и множество скриптов дают разные ZIP-контейнеры. Имеет смысл только вместе с другими находками.",
    "find.non-word-zip.ev": "первая отклоняющаяся запись: {sig}",

    "find.crc-mismatch.label": "Частей с неверной контрольной суммой CRC: {count}",
    "find.crc-mismatch.expl": "Сохранённая в каталоге ZIP контрольная сумма не совпадает с байтами в файле, поэтому хотя бы одна часть изменилась после записи пакета: порча битов, обрезанное скачивание или инструмент, заменивший содержимое без обновления каталога. Всё ниже прочитано из этих повреждённых байтов, так что относитесь к результату осторожно.",
    "find.crc-mismatch.ev": "{names}",

    "find.header-mismatch.label": "ZIP-записей, где локальный заголовок расходится с центральным каталогом: {count}",
    "find.header-mismatch.expl": "Каждая запись несёт свои флаги дважды: в центральном каталоге и перед данными. Редакторы всегда держат обе копии согласованными. Расхождение означает, что архив пересобрал инструмент, перестраивавший только индекс (самый дешёвый способ переписать .docx, не трогая содержимое), тогда как редакторы пишут обе копии заново при каждом сохранении. Сравните две отмеченные строки с другими находками.",
    "find.header-mismatch.ev": "{list}",

    "find.unparsed-parts.label": "XML-частей, которые не удалось прочитать и которые пропущены: {count}",
    "find.unparsed-parts.expl": "Эти части не являются корректным UTF-8 XML (или повреждены), так что проверки выше не заглядывали внутрь них. Поэтому результат по этому файлу неполон.",
    "find.unparsed-parts.ev": "{list}",

    // --- 07-markup-chat ---
    "find.chat-artifacts.label": "Остатков разметки цитат и ссылок чат-ассистента: {count}",
    "find.chat-artifacts.expl": "Строки вроде «oaicite», «contentReference[...]» или 【4:0†source】 вставляют в свои ответы чат-ассистенты, и они переживают копирование в документ. В тексте, набранном вручную, их не бывает.",
    "find.chat-artifacts.ev": "{list}",

    "find.chat-link-params.label": "Ссылок с трекинговым параметром чат-ассистента (utm_source=chatgpt.com): {count}",
    "find.chat-link-params.expl": "Чат-ассистенты добавляют этот параметр к ссылкам, которые цитируют. Источник, найденный автором через такой инструмент, его сохраняет, так что это показывает, как найден источник, а не то, что текст сгенерирован; смотрите на текст вокруг ссылки.",
    "find.chat-link-params.ev": "{list}",

    "find.chat-phrases.label": "Строк с формулировками чат-интерфейса: {count}",
    "find.chat-phrases.expl": "Фразы вроде «As an AI language model», «ChatGPT said:» или «Copy code» приходят из чат-интерфейса или его шаблонных вставок; цитата в работе может законно их содержать, поэтому читайте контекст.",
    "find.chat-phrases.ev": "{list}",

    "find.invisible-chars.label": "Невидимых символов (пробел нулевой ширины, мягкий перенос, word joiner, BOM, управляющий bidi) в тексте тела: {count}",
    "find.invisible-chars.expl": "Эти символы не видны на экране. Они приходят с текстом, скопированным с веб-страниц, из PDF и из некоторых чат-инструментов, а при наборе в Word появляются редко.",
    "find.invisible-chars.ev": "вхождений: {count}",

    // --- 08-skeleton ---
    "find.pandoc-styles-in-use.label": "Абзацев в стилях, которые создают только конвертеры в духе pandoc: {count}",
    "find.pandoc-styles-in-use.expl": "Стили вроде «Compact», «First Paragraph», «Table Caption», «Source Code» не входят в собственный набор стилей Word. Абзацы в них создал конвертер (pandoc или инструмент на основе его эталонного документа), даже если потом файл открыли и сохранили в Word.",
    "find.pandoc-styles-in-use.ev": "{used}",

    "find.pandoc-tables.label": "Таблиц в стиле «Table», который ставит конвертер: {count}",
    "find.pandoc-tables.expl": "Собственные таблицы Word используют стили вроде «Table Grid» или «Table Normal»; простой стиль с именем «Table» и кодом табличного вида 0020 или 0000 (по умолчанию Word пишет 04A0) — так таблицы записывает pandoc.",
    "find.pandoc-tables.ev": "значения tblLook: {looks}",

    "find.pandoc-bookmarks-hash.label": "Закладок с именем вроде хеша содержимого: {count}",
    "find.pandoc-bookmarks-hash.expl": "Автоматические закладки Word называет _Toc…, _Ref…, _Hlk…. Подчёркивание и 40-символьная шестнадцатеричная строка — так pandoc называет якоря для таблиц, рисунков и цитат.",
    "find.pandoc-bookmarks-hash.ev": "{names}",

    "find.pandoc-bookmarks-slug.label": "Закладок с именем вроде slug заголовка в нижнем регистре: {count} ({examples})",
    "find.pandoc-bookmarks-slug.expl": "Pandoc создаёт по одной закладке на каждый заголовок из его текста в нижнем регистре («_introduction»). Автоматические закладки Word вместо этого используют номера _Toc/_Ref.",

    "find.picture-name.label": "У объектов-рисунков имя или id, которых Word никогда не присваивает («Picture», «Picture 0», «Drawing 0» или id 0)",
    "find.picture-name.expl": "Word нумерует вставленные рисунки начиная с 1 («Picture 1», «Picture 2», …) и ставит id от 1. Голое «Picture» пишет pandoc, «Picture 0» — officegen, «Drawing 0» с id 0 — Apache POI.",
    "find.picture-name.ev": "имена: {names}",

    "find.pandoc-app-string.label": "Application равен «{app}» — Word сам такую строку не пишет",
    "find.pandoc-app-string.expl": "В app.xml Word пишет «Microsoft Office Word». Строка «Microsoft Word 12.0.0» с номером версии — значение из эталонного документа pandoc, которое наследует каждый сделанный им .docx.",
    "find.pandoc-app-string.ev": "Application: {app}",

    "find.pandoc-reference-stats.label": "Статистика документа совпадает с эталонным документом pandoc",
    "find.pandoc-reference-stats.expl": "В app.xml числа Words/Characters/Paragraphs/TotalTime взяты из шаблона, с которого pandoc начинает каждое преобразование (так в pandoc 3.13); Word пересчитывает их при каждом сохранении, поэтому они совпадают с реальным текстом. Шаблон, унаследованный от вывода pandoc (например, вузовский или журнальный), несёт те же цифры.",
    "find.pandoc-reference-stats.ev": "{stats}",

    "find.empty-comments-part.label": "В пакете есть пустая часть комментариев",
    "find.empty-comments-part.expl": "Word не пишет word/comments.xml, если в документе нет комментариев; pandoc пишет пустую.",

    "find.xml-serializer.label": "word/document.xml сериализован не так, как это делает Word",
    "find.xml-serializer.expl": "Word пишет <?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"yes\"?> и перевод строки после него, а самозакрывающиеся теги — без пробела («/>»). Pandoc опускает standalone и пишет « />»; другие библиотеки пишут иначе. Части, которые пересобрал инструмент очистки, этого не покажут.",
    "find.xml-serializer.ev": "объявление: {decl}; тегов « />»: {spaced}/{total}",

    // --- 09-stats-history ---
    "find.stats-zero.label": "app.xml сообщает 0 слов, а в тексте их около {actual}",
    "find.stats-zero.expl": "Word записывает реальное число слов при сохранении. Нулевая статистика рядом с текстом остаётся от библиотек вроде python-docx и officegen: они никогда не пересчитывают.",
    "find.stats-zero.ev": "Words: 0, насчитано: {actual}",

    "find.stats-stale.label": "app.xml сообщает слов: {words}, а в тексте их около {actual}",
    "find.stats-stale.expl": "Word пересчитывает число слов при каждом сохранении, поэтому записанное значение должно быть близко к реальному. Большой разрыв означает, что текст изменили или сгенерировали после записи статистики либо файл начался с шаблона с фиксированной статистикой.",
    "find.stats-stale.ev": "Words: {words}, насчитано: {actual}",

    "find.totaltime-exceeds-span.label": "Записано минут редактирования: {total}, а между «Создан» и «Изменён» всего {span} мин",
    "find.totaltime-exceeds-span.expl": "Время редактирования не может превышать промежуток от создания до последнего сохранения. Так бывает, когда файл собран из шаблона, уже несущего время редактирования, или когда даты изменили задним числом.",
    "find.totaltime-exceeds-span.ev": "TotalTime: {total} мин, «Создан»→«Изменён»: {rawSpan} мин",

    "find.core-missing-word-fields.label": "Нет ни номера ревизии, ни «Кем изменён», хотя файл называет Word",
    "find.core-missing-word-fields.expl": "Word всегда пишет и то и другое при сохранении. Их одновременное отсутствие говорит о том, что файл создал конвертер или скрипт, скопировавший имя приложения Word.",

    "find.run-marks-excess.label": "Фрагментов текста со своим идентификатором сеанса: {share}%",
    "find.run-marks-excess.expl": "Word ставит идентификатор сеанса на фрагмент, только когда он отличается от заданного по умолчанию для абзаца — так примерно у 5–15% фрагментов в обычных документах. Доли в 30% и больше достигают и честно правившиеся черновики (много поздних сеансов вставляет слова внутрь старых абзацев); признак инструмента переразметки — то, что большинство этих меток лишь повторяет собственный id абзаца.",
    "find.run-marks-excess.ev": "помеченных фрагментов: {marked} / {total} ({pct}%); из них совпадают с собственным id абзаца: {redundant}%",

    "find.run-marks-redundant.label": "Помеченных фрагментов, повторяющих идентификатор сеанса своего абзаца: {pct}%",
    "find.run-marks-redundant.expl": "Word опускает идентификатор сеанса фрагмента, если он совпадает с заданным по умолчанию для абзаца. Метки, которые его повторяют, Word не пишет — их добавил какой-то инструмент.",
    "find.run-marks-redundant.ev": "помеченных фрагментов: {marked}, избыточных: {redundant}",

    "find.rsid-table-without-text.label": "Сеансов редактирования в таблице: {sessions}, но ни один абзац не несёт идентификатора сеанса",
    "find.rsid-table-without-text.expl": "Word держит таблицу и метки на тексте согласованными. Длинная таблица при теле без меток означает, что историю записали в settings.xml, хотя текст никогда не правили в Word.",
    "find.rsid-table-without-text.ev": "rsid в settings.xml: {sessions}, rsid в теле: 0",

    "find.rsid-table-tight.label": "Таблица сеансов ({table}) едва больше сеансов, ещё видимых в тексте ({text}), после сохранений: {revision}",
    "find.rsid-table-tight.expl": "Word никогда не удаляет сеанс из таблицы, поэтому после десятков сохранений она обычно в несколько раз больше набора сеансов, которым ещё принадлежит текст (в настоящих файлах — в 3–7 раз). Таблица, совпадающая с текстом один к одному — это то, что получается у инструмента, пересобирающего таблицу из текста.",
    "find.rsid-table-tight.ev": "отношение {ratio}",

    "find.zip-time-equals-modified.label": "Каждая ZIP-запись несёт ровно время «Изменён» (до секунды, с секундами :00)",
    "find.zip-time-equals-modified.expl": "Редакторы пишут метки времени ZIP при сохранении файла, и они отличаются от значения в метаданных хотя бы на секунду-две; точное совпадение получается у инструмента, который потом выставляет даты ZIP из метаданных.",
    "find.zip-time-equals-modified.ev": "Modified: {modified}",

    "find.unknown-application.label": "Application равен «{app}» — это не текстовый редактор, известный проверке",
    "find.unknown-application.expl": "Распространённые редакторы называют себя Microsoft Word, LibreOffice, Google Docs, Pages, WPS и т. п. Незнакомое имя означает, что файл создал инструмент другого рода (генератор, конвертер или утилита правки).",
    "find.unknown-application.ev": "Application: {app}",

    "find.app-fields-missing.label": "Записано ревизий: {revision}, но в app.xml нет ни AppVersion, ни TotalTime",
    "find.app-fields-missing.expl": "Word пишет и то и другое при каждом сохранении. Большое число ревизий без них означает, что номер ревизии выставил кто-то, кроме Word.",

    // --- 10-traces ---
    "find.generator-name.label": "Свойства документа называют библиотеку-генератор",
    "find.generator-name.expl": "Некоторые библиотеки пишут собственное имя в creator, description или Application (python-docx, officegen, Apache POI, html-to-docx, …). Файл, который так о себе говорит, создан этой библиотекой, как бы он ни выглядел. Автор мог потом отредактировать файл, поэтому читайте эту строку вместе с остальными.",
    "find.generator-name.ev": "{names}",

    "find.template-core-dates.label": "Created/Modified равен 2013-12-23 23:15 UTC — дате, зашитой в шаблон python-docx по умолчанию",
    "find.template-core-dates.expl": "Файлы, сделанные в python-docx, хранят эту фиксированную дату, если автор не задал свою. Другие инструменты на этом шаблоне наследуют её.",
    "find.template-core-dates.ev": "created: {created}, modified: {modified}",

    "find.alt-chunk.label": "Тело — встроенный фрагмент HTML/MHTML (altChunk), а не содержимое Word",
    "find.alt-chunk.expl": "Word импортирует такой фрагмент, только когда файл открывают. Библиотеки вроде html-docx-js собирают .docx, заворачивая веб-страницу этим способом вместо настоящих абзацев и стилей.",
    "find.alt-chunk.ev": "{names}",

    "find.zip-directory-entries.label": "В ZIP есть записи-каталоги: {count} ({names})",
    "find.zip-directory-entries.expl": "Word не хранит папки как записи в .docx. Их добавляют универсальные ZIP-библиотеки (JSZip/PizZip и подобные), а значит, пакет записал или перезаписал такой инструмент.",

    "find.content-types-not-first.label": "[Content_Types].xml не первая запись ZIP (она #{index}, первая — {first})",
    "find.content-types-not-first.expl": "Word и большинство средств, знающих Office, ставят [Content_Types].xml первой; некоторые библиотеки JavaScript и Java этого не делают.",

    "find.zip-mixed-timestamps.label": "ZIP-записей с заглушкой Word 1980 года: {ph}, с настоящими датами: {real}",
    "find.zip-mixed-timestamps.expl": "В пакете, сохранённом Word, заглушка стоит везде. Смесь означает, что некоторые части потом переписал другой инструмент (типично для библиотек заполнения шаблонов, заменяющих document.xml, settings и docProps в шаблоне, сделанном в Word).",

    "find.zip-stored-xml.label": "XML-частей без сжатия: {count}",
    "find.zip-stored-xml.expl": "Word сжимает XML-части и хранит без сжатия только уже сжатые медиаданные. Инструменты, хранящие XML без сжатия, обычно библиотеки JavaScript HTML-to-docx.",
    "find.zip-stored-xml.ev": "{names}",

    "find.missing-standard-parts.label": "Нет стандартных частей Word: {missing}",
    "find.missing-standard-parts.expl": "Word всегда пишет стили, параметры, шрифты и тему. Пакет без нескольких из них собрала библиотека, пишущая только то, что нужно тексту (Apache POI, html-to-docx и подобные).",

    "find.no-core-xml.label": "В пакете нет docProps/core.xml",
    "find.no-core-xml.expl": "Word всегда его пишет (автор, даты, ревизия). Его отсутствие типично для библиотек HTML-to-docx.",

    "find.core-no-modified.label": "В core.xml нет даты «Изменён»",
    "find.core-no-modified.expl": "Word пишет дату изменения при каждом сохранении; Apache POI и некоторые другие библиотеки пишут только creator и created.",

    "find.app-xml-minimal.label": "В app.xml всего элементов: {count}",
    "find.app-xml-minimal.expl": "Word пишет около пятнадцати полей (страницы, слова, символы, шаблон, компания, версия, …). Почти пустой app.xml получается у библиотеки, которая пишет только имя приложения.",

    "find.no-sectpr.label": "В теле нет свойств раздела (w:sectPr)",
    "find.no-sectpr.expl": "Word завершает тело каждого документа размером страницы, полями и ориентацией. Библиотеки, пишущие только абзацы (Apache POI, officegen без опций), их опускают.",

    "find.toggle-val-on.label": "Переключатели форматирования записаны как w:val=\"on\"",
    "find.toggle-val-on.expl": "Word пишет <w:b/> (или val=\"1\"/\"true\"); буквальное «on» — так Apache POI записывает полужирный и курсив.",

    "find.dangling-relationships.label": "Связей, указывающих на части, которых нет в пакете: {count}",
    "find.dangling-relationships.expl": "Word никогда не пишет файл связей для отсутствующей части или ссылку на отсутствующую цель. Это делают библиотеки, которые копируют или генерируют файлы связей без описываемых частей (officegen оставляет .rels для колонтитула без самого колонтитула).",
    "find.dangling-relationships.ev": "{list}",

    "find.preserve-on-all-text.label": "Атрибут xml:space=\"preserve\" стоит у {preserve} из {total} текстовых элементов, хотя пробелов по краям или двойных в них нет",
    "find.preserve-on-all-text.expl": "Word добавляет атрибут только тексту, который начинается или заканчивается пробелом (или содержит серии пробелов). Ставить его на текст, которому нечего защищать — так пишут фрагменты, которые порождают конвертеры и шаблонизаторы (pandoc, docxtpl, docxtemplater).",

    "find.mixed-xml-declarations.label": "XML-части используют разные стили объявления: {count}",
    "find.mixed-xml-declarations.expl": "Word пишет одно и то же объявление во всех частях. Части с другими кавычками, флагом standalone или переводом строки записали разные программы, то есть некоторые части заменили после того, как Word сохранил файл.",
    "find.mixed-xml-declarations.ev": "{list}",

    "find.unfilled-values.label": "Строк с буквальными «undefined»/«null»/«NaN» после метки: {count}",
    "find.unfilled-values.expl": "Шаблонизаторы вроде docxtemplater печатают «undefined» там, где значение не передали. Работа о программировании тоже может цитировать это слово, поэтому читайте строку.",
    "find.unfilled-values.ev": "{list}",

    // --- check runner ---
    "find.check-error.label": "Проверка не смогла выполниться ({fn})",
    "find.check-error.expl": "Неожиданная ошибка остановила эту проверку, поэтому её результата нет в отчёте. Не считайте отсутствие находок чистым результатом.",
    "find.check-error.ev": "{err}"
  }
});
