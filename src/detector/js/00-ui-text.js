// Page chrome for the detector (en/ru). The `en` values reproduce the strings
// index.html and 12-ui.js used to carry inline, byte for byte.
I18N.register({
  en: {
    "dt.disclaimer.lead": "Read this before acting on anything below.",
    "dt.disclaimer.body": "Every row here is a measurable property of the file, not a diagnosis. Genuine files sometimes trip one heuristic; laundered files sometimes trip none. Use this to decide whether a conversation with the student is warranted — never as a standalone basis for an accusation or a grade decision.",

    "dt.summary.bad.one": "{count} strong signal",
    "dt.summary.bad.other": "{count} strong signals",
    "dt.summary.warn.one": "{count} weaker signal",
    "dt.summary.warn.other": "{count} weaker signals",
    "dt.summary.info": "{count} informational",
    "dt.summary.none": "No signals found",
    "dt.empty": "Nothing in this battery of checks fired. That is useful context, not a clean bill: it only means this file did not trip these particular heuristics.",
    "dt.heurBadge": "heuristic",

    "dt.report.head": "DOCX Provenance Checker — {file}",
    "dt.report.footer": "Signals for a conversation, not proof of misconduct.",
    "dt.report.severity": "[{severity}{heur}] {label}",
    "dt.report.heurSuffix": "/heuristic",

    "dt.sev.bad": "BAD",
    "dt.sev.warn": "WARN",
    "dt.sev.info": "INFO",
    "dt.sev.ok": "OK",

    "dt.checkError.label": "A check could not run ({fn})",
    "dt.checkError.expl": "An unexpected error stopped this check, so its result is missing from this report. Do not read an absence of findings as a clean result.",

    "dt.err.noContentTypes": "Not a Word document — no [Content_Types].xml.",
    "dt.err.noDocument": "Not a .docx file — no word/document.xml.",
    "dt.err.empty": "The file is empty.",
    "dt.err.encrypted": "This .docx is password-protected (encrypted); password-protected files are not supported.",
    "dt.err.ole": "Not a .docx: this is an old binary Word document (.doc, OLE2 format) saved under a .docx name. Open it in Word to see where it came from.",
    "dt.err.rtf": "Not a .docx: this is an RTF document saved under a .docx name (typical for exports from reporting tools).",
    "dt.err.mhtml": "Not a .docx: this is an MHTML web archive (.mht) saved under a .docx name (typical for \"Save as web page\" and some export tools).",
    "dt.err.html": "Not a .docx: this is an HTML page saved under a .docx name (typical for web exports and some converters).",
    "dt.err.pdf": "Not a .docx: this is a PDF saved under a .docx name.",
    "dt.err.zipNoStructure": "This file is not a DOCX package — no ZIP structure found.",
    "dt.err.zip64": "This package is too large to open in a browser (ZIP64).",
    "dt.err.zipDirectory": "The package is damaged (bad ZIP directory).",
    "dt.err.badHeader": "The package is damaged (inconsistent ZIP structure).",
    "dt.err.encryptedPart": "\"{name}\" is encrypted — password-protected files are not supported.",
    "dt.err.method": "Unsupported compression in \"{name}\" (method {method}).",
    "dt.err.tooLarge": "This file is larger than 120 MB, which this page will not open in a browser tab.",
    "dt.err.expandsTooLarge": "This package expands to more than 512 MB once decompressed, which is too large to analyse in a browser tab."
  },

  ru: {
    "dt.disclaimer.lead": "Прочитайте это, прежде чем что-то предпринимать по строкам ниже.",
    "dt.disclaimer.body": "Каждая строка здесь — измеримое свойство файла, а не диагноз. Настоящие файлы иногда задевают одну эвристику; очищенные иногда не задевают ни одной. Используйте это, чтобы решить, стоит ли разговаривать со студентом, — но никогда как единственное основание для обвинения или решения об оценке.",

    "dt.summary.bad.one": "{count} сильный сигнал",
    "dt.summary.bad.few": "{count} сильных сигнала",
    "dt.summary.bad.many": "{count} сильных сигналов",
    "dt.summary.bad.other": "{count} сильного сигнала",
    "dt.summary.warn.one": "{count} слабый сигнал",
    "dt.summary.warn.few": "{count} слабых сигнала",
    "dt.summary.warn.many": "{count} слабых сигналов",
    "dt.summary.warn.other": "{count} слабого сигнала",
    "dt.summary.info": "{count} информационных",
    "dt.summary.none": "Сигналов не найдено",
    "dt.empty": "Ни одна проверка из этого набора не сработала. Это полезный контекст, а не свидетельство чистоты: он означает лишь, что файл не задел именно эти эвристики.",
    "dt.heurBadge": "эвристика",

    "dt.report.head": "Проверка происхождения DOCX — {file}",
    "dt.report.footer": "Сигналы, о которых стоит поговорить, — не доказательство проступка.",
    "dt.report.severity": "[{severity}{heur}] {label}",
    "dt.report.heurSuffix": "/эвристика",

    "dt.sev.bad": "СИЛЬНЫЙ СИГНАЛ",
    "dt.sev.warn": "СЛАБЫЙ СИГНАЛ",
    "dt.sev.info": "ИНФО",
    "dt.sev.ok": "ОК",

    "dt.checkError.label": "Проверку не удалось выполнить ({fn})",
    "dt.checkError.expl": "Неожиданная ошибка остановила эту проверку, поэтому её результата нет в отчёте. Не считайте отсутствие находок чистым результатом.",

    "dt.err.noContentTypes": "Не документ Word — нет [Content_Types].xml.",
    "dt.err.noDocument": "Не файл .docx — нет word/document.xml.",
    "dt.err.empty": "Файл пуст.",
    "dt.err.encrypted": "Этот .docx защищён паролем (зашифрован); файлы с паролем не поддерживаются.",
    "dt.err.ole": "Не .docx: это старый двоичный документ Word (.doc, формат OLE2), сохранённый под именем .docx. Откройте его в Word, чтобы понять, откуда он.",
    "dt.err.rtf": "Не .docx: это документ RTF, сохранённый под именем .docx (типично для экспорта из средств отчётности).",
    "dt.err.mhtml": "Не .docx: это веб-архив MHTML (.mht), сохранённый под именем .docx (типично для «Сохранить как веб-страницу» и некоторых средств экспорта).",
    "dt.err.html": "Не .docx: это HTML-страница, сохранённая под именем .docx (типично для веб-экспорта и некоторых конвертеров).",
    "dt.err.pdf": "Не .docx: это PDF, сохранённый под именем .docx.",
    "dt.err.zipNoStructure": "Этот файл не пакет DOCX — в нём нет структуры ZIP.",
    "dt.err.zip64": "Этот пакет слишком велик, чтобы открыть его в браузере (ZIP64).",
    "dt.err.zipDirectory": "Пакет повреждён (неверный каталог ZIP).",
    "dt.err.badHeader": "Пакет повреждён (несогласованная структура ZIP).",
    "dt.err.encryptedPart": "Часть пакета «{name}» зашифрована — файлы с паролем не поддерживаются.",
    "dt.err.method": "Неподдерживаемое сжатие в «{name}» (метод {method}).",
    "dt.err.tooLarge": "Этот файл больше 120 МБ: эта страница не откроет его в браузерной вкладке.",
    "dt.err.expandsTooLarge": "В распакованном виде этот пакет больше 512 МБ — это слишком много для анализа в браузерной вкладке."
  }
});
