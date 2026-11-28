// Tiny translation engine shared by the pages: catalogs, {placeholder}
// interpolation, plural forms via Intl.PluralRules, and DOM binding through
// data-i18n* attributes. Works from file:// — localStorage is optional.
"use strict";

var I18N = (function () {
  var STORAGE_KEY = "docshuffler.lang";
  var SUPPORTED = ["en", "ru"];
  var FALLBACK = "en";

  var catalogs = {}; // lang -> { key: text }
  var listeners = [];
  var current = readStoredLang() || detectLang();
  var initialized = false;

  function has(obj, key) {
    return Object.prototype.hasOwnProperty.call(obj, key);
  }

  // localStorage throws on file:// in some browsers and in private mode.
  function readStoredLang() {
    try {
      var stored = localStorage.getItem(STORAGE_KEY);
      return stored && SUPPORTED.indexOf(stored) !== -1 ? stored : null;
    } catch (e) {
      return null;
    }
  }

  function writeStoredLang(lang) {
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch (e) {
      /* storage unavailable: the choice just does not survive a reload */
    }
  }

  function detectLang() {
    var first = (navigator.languages && navigator.languages[0]) || navigator.language || "";
    return /^ru\b/i.test(first) ? "ru" : "en";
  }

  function lookup(lang, key) {
    var catalog = catalogs[lang];
    return catalog && has(catalog, key) ? catalog[key] : undefined;
  }

  function interpolate(text, vars) {
    if (!vars) return String(text);
    return String(text).replace(/\{(\w+)\}/g, function (match, name) {
      return has(vars, name) ? String(vars[name]) : match;
    });
  }

  function register(extension) {
    if (!extension) return;
    for (var lang in extension) {
      if (!has(extension, lang)) continue;
      var source = extension[lang] || {};
      var target = catalogs[lang] || (catalogs[lang] = {});
      for (var key in source) {
        if (has(source, key)) target[key] = source[key];
      }
    }
    // A catalog registered after startup (e.g. a lazy page module) still lands.
    if (initialized) apply();
  }

  function t(key, vars) {
    var text = lookup(current, key);
    if (text === undefined) text = lookup(FALLBACK, key);
    return text === undefined ? key : interpolate(text, vars);
  }

  // Exact lookup in one catalog only, no fallback: an untranslated key reads false.
  function hasIn(lang, key) {
    if (SUPPORTED.indexOf(lang) === -1) return false;
    var text = lookup(lang, key);
    return text !== undefined && text !== null && text !== "";
  }

  // Sorted keys registered for one language, no fallback. Unknown language
  // yields an empty array, so a missing catalog is visible, not silently English.
  function keys(lang) {
    var catalog = catalogs[lang];
    return catalog ? Object.keys(catalog).sort() : [];
  }

  // True when the language (or its fallback, as in t) has a non-empty value.
  function hasKey(key) {
    var text = lookup(current, key);
    if (text === undefined) text = lookup(FALLBACK, key);
    return text !== undefined && text !== null && text !== "";
  }

  function tp(key, n, vars) {
    var category = "other";
    try {
      category = new Intl.PluralRules(current).select(Number(n) || 0);
    } catch (e) {
      /* no Intl.PluralRules: fall back to the "other" form */
    }
    var langs = current === FALLBACK ? [current] : [current, FALLBACK];
    for (var i = 0; i < langs.length; i++) {
      var text = lookup(langs[i], key + "." + category);
      if (text === undefined) text = lookup(langs[i], key + ".other");
      if (text !== undefined) return interpolate(text, vars);
    }
    return key;
  }

  // Locale-correct number: Russian prints "12,3", English "12.3".
  function num(value, digits) {
    try {
      return new Intl.NumberFormat(current, {
        minimumFractionDigits: digits,
        maximumFractionDigits: digits,
      }).format(Number(value));
    } catch (e) {
      return String(value);
    }
  }

  function each(scope, selector, fn) {
    var nodes = scope.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) fn(nodes[i]);
  }

  function apply(root) {
    var scope = root || document;
    document.documentElement.lang = current;
    each(scope, "[data-i18n]", function (el) {
      el.textContent = t(el.getAttribute("data-i18n"));
    });
    each(scope, "[data-i18n-html]", function (el) {
      el.innerHTML = t(el.getAttribute("data-i18n-html"));
    });
    each(scope, "[data-i18n-placeholder]", function (el) {
      el.placeholder = t(el.getAttribute("data-i18n-placeholder"));
    });
    each(scope, "[data-i18n-title]", function (el) {
      el.title = t(el.getAttribute("data-i18n-title"));
    });
    each(scope, "[data-i18n-aria-label]", function (el) {
      el.setAttribute("aria-label", t(el.getAttribute("data-i18n-aria-label")));
    });
    each(scope, "[data-lang-switch]", function (group) {
      var buttons = group.querySelectorAll("button[data-lang]");
      for (var i = 0; i < buttons.length; i++) {
        var active = buttons[i].getAttribute("data-lang") === current;
        buttons[i].setAttribute("aria-pressed", active ? "true" : "false");
        buttons[i].classList.toggle("active", active);
      }
    });
  }

  function setLang(lang) {
    if (SUPPORTED.indexOf(lang) === -1) return;
    current = lang;
    writeStoredLang(lang);
    apply();
    document.dispatchEvent(new CustomEvent("docshuffler:lang", { detail: { lang: lang } }));
    for (var i = 0; i < listeners.length; i++) {
      try {
        listeners[i](lang);
      } catch (e) {
        /* one broken subscriber must not break the switch */
      }
    }
  }

  function onChange(fn) {
    if (typeof fn === "function") listeners.push(fn);
  }

  function onClick(event) {
    var target = event.target;
    var button =
      target && target.closest ? target.closest("[data-lang-switch] button[data-lang]") : null;
    if (button) setLang(button.getAttribute("data-lang"));
  }

  function init() {
    if (initialized) return;
    initialized = true;
    document.addEventListener("click", onClick);
    apply();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  return {
    register: register,
    t: t,
    has: hasKey,
    hasIn: hasIn,
    keys: keys,
    tp: tp,
    num: num,
    apply: apply,
    setLang: setLang,
    onChange: onChange,
    init: init,
    get lang() {
      return current;
    },
  };
})();

window.I18N = I18N;
