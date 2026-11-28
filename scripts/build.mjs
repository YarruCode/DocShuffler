#!/usr/bin/env node
// Release build: src/index.html is one page with <link> tags, include
// directives and <!-- bundle --> blocks of <script src> tags; this inlines all of
// them, in order, into one self-contained HTML file under dist/.
//
//   node scripts/build.mjs           build the page
//   node scripts/build.mjs --watch   rebuild on every change under src/
//   node scripts/build.mjs --check   fail if dist/ is out of date (no write)
//
// No dependencies on purpose: the tools stay openable straight from disk and
// the build stays auditable.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, unlinkSync, watch } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const OUT_DIR = join(ROOT, "dist");
const TOOLS = [{ name: "index", dir: "src", outName: "index.html" }];
const BANNER =
  "<!-- Built by scripts/build.mjs from " +
  "%DIR% — edit the sources there, not this file. -->\n";

const read = (path) => readFileSync(path, "utf8").replace(/\r\n/g, "\n");
const block = (text) => text.replace(/[ \t]*\n+$/, "") + "\n";
// Remote tags are left untouched for the guard below to reject with a clear message.
const isRemote = (ref) => /^(?:https?:)?\/\//.test(ref);
const SCRIPT_TAG = /[ \t]*<script src="([^"]+)"><\/script>\n/g;

// <!-- include: relative/path.html --> pulls a markup fragment in as-is; the
// path is relative to the page's own directory, like every other asset here.
const INCLUDE_TAG = /^[ \t]*<!-- include: ([^"]+?) -->\n/gm;

function inlineIncludes(html, dir) {
  return html.replace(INCLUDE_TAG, (_m, ref) => {
    if (isRemote(ref)) return _m;
    return block(read(join(dir, ref)));
  });
}

// Inline every <script src> in `html` as its own <script> (a plain page).
function inlineScripts(html, dir, assets) {
  return html.replace(SCRIPT_TAG, (_m, src) => {
    if (isRemote(src)) return _m;
    const file = join(dir, src);
    assets.push(src);
    return `<script>\n${block(read(file))}</script>\n`;
  });
}

// Copy a bundle block's scripts into one IIFE body, files concatenated in order.
function bundleBody(html, dir, assets) {
  return html.replace(SCRIPT_TAG, (_m, src) => {
    if (isRemote(src)) return _m;
    assets.push(src);
    return block(read(join(dir, src)));
  });
}

// A page may fence a run of scripts with <!-- bundle: name --> … <!-- /bundle -->;
// they become one <script> whose IIFE keeps every top-level name private.
// A directive without its closing marker is left alone rather than failing.
function inlineBundles(html, dir, assets) {
  return html.replace(
    /[ \t]*<!-- bundle: [A-Za-z0-9_-]+ -->\n([\s\S]*?)[ \t]*<!-- \/bundle -->\n/g,
    (_m, inner) => {
      const body = bundleBody(inner, dir, assets);
      return `<script>\n(function(){ "use strict";\n${body}})();\n</script>\n`;
    }
  );
}

function bundle(tool) {
  const dir = join(ROOT, tool.dir);
  const assets = [];
  let html = read(join(dir, "index.html"));

  html = inlineIncludes(html, dir);
  html = html.replace(/[ \t]*<link rel="stylesheet" href="([^"]+)">\n/g, (_m, href) => {
    if (isRemote(href)) return _m;
    const file = join(dir, href);
    assets.push(href);
    return `<style>\n${block(read(file))}</style>\n`;
  });
  html = inlineBundles(html, dir, assets);
  html = inlineScripts(html, dir, assets);

  const leftover = html.match(
    /\b(?:href|src)="(?!data:|#|https?:|\.\/docx-(?:shuffler|detector)\.html)([^"]+)"/g
  );
  if (leftover) {
    throw new Error(`${tool.name}: unresolved local reference ${leftover[0]} in the bundle`);
  }

  // The bundle promises "no upload, no libraries": a <script src> or <link href>
  // left pointing at a URL would make the page fetch code or styles on load.
  // Plain <a href="https://…"> links stay allowed.
  const remote = html.match(/<(?:script|link)\b[^>]*?\b(?:src|href)="((?:https?:)?\/\/[^"]*)"/g);
  if (remote) {
    throw new Error(`${tool.name}: remote asset reference ${remote[0]} — bundles must not load code or styles`);
  }

  // An inlined stylesheet can still pull remote resources through url(...) or
  // an inline style attribute, and <img>/<iframe>/<source>/<video>/<audio> src
  // is not covered by the script/link rule above. Plain <a href="https://…">
  // navigation links stay allowed.
  const remoteUrl = html.match(/url\(\s*['"]?(?:https?:)?\/\/[^)"']*/i);
  if (remoteUrl) {
    throw new Error(`${tool.name}: remote asset reference ${remoteUrl[0]} — bundles must not load code or styles`);
  }
  const remoteSrc = html.match(/<[a-z][^>]*?\bsrc="(?:https?:)?\/\/[^"]*"/i);
  if (remoteSrc) {
    throw new Error(`${tool.name}: remote asset reference ${remoteSrc[0]} — bundles must not load code or styles`);
  }

  const banner = BANNER.replace("%DIR%", tool.dir + "/");
  html = html.replace(/^(<!DOCTYPE html>\n)/i, `$1${banner}`);
  return { html: html.replace(/\n/g, "\n"), assets, bytes: Buffer.byteLength(html) };
}

function extraOutputs() {
  const produced = new Set(TOOLS.map((tool) => `${tool.name}.html`));
  try {
    return readdirSync(OUT_DIR).filter((f) => f.endsWith(".html") && !produced.has(f));
  } catch (err) {
    if (err.code === "ENOENT") return [];
    throw err;
  }
}

function build({ check }) {
  if (!check) mkdirSync(OUT_DIR, { recursive: true });
  const rows = [];
  let stale = false;
  for (const tool of TOOLS) {
    const { html, assets, bytes } = bundle(tool);
    const out = join(OUT_DIR, `${tool.name}.html`);
    if (check) {
      let current = "";
      try {
        current = readFileSync(out, "utf8").replace(/\r\n/g, "\n");
      } catch {
        current = "";
      }
      if (current !== html) {
        stale = true;
        rows.push(`${tool.name}: OUT OF DATE`);
      } else {
        rows.push(`${tool.name}: up to date (${assets.length} assets, ${(bytes / 1024).toFixed(1)} kB)`);
      }
    } else {
      writeFileSync(out, html, "utf8");
      rows.push(`${tool.name}: dist/${tool.name}.html (${assets.length} assets, ${(bytes / 1024).toFixed(1)} kB)`);
    }
  }
  for (const name of extraOutputs()) {
    if (check) {
      stale = true;
      rows.push(`${name}: STALE EXTRA OUTPUT`);
    } else {
      try {
        unlinkSync(join(OUT_DIR, name));
        rows.push(`${name}: removed stale output`);
      } catch (err) {
        if (err.code !== "ENOENT") throw err;
      }
    }
  }
  console.log(rows.join("\n"));
  if (check && stale) throw new Error("dist/ is out of date — run `npm run build`");
}

const args = new Set(process.argv.slice(2));
build({ check: args.has("--check") });

if (args.has("--watch")) {
  let timer = null;
  console.log("\nwatching src/ …");
  watch(join(ROOT, "src"), { recursive: true }, () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      try {
        build({ check: false });
      } catch (err) {
        console.error(String(err.message || err));
      }
    }, 120);
  });
}
