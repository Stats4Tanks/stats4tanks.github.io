#!/usr/bin/env node
/*
 * Compare the readable i18n source with the minified build.
 * Every key used by a page is checked in all four languages.
 *
 *   node tools/verify-i18n.mjs
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const LANGS = ["en", "zh", "ja", "ru"];

function stubWindow() {
  const doc = {
    readyState: "complete",
    title: "",
    documentElement: { lang: "en" },
    head: { appendChild() {} },
    body: { appendChild() {} },
    createElement: () => ({ setAttribute() {}, style: {}, addEventListener() {} }),
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {},
  };
  const win = {
    document: doc,
    navigator: { language: "en", languages: ["en"], userAgent: "node" },
    location: { pathname: "/", search: "", hash: "", href: "http://localhost/" },
    history: { replaceState() {}, pushState() {} },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent() {},
    setTimeout,
    clearTimeout,
    console,
  };
  class Event {
    constructor(type, init) {
      this.type = type;
      Object.assign(this, init || {});
    }
  }
  win.Event = Event;
  win.CustomEvent = class CustomEvent extends Event {};
  win.window = win;
  win.self = win;
  vm.createContext(win);
  return win;
}

function load(code) {
  const win = stubWindow();
  vm.runInContext(code, win, { timeout: 20000 });
  return win;
}

async function pageFiles() {
  const out = [join(ROOT, "index.html"), join(ROOT, "404.html")];
  for (const entry of await readdir(ROOT, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name === "admin") continue;
    try {
      out.push(join(ROOT, entry.name, "index.html"));
      await readFile(out.at(-1));
    } catch {
      out.pop();
    }
  }
  return out;
}

const keys = new Set();
for (const file of await pageFiles()) {
  const html = await readFile(file, "utf8");
  for (const m of html.matchAll(/data-i18n(?:-html)?="([^"]+)"/g)) keys.add(m[1]);
  for (const m of html.matchAll(/data-i18n-attr="([^"]+)"/g)) {
    for (const pair of m[1].split(";")) {
      const key = pair.split(":")[1];
      if (key) keys.add(key.trim());
    }
  }
}

const source = load(await readFile(join(ROOT, "src", "i18n.js"), "utf8"));
const built = load(await readFile(join(ROOT, "i18n.js"), "utf8"));

let checked = 0;
let bad = 0;
const samples = new Set();
for (const lang of LANGS) {
  source.setLang(lang);
  built.setLang(lang);
  if (source.getLang() !== lang || built.getLang() !== lang) {
    console.error(`setLang did not switch to ${lang}.`);
    process.exit(1);
  }
  if (source.document.documentElement.lang !== lang || built.document.documentElement.lang !== lang) {
    console.error(`html lang did not change to ${lang}.`);
    process.exit(1);
  }
  samples.add(source.t("rules.h1"));
  for (const key of keys) {
    const a = source.t(key);
    const b = built.t(key);
    checked += 1;
    if (a !== b) {
      bad += 1;
      if (bad <= 10) console.log(`MISMATCH ${lang} ${key}\n  src: ${a}\n  out: ${b}`);
    }
  }
}

if (samples.size !== LANGS.length) {
  console.error(`Expected ${LANGS.length} different headings, got ${samples.size}.`);
  process.exit(1);
}
console.log(`Checked ${checked} translations across ${LANGS.length} languages (${keys.size} keys).`);
if (bad) {
  console.error(`${bad} mismatches.`);
  process.exit(1);
}
console.log("Minified i18n matches the source.");
