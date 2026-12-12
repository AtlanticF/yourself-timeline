// Minimal, dependency-free i18n for the static ES-module site.
// Chinese is the source of truth: missing English keys fall back to it, so the
// original rendering can never regress.
import zhCN from "./locales/zh-CN.js";
import en from "./locales/en.js";

const DICTS = { "zh-CN": zhCN, en };
const STORAGE_KEY = "moment.locale";
const listeners = new Set();

function detect() {
  let saved;
  try {
    saved = localStorage.getItem(STORAGE_KEY);
  } catch {}
  if (saved && DICTS[saved]) return saved;
  const nav = (navigator.languages?.[0] || navigator.language || "").toLowerCase();
  return nav.startsWith("zh") || !nav ? "zh-CN" : "en";
}

let locale = detect();

function lookup(dict, path) {
  let node = dict;
  for (const part of path.split(".")) {
    if (node == null) return undefined;
    node = node[part];
  }
  return node;
}

/** Translate a dot path, with {placeholder} interpolation. */
export function t(path, vars) {
  let value = lookup(DICTS[locale], path);
  if (value === undefined) value = lookup(zhCN, path);
  if (typeof value !== "string") return path;
  if (!vars) return value;
  return value.replace(/\{(\w+)\}/g, (m, key) =>
    vars[key] === undefined ? m : String(vars[key]),
  );
}

/** Read structured copy (arrays/objects) for the active locale. */
export function table(path) {
  const value = lookup(DICTS[locale], path);
  return value === undefined ? lookup(zhCN, path) : value;
}

export const getLocale = () => locale;
export const isEnglish = () => locale === "en";
export const onLocaleChange = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function firstTextNode(el) {
  for (const node of el.childNodes) {
    if (node.nodeType === Node.TEXT_NODE && node.nodeValue.trim()) return node;
  }
  return null;
}

/** Apply all declarative translations in the document, preserving markup. */
export function applyDocument() {
  const root = document.documentElement;
  root.lang = t("meta.lang");
  document.title = t("meta.title");
  const description = document.querySelector('meta[name="description"]');
  if (description) description.content = t("meta.description");

  for (const el of document.querySelectorAll("[data-i18n]")) {
    const value = t(el.dataset.i18n);
    const mode = el.dataset.i18nMode || "text";
    if (mode === "html") el.innerHTML = value;
    else if (mode === "first") {
      const node = firstTextNode(el);
      if (node) {
        const leading = node.nodeValue.match(/^\s*/)?.[0] || "";
        const trailing = node.nodeValue.match(/\s+$/)?.[0] || "";
        node.nodeValue = leading + value + trailing;
      }
    } else el.textContent = value;
  }
  for (const el of document.querySelectorAll("[data-i18n-attr]")) {
    for (const rule of el.dataset.i18nAttr.split(";")) {
      const [attr, key] = rule.split(":").map((s) => s.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    }
  }
  for (const button of document.querySelectorAll(".lang-toggle")) {
    button.textContent = t("lang.switchTo");
    button.setAttribute("aria-label", t("lang.label"));
    button.title = t("lang.label");
  }
}

export function setLocale(next) {
  if (!DICTS[next] || next === locale) return;
  locale = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {}
  applyDocument();
  for (const fn of listeners) fn(locale);
}

/** Wire the language toggles. Called once, after the DOM exists. */
export function initI18n() {
  applyDocument();
  document.addEventListener("click", (e) => {
    const button = e.target.closest?.(".lang-toggle");
    if (button) setLocale(locale === "zh-CN" ? "en" : "zh-CN");
  });
}
