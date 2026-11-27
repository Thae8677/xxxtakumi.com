/* Standalone search for the statically exported homepage.
   Same behavior as the old site.js search: index from /site.json
   (nav, hub entries, pages, posts), filter by title. No dependencies. */
(function () {
  "use strict";
  function esc(s) {
    return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  function setup(settings) {
    var btn = document.getElementById("searchBtn");
    if (!btn || window.__takumiSearchReady) return;
    window.__takumiSearchReady = true;
    var overlay = document.createElement("div");
    overlay.className = "search-overlay";
    overlay.hidden = true;
    overlay.innerHTML = '<button class="search-close" aria-label="关闭">×</button><input id="searchInput" type="search" placeholder="搜索本站…" autocomplete="off"><div class="search-results" id="searchResults"></div>';
    document.body.appendChild(overlay);
    var input = overlay.querySelector("input");
    var results = overlay.querySelector("#searchResults");
    var index = [];
    (settings.nav || []).forEach(function (n) { if (n.visible !== false) index.push({ t: n.label, d: "导航", href: n.href }); });
    (settings.hub || []).forEach(function (h) { if (h.visible !== false) index.push({ t: h.label, d: "分享", href: h.href }); });
    Object.keys(settings.pages || {}).forEach(function (k) { index.push({ t: settings.pages[k].title, d: "页面", href: "/section.html?page=" + k }); });
    ["blog", "notes"].forEach(function (kind) {
      (((settings.posts || {})[kind]) || []).forEach(function (p) {
        index.push({ t: p.title, d: kind === "blog" ? "博客" : "笔记", href: "/section.html?page=" + kind + "&post=" + p.id });
      });
    });
    function run() {
      var kw = input.value.trim().toLowerCase();
      results.innerHTML = index.filter(function (it) { return !kw || it.t.toLowerCase().indexOf(kw) > -1; })
        .map(function (it) { return '<a href="' + esc(it.href) + '"><small>' + esc(it.d) + "</small>" + esc(it.t) + "</a>"; }).join("") || "<p style='color:#a3a3a3'>没有找到。</p>";
    }
    btn.addEventListener("click", function () { overlay.hidden = false; run(); input.focus(); });
    overlay.querySelector(".search-close").addEventListener("click", function () { overlay.hidden = true; });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.hidden = true; });
    input.addEventListener("input", run);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") overlay.hidden = true; });
  }
  fetch("/site.json", { cache: "no-store" })
    .then(function (r) { return r.json(); })
    .then(setup)
    .catch(function () { /* search stays unavailable; page still works */ });
})();
