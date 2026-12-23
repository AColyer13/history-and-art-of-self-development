#!/usr/bin/env node
"use strict";

const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const WIKI = path.join(ROOT, "research", "wiki");
const SITE_SRC = path.join(__dirname, "site");
const OUT = path.join(ROOT, "_site");

const FOLDERS = [
  ["syntheses", "synthesis"],
  ["concepts", "concept"],
  ["entities", "entity"],
  ["sources", "source"]
];

const TYPE_LABELS = {
  synthesis: "Synthesis",
  concept: "Idea",
  entity: "Person",
  source: "Source",
  index: "Index"
};

const REQUIRED_SLUGS = [
  "history-ideas-and-people",
  "art-what-actually-works",
  "atomic-habits",
  "courage-to-create",
  "evolving-self",
  "james-clear",
  "rollo-may",
  "robert-kegan"
];

function fail(message) {
  console.error("build failed: " + message);
  process.exit(1);
}

function read(filePath) {
  return fs.readFileSync(filePath, "utf8");
}

function ensureDir(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
}

function rmDir(dirPath) {
  fs.rmSync(dirPath, { recursive: true, force: true });
}

function copyFile(from, to) {
  ensureDir(path.dirname(to));
  fs.copyFileSync(from, to);
}

function listMarkdown(dirPath) {
  if (!fs.existsSync(dirPath)) fail("missing directory " + dirPath);
  return fs
    .readdirSync(dirPath)
    .filter(function (name) {
      return name.endsWith(".md") && !name.startsWith(".");
    })
    .sort();
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseFrontMatter(raw, filePath) {
  const text = raw.replace(/^\uFEFF/, "");
  if (!text.startsWith("---\n") && !text.startsWith("---\r\n")) {
    fail(filePath + " is missing YAML front matter");
  }
  const end = text.indexOf("\n---", 4);
  if (end === -1) fail(filePath + " has unclosed front matter");
  const yaml = text.slice(4, end).replace(/\r/g, "");
  const body = text.slice(end + 4).replace(/^\r?\n/, "");
  const meta = {};
  yaml.split("\n").forEach(function (line) {
    if (!line.trim()) return;
    const idx = line.indexOf(":");
    if (idx === -1) fail(filePath + " has invalid front matter line: " + line);
    const key = line.slice(0, idx).trim();
    let value = line.slice(idx + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    meta[key] = value;
  });
  return { meta: meta, body: body };
}

function firstHeading(markdown, fallback) {
  const match = markdown.match(/^#\s+(.+)$/m);
  return match ? match[1].trim() : fallback || "Untitled";
}

function stripMarkdown(markdown) {
  return markdown
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g, function (_, slug, label) {
      return label || slug;
    })
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/[#>*_\-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function excerptFrom(markdown, summary) {
  if (summary) return summary;
  const text = stripMarkdown(markdown.replace(/^#.*$/m, ""));
  if (text.length <= 180) return text;
  return text.slice(0, 180).replace(/\s+\S*$/, "") + "…";
}

function extractWikiLinks(text) {
  const links = [];
  const re = /\[\[([^\]|#]+)(?:\|[^\]]+)?\]\]/g;
  let match;
  while ((match = re.exec(text))) links.push(match[1].trim());
  return links;
}

function wikiHref(slug, slugIndex) {
  const target = slugIndex[slug];
  if (!target) return null;
  return "#/" + target.route;
}

function renderInline(text, slugIndex) {
  const tokens = [];
  let remaining = text;

  function stash(html) {
    const key = "\u0000TOK" + tokens.length + "\u0000";
    tokens.push(html);
    return key;
  }

  remaining = remaining.replace(/`([^`]+)`/g, function (_, code) {
    return stash("<code>" + escapeHtml(code) + "</code>");
  });

  remaining = remaining.replace(/\[\[([^\]|#]+)(?:\|([^\]]+))?\]\]/g, function (_, slug, label) {
    const clean = slug.trim();
    const href = wikiHref(clean, slugIndex);
    const fallback = slugIndex[clean] && slugIndex[clean].title ? slugIndex[clean].title : clean;
    const textLabel = escapeHtml((label || fallback).trim());
    if (!href) return stash('<span class="missing-link">' + textLabel + "</span>");
    return stash('<a href="' + href + '">' + textLabel + "</a>");
  });

  remaining = remaining.replace(/\[([^\]]+)\]\(([^)]+)\)/g, function (_, label, href) {
    const safeHref = href.trim();
    const external = /^https?:\/\//i.test(safeHref);
    const attrs = external ? ' rel="noopener noreferrer"' : "";
    return stash('<a href="' + escapeHtml(safeHref) + '"' + attrs + ">" + escapeHtml(label) + "</a>");
  });

  remaining = remaining.replace(/https?:\/\/[^\s<]+/g, function (url) {
    const trimmed = url.replace(/[),.;]+$/, "");
    const trailing = url.slice(trimmed.length);
    return (
      stash(
        '<a href="' +
          escapeHtml(trimmed) +
          '" rel="noopener noreferrer">' +
          escapeHtml(trimmed) +
          "</a>"
      ) + trailing
    );
  });

  remaining = escapeHtml(remaining);
  remaining = remaining.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  remaining = remaining.replace(/(^|[^\*])\*([^*]+)\*(?!\*)/g, "$1<em>$2</em>");

  remaining = remaining.replace(/\u0000TOK(\d+)\u0000/g, function (_, index) {
    return tokens[Number(index)];
  });
  return remaining;
}

function isTableDivider(line) {
  return /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line);
}

function splitTableRow(line) {
  let trimmed = line.trim();
  if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
  if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
  return trimmed.split("|").map(function (cell) {
    return cell.trim();
  });
}

function renderMarkdown(markdown, slugIndex) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const html = [];
  let i = 0;

  function inline(text) {
    return renderInline(text, slugIndex);
  }

  while (i < lines.length) {
    const line = lines[i];

    if (!line.trim()) {
      i += 1;
      continue;
    }

    if (/^```/.test(line)) {
      const fence = [];
      i += 1;
      while (i < lines.length && !/^```/.test(lines[i])) {
        fence.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      html.push("<pre><code>" + escapeHtml(fence.join("\n")) + "</code></pre>");
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      const level = heading[1].length;
      html.push("<h" + level + ">" + inline(heading[2].trim()) + "</h" + level + ">");
      i += 1;
      continue;
    }

    if (/^\s*([-*_])\1{2,}\s*$/.test(line)) {
      html.push("<hr>");
      i += 1;
      continue;
    }

    if (/^\s*>/.test(line)) {
      const quote = [];
      while (i < lines.length && /^\s*>/.test(lines[i])) {
        quote.push(lines[i].replace(/^\s*>\s?/, ""));
        i += 1;
      }
      html.push("<blockquote>" + renderMarkdown(quote.join("\n"), slugIndex) + "</blockquote>");
      continue;
    }

    if (line.includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1])) {
      const headers = splitTableRow(line);
      i += 2;
      const rows = [];
      while (i < lines.length && lines[i].includes("|") && lines[i].trim()) {
        rows.push(splitTableRow(lines[i]));
        i += 1;
      }
      let table = "<table><thead><tr>";
      headers.forEach(function (cell) {
        table += "<th>" + inline(cell) + "</th>";
      });
      table += "</tr></thead><tbody>";
      rows.forEach(function (row) {
        table += "<tr>";
        headers.forEach(function (_, index) {
          table += "<td>" + inline(row[index] || "") + "</td>";
        });
        table += "</tr>";
      });
      table += "</tbody></table>";
      html.push(table);
      continue;
    }

    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      const ordered = /^\s*\d+\.\s+/.test(line);
      const tag = ordered ? "ol" : "ul";
      const itemPattern = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*+]\s+/;
      const items = [];
      while (i < lines.length) {
        if (!lines[i].trim()) {
          let look = i + 1;
          while (look < lines.length && !lines[look].trim()) look += 1;
          if (look < lines.length && itemPattern.test(lines[look])) {
            i = look;
            continue;
          }
          break;
        }
        if (!itemPattern.test(lines[i])) break;
        items.push(lines[i].replace(/^\s*(?:[-*+]|\d+\.)\s+/, ""));
        i += 1;
      }
      html.push(
        "<" +
          tag +
          ">" +
          items
            .map(function (item) {
              return "<li>" + inline(item) + "</li>";
            })
            .join("") +
          "</" +
          tag +
          ">"
      );
      continue;
    }

    const para = [line];
    i += 1;
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i]) &&
      !/^(#{1,6})\s+/.test(lines[i]) &&
      !/^\s*>/.test(lines[i]) &&
      !/^\s*[-*+]\s+/.test(lines[i]) &&
      !/^\s*\d+\.\s+/.test(lines[i]) &&
      !(lines[i].includes("|") && i + 1 < lines.length && isTableDivider(lines[i + 1]))
    ) {
      para.push(lines[i]);
      i += 1;
    }
    html.push("<p>" + para.map(inline).join("<br>\n") + "</p>");
  }

  return html.join("\n");
}

function collectFiles() {
  const files = [];
  const indexPath = path.join(WIKI, "index.md");
  if (!fs.existsSync(indexPath)) fail("missing research/wiki/index.md");
  files.push({
    absPath: indexPath,
    type: "index",
    slug: "index",
    route: "index"
  });

  FOLDERS.forEach(function (pair) {
    const folder = pair[0];
    const type = pair[1];
    const dir = path.join(WIKI, folder);
    listMarkdown(dir).forEach(function (name) {
      const slug = name.replace(/\.md$/i, "");
      files.push({
        absPath: path.join(dir, name),
        type: type,
        slug: slug,
        route: folder + "/" + slug
      });
    });
  });

  return files;
}

function build() {
  const files = collectFiles();
  const slugIndex = {};
  const seen = {};

  files.forEach(function (file) {
    if (seen[file.slug]) fail("duplicate slug " + file.slug);
    seen[file.slug] = true;
    const raw = read(file.absPath);
    if (file.type === "index") {
      file.markdown = raw;
      file.title = firstHeading(raw, "Index");
      file.side = "both";
      file.evidence = "";
      file.summary = "";
      file.nav = "";
      file.body = raw.replace(/^#\s+.+\n+/, "");
    } else {
      const parsed = parseFrontMatter(raw, path.relative(ROOT, file.absPath));
      file.meta = parsed.meta;
      file.body = parsed.body;
      file.markdown = parsed.body;
      file.title = parsed.meta.title || firstHeading(parsed.body, file.slug);
      file.side = parsed.meta.side || "";
      file.evidence = parsed.meta.evidence || "";
      file.summary = parsed.meta.summary || "";
      file.nav = parsed.meta.nav || "";
      if (!file.side) fail(file.slug + " is missing side");
      if (["history", "art", "both"].indexOf(file.side) === -1) {
        fail(file.slug + " has invalid side " + file.side);
      }
    }
    slugIndex[file.slug] = file;
  });

  REQUIRED_SLUGS.forEach(function (slug) {
    if (!slugIndex[slug]) fail("missing required page " + slug);
  });

  const missing = [];
  files.forEach(function (file) {
    extractWikiLinks(file.markdown).forEach(function (link) {
      if (!slugIndex[link]) missing.push(file.slug + " -> [[" + link + "]]");
    });
  });
  if (missing.length) fail("broken wiki links:\n  " + missing.join("\n  "));

  const pages = files.map(function (file) {
    return {
      type: file.type,
      typeLabel: TYPE_LABELS[file.type] || file.type,
      slug: file.slug,
      route: file.route,
      title: file.title,
      side: file.side,
      evidence: file.evidence,
      summary: file.summary,
      nav: file.nav,
      html: renderMarkdown(file.body.replace(/^\s*#\s+.+\n+/, ""), slugIndex),
      text: stripMarkdown(file.title + "\n" + file.markdown),
      excerpt: excerptFrom(file.markdown, file.summary)
    };
  });

  const syntheses = pages
    .filter(function (page) {
      return page.type === "synthesis";
    })
    .map(function (page) {
      return {
        slug: page.slug,
        route: page.route,
        title: page.title,
        excerpt: page.excerpt,
        side: page.side,
        navLabel: page.nav || page.title
      };
    });

  const historyCount = pages.filter(function (page) {
    return page.side === "history" || page.side === "both";
  }).length;
  const artCount = pages.filter(function (page) {
    return page.side === "art" || page.side === "both";
  }).length;

  if (!syntheses.some(function (item) { return item.side === "history"; })) {
    fail("no history syntheses");
  }
  if (!syntheses.some(function (item) { return item.side === "art"; })) {
    fail("no art syntheses");
  }

  const corpus = {
    title: "The History and Art of Self-Development and Psychology",
    generatedFrom: ["research/wiki/"],
    counts: {
      syntheses: pages.filter(function (page) { return page.type === "synthesis"; }).length,
      sources: pages.filter(function (page) { return page.type === "source"; }).length,
      entities: pages.filter(function (page) { return page.type === "entity"; }).length,
      concepts: pages.filter(function (page) { return page.type === "concept"; }).length,
      pages: pages.length,
      history: historyCount,
      art: artCount
    },
    syntheses: syntheses,
    pages: pages
  };

  rmDir(OUT);
  ensureDir(OUT);
  ensureDir(path.join(OUT, "assets"));
  ensureDir(path.join(OUT, "data"));

  copyFile(path.join(SITE_SRC, "index.html"), path.join(OUT, "index.html"));
  copyFile(path.join(SITE_SRC, "assets", "site.css"), path.join(OUT, "assets", "site.css"));
  copyFile(path.join(SITE_SRC, "assets", "site.js"), path.join(OUT, "assets", "site.js"));
  copyFile(path.join(SITE_SRC, "assets", "favicon.svg"), path.join(OUT, "assets", "favicon.svg"));

  fs.writeFileSync(path.join(OUT, "data", "corpus.js"), "window.SDP_CORPUS = " + JSON.stringify(corpus) + ";\n");
  fs.writeFileSync(path.join(OUT, "data", "corpus.json"), JSON.stringify(corpus, null, 2));
  fs.writeFileSync(path.join(OUT, ".nojekyll"), "");

  const indexHtml = read(path.join(OUT, "index.html"));
  if (indexHtml.indexOf('href="./assets/site.css"') === -1) fail("index.html is missing relative CSS path");
  if (indexHtml.indexOf('src="./assets/site.js"') === -1) fail("index.html is missing relative JS path");
  if (indexHtml.indexOf('src="./data/corpus.js"') === -1) fail("index.html is missing relative corpus path");

  console.log(
    "built _site: " +
      corpus.counts.pages +
      " pages, " +
      corpus.counts.syntheses +
      " syntheses, " +
      corpus.counts.concepts +
      " ideas, " +
      corpus.counts.entities +
      " people, " +
      corpus.counts.sources +
      " sources"
  );
}

build();
