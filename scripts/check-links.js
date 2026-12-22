#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "_site");
const corpusPath = path.join(OUT, "data", "corpus.json");

function fail(message) {
  console.error("link check failed: " + message);
  process.exit(1);
}

if (!fs.existsSync(corpusPath)) fail("missing _site/data/corpus.json; run node scripts/build.js first");

const corpus = JSON.parse(fs.readFileSync(corpusPath, "utf8"));
const routes = {
  "/": true,
  "/history": true,
  "/art": true,
  "/search": true,
  "/syntheses": true,
  "/concepts": true,
  "/entities": true,
  "/sources": true,
  "/index": true
};

corpus.pages.forEach(function (page) {
  routes["/" + page.route] = true;
});

const broken = [];
const hrefRe = /href="([^"]+)"/g;

function checkHref(href, from) {
  if (!href || href.charAt(0) !== "#") return;
  const raw = href.slice(1);
  const pathOnly = raw.split("?")[0] || "/";
  const normalized = pathOnly.charAt(0) === "/" ? pathOnly : "/" + pathOnly;
  if (!routes[normalized]) broken.push(from + " -> " + href);
}

corpus.pages.forEach(function (page) {
  let match;
  hrefRe.lastIndex = 0;
  while ((match = hrefRe.exec(page.html))) {
    checkHref(match[1], page.route);
  }
});

const indexHtml = fs.readFileSync(path.join(OUT, "index.html"), "utf8");
let match;
while ((match = hrefRe.exec(indexHtml))) {
  checkHref(match[1], "index.html");
}

const siteJs = fs.readFileSync(path.join(OUT, "assets", "site.js"), "utf8");
const jsHrefs = siteJs.match(/#\/[A-Za-z0-9_/?=&.-]*/g) || [];
jsHrefs.forEach(function (href) {
  checkHref(href, "site.js");
});

if (broken.length) fail(broken.join("\n  "));

console.log("internal links ok: " + corpus.pages.length + " pages, " + Object.keys(routes).length + " routes");
