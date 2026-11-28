// Launcher page catalog. Keys mirror the markup in src/index.html.
"use strict";

I18N.register({
  en: {
    "home.title": "DocShuffler — Offline DOCX Tools",
    "home.tagline": "client-side only · no upload · zero dependencies",
    "home.lead":
      "Two self-contained browser tools for inspecting and editing <code>.docx</code> metadata, revision history, and package structure. Everything runs locally inside your browser tab.",
    "home.shuffler.title": "DOCX Metadata Editor & Scrubber",
    "home.shuffler.badge": "Shuffler",
    "home.shuffler.desc":
      "Edit core, extended and custom properties, adjust timestamps, accept tracked changes, restamp <code>w:rsid*</code> session history, clean pasted markup/chat leftovers, and rebuild the <code>.docx</code> ZIP package.",
    "home.shuffler.open": "Open the metadata editor",
    "home.detector.title": "DOCX Provenance Checker",
    "home.detector.badge": "Detector",
    "home.detector.desc":
      "Run a battery of forensic checks on a <code>.docx</code> package to surface concrete signals about generator traces, rewritten edit history, style anomalies, and container metadata — without making automated verdicts.",
    "home.detector.open": "Open the provenance checker",
    "home.privacy.lead": "Privacy & offline use:",
    "home.privacy.body":
      "Neither tool uploads files or makes network requests. Each page is a single self-contained HTML file that can also be downloaded from <code>dist/</code> and opened straight from disk.",
    "common.lang.group": "Language",
  },
  ru: {
    "home.title": "DocShuffler — офлайн-инструменты для DOCX",
    "home.tagline": "только в браузере · без загрузки на сервер · без зависимостей",
    "home.lead":
      "Два самодостаточных инструмента для просмотра и правки метаданных <code>.docx</code>, истории изменений и структуры пакета. Всё выполняется локально в текущей вкладке браузера.",
    "home.shuffler.title": "Редактор и очистка метаданных DOCX",
    "home.shuffler.badge": "Shuffler",
    "home.shuffler.desc":
      "Правка основных, расширенных и пользовательских свойств, настройка меток времени, принятие отслеживаемых изменений, перештамповка истории сеансов <code>w:rsid*</code>, очистка вставленной разметки и следов чатов, а также пересборка ZIP-пакета <code>.docx</code>.",
    "home.shuffler.open": "Открыть редактор метаданных",
    "home.detector.title": "Проверка происхождения DOCX",
    "home.detector.badge": "Detector",
    "home.detector.desc":
      "Набор криминалистических проверок пакета <code>.docx</code> показывает конкретные признаки: следы генератора, переписанную историю правок, аномалии стилей и метаданные контейнера — без автоматических вердиктов.",
    "home.detector.open": "Открыть проверку происхождения",
    "home.privacy.lead": "Приватность и офлайн-работа:",
    "home.privacy.body":
      "Ни один инструмент не отправляет файлы и не обращается к сети. Каждая страница — отдельный самодостаточный HTML-файл: его можно скачать из <code>dist/</code> и открыть прямо с диска.",
    "common.lang.group": "Язык",
  },
});
