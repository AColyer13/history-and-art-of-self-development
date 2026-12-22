(function () {
  "use strict";

  var corpus = window.SDP_CORPUS;
  var app = document.getElementById("app");
  var nav = document.getElementById("site-nav");
  var navToggle = document.getElementById("nav-toggle");
  var themeToggle = document.getElementById("theme-toggle");
  var headerSearch = document.getElementById("header-search");
  var headerQ = document.getElementById("header-q");

  if (!corpus) {
    app.innerHTML = '<p class="error">The archive data failed to load.</p>';
    return;
  }

  var pagesByRoute = {};
  var pagesBySlug = {};
  corpus.pages.forEach(function (page) {
    pagesByRoute[page.route] = page;
    pagesBySlug[page.slug] = page;
  });

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
  }

  function setTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try { localStorage.setItem("sdp-theme", theme); } catch (e) {}
    themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  }

  setTheme(currentTheme());
  themeToggle.addEventListener("click", function () {
    setTheme(currentTheme() === "dark" ? "light" : "dark");
  });

  navToggle.addEventListener("click", function () {
    var open = nav.classList.toggle("is-open");
    navToggle.setAttribute("aria-expanded", open ? "true" : "false");
  });

  headerSearch.addEventListener("submit", function (event) {
    event.preventDefault();
    var q = headerQ.value.trim();
    location.hash = q ? "#/search?q=" + encodeURIComponent(q) : "#/search";
  });

  function parseHash() {
    var raw = (location.hash || "#/").replace(/^#/, "");
    if (!raw || raw === "/") return { path: "/", query: {} };
    var qIndex = raw.indexOf("?");
    var path = qIndex === -1 ? raw : raw.slice(0, qIndex);
    var search = qIndex === -1 ? "" : raw.slice(qIndex + 1);
    var query = {};
    search.split("&").forEach(function (pair) {
      if (!pair) return;
      var parts = pair.split("=");
      query[decodeURIComponent(parts[0])] = decodeURIComponent(parts[1] || "");
    });
    if (path.charAt(0) !== "/") path = "/" + path;
    return { path: path, query: query };
  }

  function fillNav() {
    var historyNav = document.getElementById("nav-history");
    var artNav = document.getElementById("nav-art");
    corpus.syntheses.forEach(function (item) {
      var a = document.createElement("a");
      a.href = "#/" + item.route;
      a.setAttribute("data-nav", item.route);
      a.textContent = item.navLabel;
      if (item.side === "art") artNav.appendChild(a);
      else historyNav.appendChild(a);
    });
  }

  function markNav(path) {
    var links = nav.querySelectorAll("a");
    links.forEach(function (link) {
      var href = (link.getAttribute("href") || "").replace(/^#/, "");
      var active = href === path || (path.indexOf(href + "/") === 0 && href !== "/");
      if (href === "/" && path === "/") active = true;
      link.classList.toggle("is-active", active);
    });
  }

  function pageByType(type) {
    return corpus.pages.filter(function (page) { return page.type === type; });
  }

  function excerpt(text, n) {
    var clean = String(text || "").replace(/\s+/g, " ").trim();
    if (clean.length <= n) return clean;
    return clean.slice(0, n).replace(/\s+\S*$/, "") + "…";
  }

  function stat(value, label) {
    return '<div class="stat"><strong>' + escapeHtml(value) + "</strong><span>" + escapeHtml(label) + "</span></div>";
  }

  function card(href, meta, title, body) {
    return '<a class="card" href="' + href + '"><span class="meta">' + escapeHtml(meta) + "</span><h3>" +
      escapeHtml(title) + "</h3><p>" + escapeHtml(body) + "</p></a>";
  }

  function evidenceBadge(page) {
    if (!page.evidence) return "";
    return ' <span class="badge ' + escapeHtml(page.evidence) + '">' + escapeHtml(page.evidence) + "</span>";
  }

  function sideBadge(page) {
    if (!page.side || page.side === "both") return ' <span class="badge history">history and art</span>';
    return ' <span class="badge ' + escapeHtml(page.side) + '">' + escapeHtml(page.side) + "</span>";
  }

  function synthesisCards(side, skipSlug) {
    var html = '<div class="card-grid">';
    corpus.syntheses.filter(function (item) {
      return item.side === side && item.slug !== skipSlug;
    }).forEach(function (item) {
      html += '<a class="card" href="#/' + item.route + '"><span class="meta">' +
        escapeHtml(side === "history" ? "History" : "Art") + "</span><h3>" +
        escapeHtml(item.title) + "</h3><p>" + escapeHtml(item.excerpt) + "</p></a>";
    });
    html += "</div>";
    return html;
  }

  function renderHome() {
    var counts = corpus.counts;
    var html = "";
    html += '<section class="hero">';
    html += '<p class="kicker">Public research archive</p>';
    html += "<h1>The History and Art of Self-Development and Psychology</h1>";
    html += '<p class="lede">History is the ideas and the people. Art is what actually works. This reading room keeps those two jobs apart: schools, books, and lives on one side; practices with a stated evidence grade on the other.</p>';
    html += '<div class="stats">';
    html += stat(counts.syntheses, "Syntheses");
    html += stat(counts.concepts, "Ideas");
    html += stat(counts.entities, "People");
    html += stat(counts.sources, "Sources");
    html += stat(counts.pages, "Pages");
    html += "</div></section>";

    html += '<section class="split">';
    html += '<div class="split-panel"><p class="kicker">History</p><h2>Ideas and people</h2>';
    html += "<p>Self-cultivation, scientific psychology, psychotherapy, and popular self-help, told through the figures and texts that carried them.</p>";
    html += '<a class="panel-link" href="#/history">Open the history side</a></div>';
    html += '<div class="split-panel"><p class="kicker">Art</p><h2>What actually works</h2>';
    html += "<p>Habits, therapy, attention, and self-belief, graded by evidence. Unsupported advice is not treated as established.</p>";
    html += '<a class="panel-link" href="#/art">Open the art side</a></div>';
    html += "</section>";

    html += '<section class="group"><h2>History · ideas and people</h2>' + synthesisCards("history") + "</section>";
    html += '<section class="group"><h2>Art · what actually works</h2>' + synthesisCards("art") + "</section>";

    html += '<section class="group"><h2>Books held for this archive</h2><div class="card-grid">';
    html += card("#/sources/atomic-habits", "Source", "Atomic Habits", "James Clear’s popular synthesis of habit research. Practical, not a clinical trial.");
    html += card("#/sources/courage-to-create", "Source", "The Courage to Create", "Rollo May on creativity, anxiety, and the courage to bring something new into being.");
    html += card("#/sources/evolving-self", "Source", "The Evolving Self", "Robert Kegan’s constructive-developmental account of how people organize meaning.");
    html += card("#/concepts/evidence-grades", "Idea", "Evidence grades", "How this archive marks strong, moderate, mixed, weak, and lore.");
    html += "</div></section>";
    return html;
  }

  function renderSide(side) {
    var history = side === "history";
    var html = '<header class="article-header"><p class="kicker">' + (history ? "History" : "Art") + "</p>";
    html += "<h1>" + (history ? "History: ideas and people" : "Art: what actually works") + "</h1>";
    html += '<p class="lede">' + (history
      ? "The history side follows traditions of self-cultivation, the rise of psychology as a science, the schools of psychotherapy, and the popular self-help trade."
      : "The art side asks which practices, habits, and therapies have recorded effects, and how strong that record is.") +
      "</p></header>";
    html += synthesisCards(side, history ? "history-ideas-and-people" : "art-what-actually-works");
    html += '<section class="group"><h2>' + (history ? "People on this side" : "Practices and grades") + "</h2><div class=\"card-grid\">";
    corpus.pages.filter(function (page) {
      return page.type === (history ? "entity" : "concept") && (page.side === side || page.side === "both");
    }).sort(function (a, b) {
      return a.title.localeCompare(b.title);
    }).forEach(function (page) {
      html += card("#/" + page.route, page.typeLabel, page.title, page.excerpt);
    });
    html += "</div></section>";
    html += '<p><a href="#/' + (history ? "entities" : "concepts") + '">Open the full catalog</a></p>';
    return html;
  }

  function renderCatalog(type, heading, intro) {
    var pages = pageByType(type).slice().sort(function (a, b) {
      return a.title.localeCompare(b.title);
    });
    var html = '<header class="article-header"><p class="kicker">Catalog</p><h1>' +
      escapeHtml(heading) + "</h1><p class=\"lede\">" + escapeHtml(intro) + "</p></header>";
    html += '<ul class="catalog-list">';
    pages.forEach(function (page) {
      html += '<li><a href="#/' + page.route + '"><span>' + escapeHtml(page.title) +
        '</span><span class="meta">' + escapeHtml(page.side) + "</span></a></li>";
    });
    html += "</ul>";
    return html;
  }

  function renderArticle(page) {
    if (!page) return '<p class="error">That page is not in the archive.</p>';
    var html = '<article class="prose">';
    html += '<header class="article-header"><p class="crumbs"><a href="#/">Home</a> / ' +
      escapeHtml(page.typeLabel) + " / " + escapeHtml(page.title) + '</p><p class="kicker">' +
      escapeHtml(page.typeLabel) + sideBadge(page) + evidenceBadge(page) + "</p><h1>" +
      escapeHtml(page.title) + "</h1></header>";
    html += page.html;
    html += "</article>";
    return html;
  }

  function searchCorpus(q) {
    var needle = q.toLowerCase();
    var results = [];
    corpus.pages.forEach(function (page) {
      var hay = (page.title + " " + page.text + " " + page.slug + " " + page.type + " " + page.side + " " + page.evidence).toLowerCase();
      if (hay.indexOf(needle) !== -1) {
        var titleHit = page.title.toLowerCase().indexOf(needle) !== -1;
        var slugHit = page.slug.toLowerCase().indexOf(needle.replace(/\s+/g, "-")) !== -1;
        results.push({
          href: "#/" + page.route,
          type: page.typeLabel,
          title: page.title,
          snippet: snippet(page.excerpt || page.text, needle),
          score: (titleHit ? 0 : 2) + (slugHit ? 0 : 1)
        });
      }
    });
    return results;
  }

  function snippet(text, needle) {
    var clean = String(text || "").replace(/\s+/g, " ");
    var idx = clean.toLowerCase().indexOf(needle);
    if (idx === -1) return excerpt(clean, 180);
    if (clean.toLowerCase().indexOf(needle) === 0 && clean.length > needle.length + 8) {
      return excerpt(clean, 180);
    }
    var start = Math.max(0, idx - 70);
    var piece = clean.slice(start, start + 200);
    return (start > 0 ? "…" : "") + piece + (start + 200 < clean.length ? "…" : "");
  }

  function renderSearch(query) {
    var q = query.q || "";
    var type = query.type || "";
    var html = '<header class="article-header"><p class="kicker">Full-text search</p><h1>Search the archive</h1>';
    html += '<p class="lede">Search history pages, art pages, people, ideas, and sources.</p></header>';
    html += '<form class="search-panel" id="search-form">';
    html += '<input type="search" name="q" value="' + escapeHtml(q) + '" placeholder="Search the archive" autofocus>';
    html += "</form>";
    html += '<div class="chip-row" id="search-types">';
    ["", "synthesis", "concept", "entity", "source"].forEach(function (value) {
      var label = "All";
      if (value === "synthesis") label = "Syntheses";
      if (value === "concept") label = "Ideas";
      if (value === "entity") label = "People";
      if (value === "source") label = "Sources";
      html += '<button type="button" class="chip' + (type === value ? " is-active" : "") + '" data-type="' +
        value + '">' + label + "</button>";
    });
    html += "</div>";

    if (!q) {
      html += '<p class="empty">Enter a name, practice, book, or school to search.</p>';
      return html;
    }

    var rank = { Synthesis: 1, Idea: 2, Person: 3, Source: 4, Index: 5 };
    var results = searchCorpus(q).filter(function (item) {
      if (!type) return true;
      if (type === "synthesis") return item.type === "Synthesis";
      if (type === "concept") return item.type === "Idea";
      if (type === "entity") return item.type === "Person";
      if (type === "source") return item.type === "Source";
      return true;
    }).sort(function (a, b) {
      if (a.score !== b.score) return a.score - b.score;
      return (rank[a.type] || 9) - (rank[b.type] || 9);
    });

    html += "<p>" + results.length + " result" + (results.length === 1 ? "" : "s") + " for “" + escapeHtml(q) + "”.</p>";
    if (!results.length) {
      html += '<p class="empty">No pages match that search.</p>';
      return html;
    }
    html += '<ul class="result-list">';
    results.forEach(function (item) {
      html += "<li><a href=\"" + item.href + "\"><span class=\"meta\">" + escapeHtml(item.type) +
        "</span><h3>" + escapeHtml(item.title) + "</h3><p>" + escapeHtml(item.snippet) + "</p></a></li>";
    });
    html += "</ul>";
    return html;
  }

  function bindSearch(query) {
    var form = document.getElementById("search-form");
    if (form) {
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var q = form.elements.q.value.trim();
        var type = query.type || "";
        var params = [];
        if (q) params.push("q=" + encodeURIComponent(q));
        if (type) params.push("type=" + encodeURIComponent(type));
        location.hash = "#/search" + (params.length ? "?" + params.join("&") : "");
      });
    }
    var chips = document.getElementById("search-types");
    if (chips) {
      chips.addEventListener("click", function (event) {
        var button = event.target.closest("button[data-type]");
        if (!button) return;
        var type = button.getAttribute("data-type") || "";
        var q = query.q || "";
        var params = [];
        if (q) params.push("q=" + encodeURIComponent(q));
        if (type) params.push("type=" + encodeURIComponent(type));
        location.hash = "#/search" + (params.length ? "?" + params.join("&") : "");
      });
    }
  }

  function render() {
    var parsed = parseHash();
    var path = parsed.path;
    var query = parsed.query;
    var html = "";
    var title = "The History and Art of Self-Development and Psychology";

    if (path === "/" || path === "") {
      html = renderHome();
    } else if (path === "/history") {
      html = renderSide("history");
      title = "History · " + title;
    } else if (path === "/art") {
      html = renderSide("art");
      title = "Art · " + title;
    } else if (path === "/search") {
      html = renderSearch(query);
      title = "Search · " + title;
    } else if (path === "/syntheses") {
      html = renderCatalog("synthesis", "Syntheses", "Overview pages for the history side and the art side.");
      title = "Syntheses · " + title;
    } else if (path === "/sources") {
      html = renderCatalog("source", "Sources", "Books, papers, and primary texts named in the wiki.");
      title = "Sources · " + title;
    } else if (path === "/entities") {
      html = renderCatalog("entity", "People", "Figures in the history of self-cultivation, psychology, and self-help.");
      title = "People · " + title;
    } else if (path === "/concepts") {
      html = renderCatalog("concept", "Ideas", "Schools, constructs, practices, and evidence labels.");
      title = "Ideas · " + title;
    } else {
      var route = path.replace(/^\//, "");
      var page = pagesByRoute[route];
      html = renderArticle(page);
      if (page) title = page.title + " · The History and Art of Self-Development and Psychology";
    }

    app.innerHTML = html;
    document.title = title;
    headerQ.value = path === "/search" ? (query.q || "") : "";
    markNav(path);
    nav.classList.remove("is-open");
    navToggle.setAttribute("aria-expanded", "false");
    bindSearch(query);
    window.scrollTo(0, 0);
  }

  document.getElementById("skip-link").addEventListener("click", function (event) {
    event.preventDefault();
    document.getElementById("main").focus();
  });

  fillNav();
  window.addEventListener("hashchange", render);
  if (!location.hash) location.hash = "#/";
  else render();
})();
