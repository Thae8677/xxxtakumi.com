/* Shared renderer: reads /site.json and applies theme, nav, hero,
   hub entries, section text and per-control styles. The static HTML
   carries fallback content so the page still renders if the fetch fails. */
(function () {
  "use strict";
  var DEFAULTS = {
    version: 1,
    domain: "xxxtakumi.com",
    theme: { background: "#000000", backgroundImage: "", textColor: "#fafafa", mutedColor: "#a3a3a3", fontFamily: "system", fontSize: 16, controlScale: 1, navFontSize: 16, footerText: "© Takumi 2026." },
    nav: [
      { label: "首页", href: "/" },
      { label: "关于", href: "/section.html?page=about" },
      { label: "博客", href: "/section.html?page=blog" },
      { label: "笔记", href: "/section.html?page=notes" },
      { label: "分享", href: "/shares.html" }
    ],
    hero: { avatar: "", avatarCaption: "ID/TAKUMI", avatarSize: 220, title: "Takumi", intro: "", links: [] },
    contacts: [],
    hub: [
      { id: "favorites", label: "收藏", href: "/section.html?section=favorites" },
      { id: "tools", label: "工具", href: "/section.html?section=tools" },
      { id: "opensource", label: "开源", href: "/section.html?section=opensource" },
      { id: "github", label: "github 收藏", href: "/stars.html" }
    ],
    pages: {},
    sections: {},
    styles: {}
  };
  var FONT_STACKS = {
    system: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    serif: 'Georgia,"Songti SC","SimSun",serif',
    sans: '"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif',
    mono: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace'
  };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function merge(base, over) {
    if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(over).forEach(function (k) { out[k] = merge(base && base[k], over[k]); });
    return out;
  }

  function applyStyles(settings) {
    var styles = settings.styles || {};
    document.querySelectorAll("[data-control]").forEach(function (el) {
      var st = styles[el.getAttribute("data-control")];
      if (!st) return;
      if (st.visible === false) { el.style.display = "none"; return; }
      if (st.fontSize) el.style.fontSize = st.fontSize + "px";
      if (st.color) el.style.color = st.color;
      if (st.align) el.style.textAlign = st.align;
    });
    (settings.nav || []).forEach(function (item, i) {
      var link = document.querySelector('nav.main a[data-nav-index="' + i + '"]');
      if (link && item.visible === false) link.style.display = "none";
    });
  }

  function currentPath() {
    var p = location.pathname;
    if (p === "/section.html") {
      var q = new URLSearchParams(location.search);
      return q.get("page") ? "/section.html?page=" + q.get("page") : "/section.html?section=" + q.get("section");
    }
    return p === "/" ? "/" : p;
  }

  function renderChrome(settings) {
    var root = document.documentElement;
    var t = settings.theme || {};
    root.style.setProperty("--bg", t.background || "#000");
    root.style.setProperty("--bg-image", t.backgroundImage ? "url(" + JSON.stringify(t.backgroundImage) + ")" : "none");
    root.style.setProperty("--text", t.textColor || "#fafafa");
    root.style.setProperty("--muted", t.mutedColor || "#a3a3a3");
    root.style.setProperty("--font", FONT_STACKS[t.fontFamily] || FONT_STACKS.system);
    root.style.setProperty("--base-size", (t.fontSize || 16) + "px");
    root.style.setProperty("--control-scale", t.controlScale || 1);
    root.style.setProperty("--nav-size", (t.navFontSize || 16) + "px");
    document.querySelectorAll(".domain").forEach(function (el) { el.textContent = settings.domain || "xxxtakumi.com"; });
    var here = currentPath();
    document.querySelectorAll("nav.main").forEach(function (nav) {
      nav.querySelectorAll("a[data-nav-index]").forEach(function (a, i) {
        var item = settings.nav[i];
        if (!item) return;
        a.textContent = item.label;
        a.href = item.href;
        if (item.href === here || (item.href === "/" && here === "/")) a.classList.add("current");
      });
    });
    document.querySelectorAll(".footer-text").forEach(function (el) { el.textContent = t.footerText || ""; });
    document.querySelectorAll("footer.site nav").forEach(function (nav) {
      nav.innerHTML = settings.nav.map(function (item, i) {
        if (item.visible === false) return "";
        return '<a href="' + esc(item.href) + '">' + esc(item.label) + "</a>";
      }).join("<span>·</span>");
    });
  }

  function renderHero(settings) {
    var hero = settings.hero || {};
    var img = document.getElementById("heroAvatar");
    if (img && hero.avatar) img.src = hero.avatar;
    if (img) img.style.setProperty("--avatar-size", (hero.avatarSize || 220) + "px");
    var cap = document.getElementById("heroCaption");
    if (cap) cap.textContent = hero.avatarCaption || "";
    var title = document.getElementById("heroTitle");
    if (title) title.textContent = hero.title || "";
    var intro = document.getElementById("heroIntro");
    if (intro) intro.textContent = hero.intro || "";
    var row = document.getElementById("linksRow");
    if (row) {
      var parts = [];
      (hero.links || []).forEach(function (l) {
        if (l.visible === false || !l.url) return;
        parts.push('<a href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.label) + (l.handle ? " " + esc(l.handle) : "") + "</a>");
      });
      (settings.contacts || []).forEach(function (c) {
        if (c.visible === false || !c.url) return;
        var style = "";
        if (c.fontSize) style += "font-size:" + c.fontSize + "px;";
        if (c.color) style += "color:" + c.color + ";";
        parts.push('<a href="' + esc(c.url) + '" target="_blank" rel="noopener" style="' + esc(style) + '">' + esc(c.label) + "</a>");
      });
      row.innerHTML = parts.join('<span class="sep">·</span>');
      row.style.display = parts.length ? "" : "none";
    }
  }

  function renderHub(settings) {
    var list = document.getElementById("hubList");
    if (!list) return;
    list.innerHTML = (settings.hub || []).filter(function (e) { return e.visible !== false; }).map(function (e) {
      var style = "";
      if (e.fontSize) style += "font-size:" + e.fontSize + "px;";
      if (e.color) style += "color:" + e.color + ";";
      return '<a class="hub-row" data-control="hub-entry" style="' + esc(style) + '" href="' + esc(e.href) + '"><span>' + esc(e.label) + '</span><span class="arrow">›</span></a>';
    }).join("");
  }

  function renderSection(settings) {
    var q = new URLSearchParams(location.search);
    var titleEl = document.getElementById("secTitle");
    var textEl = document.getElementById("secText");
    if (!titleEl || !textEl) return;
    var key = q.get("page") || q.get("section") || "";
    var src = q.get("page") ? (settings.pages || {}) : (settings.sections || {});
    var entry = src[key];
    if (entry) {
      titleEl.textContent = entry.title || key;
      textEl.textContent = entry.text || "";
      document.title = (entry.title || key) + " · " + (settings.domain || "");
    }
  }

  function setupSearch(settings) {
    var btn = document.getElementById("searchBtn");
    if (!btn) return;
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

  function render(settings) {
    renderChrome(settings);
    renderHero(settings);
    renderHub(settings);
    renderSection(settings);
    applyStyles(settings);
    setupSearch(settings);
  }

  document.addEventListener("DOMContentLoaded", function () {
    fetch("/site.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { render(merge(DEFAULTS, data || {})); })
      .catch(function () { render(DEFAULTS); });
  });
})();
