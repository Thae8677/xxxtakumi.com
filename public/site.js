/* Shared renderer: reads /site.json and applies theme, nav, hero,
   hub entries, section text, blog/note posts and per-control styles.
   The static HTML carries fallback content so the page still renders
   if the fetch fails. */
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
    posts: { blog: [], notes: [] },
    hubTitle: "分享",
    blocks: [],
    canvas: { elements: [] },
    styles: {}
  };
  var FONT_STACKS = {
    system: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    serif: 'Georgia,"Songti SC","SimSun",serif',
    sans: '"Helvetica Neue",Arial,"PingFang SC","Microsoft YaHei",sans-serif',
    mono: 'ui-monospace,SFMono-Regular,Menlo,Consolas,monospace',
    kaiti: '"Kaiti SC","KaiTi","STKaiti","楷体","BiauKai",serif',
    fangsong: '"FangSong","STFangsong","仿宋","FangSong_GB2312",serif',
    yuanti: '"Yuanti SC","YouYuan","幼圆",sans-serif',
    lishu: '"LiSu","STLisu","隶书",serif',
    "noto-serif": '"Noto Serif SC","Songti SC","SimSun",serif',
    "noto-sans": '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',
    dengxian: '"DengXian","等线","Microsoft YaHei",sans-serif'
  };
  var JUSTIFY = { left: "flex-start", center: "center", right: "flex-end" };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  /* 链接地址清洗：后台粘了整段分享文字时，从中抠出第一个 http(s) 链接；
     只有域名没写协议时补 https://，避免跳到站内相对地址、看起来“点不动” */
  function cleanLinkUrl(u) {
    var s = String(u == null ? "" : u).trim();
    if (!s) return s;
    var m = s.match(/https?:\/\/[^\s"'<>。，、；：！？]+/);
    if (m) return m[0].replace(/[\s),.;:!?。，、；：！？]+$/, "");
    if (/^[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+(\/\S*)?$/.test(s)) return "https://" + s;
    return s;
  }
  /* 主页链接统一列表：后台已合成 hero.links；contacts 只作老数据兼容，顺序跟在 links 后面 */
  var currentLinkItems = [];
  function linkItems(settings) {
    var hero = (settings && settings.hero) || {};
    var out = [];
    (hero.links || []).forEach(function (l, i) { out.push({ item: l, attrs: ' data-hero-link-index="' + i + '"' }); });
    ((settings && settings.contacts) || []).forEach(function (c, i) { out.push({ item: c, attrs: ' data-contact-index="' + i + '"' }); });
    return out;
  }
  function linkPart(entry, idx) {
    var l = entry.item;
    if (!l || l.visible === false) return "";
    if (l.kind === "qr" || l.qr) {
      if (!l.qr) return "";
      return '<button type="button" class="qr-link"' + entry.attrs + ' data-qr-index="' + idx + '">' + esc(l.label) + (l.handle ? " " + esc(l.handle) : "") + "</button>";
    }
    if (!l.url) return "";
    return '<a href="' + esc(cleanLinkUrl(l.url)) + '" target="_blank" rel="noopener"' + entry.attrs + '>' + esc(l.label) + (l.handle ? " " + esc(l.handle) : "") + "</a>";
  }
  /* 公众号二维码弹窗：点主页链接里的二维码项弹出，标题与副标题由后台设置 */
  var qrOverlay = null, qrReturnFocus = null, qrCloseTimer = null;
  function ensureQrModal() {
    if (qrOverlay) return qrOverlay;
    qrOverlay = document.createElement("div");
    qrOverlay.className = "qr-overlay";
    qrOverlay.hidden = true;
    qrOverlay.innerHTML = '<div class="qr-dialog" role="dialog" aria-modal="true" aria-labelledby="qrModalTitle">' +
      '<h3 id="qrModalTitle"></h3><p class="qr-sub" id="qrModalSub"></p>' +
      '<div class="qr-img-wrap"><img id="qrModalImg" alt="公众号二维码"></div>' +
      '<button type="button" class="qr-close">关闭</button></div>';
    document.body.appendChild(qrOverlay);
    qrOverlay.addEventListener("click", function (e) { if (e.target === qrOverlay) closeQrModal(); });
    qrOverlay.querySelector(".qr-close").addEventListener("click", closeQrModal);
    document.addEventListener("keydown", function (e) {
      if (!qrOverlay || qrOverlay.hidden) return;
      if (e.key === "Escape") closeQrModal();
      if (e.key === "Tab") { e.preventDefault(); qrOverlay.querySelector(".qr-close").focus(); }
    });
    return qrOverlay;
  }
  function openQrModal(qi, trigger) {
    var entry = currentLinkItems[qi];
    var l = entry && entry.item;
    if (!l || !l.qr) return;
    var ov = ensureQrModal();
    document.getElementById("qrModalTitle").textContent = l.qrTitle || l.label || "";
    document.getElementById("qrModalSub").textContent = l.qrSub || "微信长按识别或截图扫码";
    document.getElementById("qrModalImg").src = l.qr;
    qrReturnFocus = trigger || null;
    clearTimeout(qrCloseTimer);
    ov.classList.remove("is-closing");
    ov.hidden = false;
    document.body.style.overflow = "hidden";
    /* 进场与搜索面板同一套：双 rAF 后挂 is-open，遮罩淡入 + 对话框上浮 */
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (ov.hidden) return;
        ov.classList.add("is-open");
      });
    });
    ov.querySelector(".qr-close").focus();
  }
  function closeQrModal() {
    if (!qrOverlay || qrOverlay.hidden) return;
    clearTimeout(qrCloseTimer);
    qrOverlay.classList.remove("is-open");
    qrOverlay.classList.add("is-closing");
    var finish = function () {
      qrOverlay.hidden = true;
      qrOverlay.classList.remove("is-closing");
      document.body.style.overflow = "";
      if (qrReturnFocus && qrReturnFocus.focus) qrReturnFocus.focus();
      qrReturnFocus = null;
      qrCloseTimer = null;
    };
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else qrCloseTimer = setTimeout(finish, 170);
  }
  if (!window.__takumiQrReady) {
    window.__takumiQrReady = true;
    document.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest(".qr-link") : null;
      if (!b) return;
      openQrModal(parseInt(b.getAttribute("data-qr-index"), 10), b);
    });
  }
  /* 纯文字排版（页面介绍、首页介绍、栏目文字用）：写成什么样、发出来就什么样——
     换行、段首缩进、行中间的多个空格、粘贴的链接，全部原样保留；与文章正文同一套规则 */
  function textHtml(text) {
    var html = esc(text);
    html = html.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, function (m, t, u) {
      return '<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + t + "</a>";
    });
    html = html.replace(/https?:\/\/[A-Za-z0-9\-._~:\/?#@!$&'()*+,;=%]+/g, function (u) {
      var trail = "";
      var tm = u.match(/[.,;:!?。，、；：！？）】」]+$/);
      if (tm) { trail = tm[0]; u = u.slice(0, -tm[0].length); }
      return '<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + u + "</a>" + trail;
    });
    html = html.replace(/(^|\n)([ \t]+)/g, function (m, br, sp) {
      var nb = "";
      for (var i = 0; i < sp.length; i++) nb += sp[i] === "\t" ? "&nbsp;&nbsp;&nbsp;&nbsp;" : "&nbsp;";
      return br + nb;
    });
    html = html.replace(/(\S)( {2,})/g, function (m, pre, sp) {
      return pre + " " + new Array(sp.length).join("&nbsp;");
    });
    return html.replace(/\n/g, "<br>");
  }
  function merge(base, over) {
    if (!over || typeof over !== "object" || Array.isArray(over)) return over === undefined ? base : over;
    var out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    Object.keys(over).forEach(function (k) { out[k] = merge(base && base[k], over[k]); });
    return out;
  }
  function hasVal(v) { return v !== undefined && v !== null && v !== ""; }

  /* Build CSS declarations for one control style object. `forMobile`
     skips `visible:true` (only hiding is supported per-device). */
  function ctlDecls(id, st, forMobile) {
    var d = [];
    if (!st) return d;
    if (st.visible === false) { d.push("display:none"); return d; }
    if (forMobile && st.visible !== false) { /* showing is inherited */ }
    if (id === "hero-avatar") {
      if (hasVal(st.fontSize)) d.push("--avatar-size:" + st.fontSize + "px");
    } else if (hasVal(st.fontSize)) {
      d.push("font-size:" + st.fontSize + "px");
    }
    if (hasVal(st.color)) d.push("color:" + st.color);
    if (hasVal(st.fontFamily) && FONT_STACKS[st.fontFamily]) d.push("font-family:" + FONT_STACKS[st.fontFamily]);
    if (hasVal(st.align)) {
      d.push("text-align:" + st.align);
      if (id === "nav" || id === "hero-links") d.push("justify-content:" + (JUSTIFY[st.align] || "flex-start"));
    }
    if (st.order !== undefined && st.order !== null && st.order !== "" && isFinite(+st.order)) d.push("order:" + (+st.order));
    if (!st.locked && st.nudge && (+st.nudge.x || +st.nudge.y)) d.push("transform:translate(" + (+st.nudge.x || 0) + "px," + (+st.nudge.y || 0) + "px)");
    return d;
  }
  /* Locked (PPT-style): the object leaves flow layout and sits at an
     absolute spot inside its section, so siblings never move it. */
  function lockRule(src) {
    if (!src || !src.locked || !src.lockPos) return "";
    var p = src.lockPos;
    var d = ["position:absolute", "left:" + (+p.x || 0) + "px", "top:" + (+p.y || 0) + "px"];
    if (p.w) d.push("width:" + (+p.w) + "px");
    return d.join(";");
  }

  function applyStyles(settings) {
    var styles = settings.styles || {};
    var old = document.getElementById("ctl-styles");
    if (old) old.parentNode.removeChild(old);
    var css = [];
    /* Avatar base size comes from the hero settings; control styles override it. */
    var avSize = (settings.hero && settings.hero.avatarSize) || 220;
    css.push('[data-control="hero-avatar"] img{--avatar-size:' + avSize + 'px}');
    var hasOrder = false;
    Object.keys(styles).forEach(function (id) {
      var st = styles[id] || {};
      if (st.order !== undefined && st.order !== null && st.order !== "" && isFinite(+st.order)) hasOrder = true;
      if (st.mobile && st.mobile.order !== undefined && st.mobile.order !== null && st.mobile.order !== "" && isFinite(+st.mobile.order)) hasOrder = true;
      var sel = id === "hero-avatar" ? '[data-control="hero-avatar"]' : '[data-control="' + id + '"]';
      var decls = ctlDecls(id, st, false);
      if (id === "hero-avatar" && hasVal(st.position)) {
        /* Position applies to the .hero container, not the avatar wrapper. */
        css.push(".hero{flex-direction:" + (st.position === "right" ? "row-reverse" : st.position === "top" ? "column" : "row") + "}");
      }
      if (decls.length) css.push(sel + "{" + decls.join(";") + "}");
      var lk = lockRule(st);
      if (lk) css.push(sel + "{" + lk + "}");
      if (id === "nav" && hasVal(st.align) && st.align !== "left") css.push("nav.main .search-btn{margin-left:0}");
      if (id === "search-btn" && hasVal(st.fontSize)) css.push(sel + " svg{width:" + st.fontSize + "px;height:" + st.fontSize + "px}");
      var imgDecls = [];
      if (hasVal(st.fontSize)) imgDecls.push("--avatar-size:" + st.fontSize + "px");
      if (id === "hero-avatar" && imgDecls.length) css.push(sel + " img{" + imgDecls.join(";") + "}");
      var m = st.mobile || {};
      var hasMobile = hasVal(m.fontSize) || hasVal(m.color) || hasVal(m.fontFamily) || hasVal(m.align) || (m.order !== undefined && m.order !== null && m.order !== "" && isFinite(+m.order)) || hasVal(m.position) || m.visible === false || m.locked;
      if (hasMobile) {
        var mDecls = ctlDecls(id, m, true);
        var rules = [];
        if (mDecls.length) rules.push(sel + "{" + mDecls.join(";") + "}");
        var mLock = lockRule(m);
        if (mLock) rules.push(sel + "{" + mLock + "}");
        if (id === "nav" && hasVal(m.align)) rules.push("nav.main .search-btn{margin-left:" + (m.align === "left" ? "auto" : "0") + "}");
        if (id === "search-btn" && hasVal(m.fontSize)) rules.push(sel + " svg{width:" + m.fontSize + "px;height:" + m.fontSize + "px}");
        if (id === "hero-avatar") {
          if (hasVal(m.fontSize)) rules.push(sel + " img{--avatar-size:" + m.fontSize + "px !important}");
          if (hasVal(m.position)) rules.push(".hero{flex-direction:" + (m.position === "right" ? "row-reverse" : m.position === "top" ? "column" : "row") + "}");
        }
        if (rules.length) css.push("@media (max-width:640px){" + rules.join("") + "}");
      }
    });
    /* Per-item rules: each nav link / hero link / contact / hub entry /
       block carries its own desktop values plus a mobile override
       (@media max-width:640px), so the two widths never sync. */
    function itemDecls(it, forMobile, skip) {
      var src = forMobile ? (it.mobile || {}) : it;
      var d = [];
      if (!it || !src) return d;
      if (src.visible === false) { d.push("display:none"); return d; }
      if (forMobile && src.visible !== false && !hasVal(src.fontSize) && !hasVal(src.color) && !hasVal(src.align) && !hasVal(src.fontFamily) && !src.nudge && !src.locked) return d;
      skip = skip || {};
      if (!skip.font && hasVal(src.fontSize)) d.push("font-size:" + src.fontSize + "px");
      if (!skip.color && hasVal(src.color)) d.push("color:" + src.color);
      if (hasVal(src.fontFamily) && FONT_STACKS[src.fontFamily]) d.push("font-family:" + FONT_STACKS[src.fontFamily]);
      if (hasVal(src.align)) d.push("text-align:" + src.align);
      if (src.locked && src.lockPos) {
        var p = src.lockPos;
        d.push("position:absolute", "left:" + (+p.x || 0) + "px", "top:" + (+p.y || 0) + "px");
        if (p.w) d.push("width:" + (+p.w) + "px");
      } else if (src.nudge && (+src.nudge.x || +src.nudge.y)) d.push("transform:translate(" + (+src.nudge.x || 0) + "px," + (+src.nudge.y || 0) + "px)");
      return d;
    }
    function pushItemRules(items, selFn, skip) {
      (items || []).forEach(function (it, i) {
        var sel = selFn(it, i);
        if (!sel) return;
        var dd = itemDecls(it, false, skip);
        if (dd.length) css.push(sel + "{" + dd.join(";") + "}");
        var md = itemDecls(it, true, skip);
        if (md.length) css.push("@media (max-width:640px){" + sel + "{" + md.join(";") + "}}");
      });
    }
    var hubCtl = styles["hub-entry"] || {};
    pushItemRules(settings.nav, function (it, i) {
      return 'header.site nav.main a[data-nav-index="' + i + '"],footer.site nav a[data-nav-index="' + i + '"]';
    });
    pushItemRules((settings.hero || {}).links, function (it, i) {
      return '#linksRow a[data-hero-link-index="' + i + '"]';
    });
    pushItemRules(settings.contacts, function (it, i) {
      return '#linksRow a[data-contact-index="' + i + '"]';
    });
    pushItemRules(settings.hub, function (e) {
      return '.hub-row[data-hub-id="' + (e.id || "") + '"]';
    }, { font: hasVal(hubCtl.fontSize), color: hasVal(hubCtl.color) });
    pushItemRules(settings.blocks, function (b) {
      return '.block[data-block-id="' + (b.id || "") + '"]';
    });
    document.documentElement.classList.toggle("ctl-order", hasOrder);
    var styleEl = document.createElement("style");
    styleEl.id = "ctl-styles";
    styleEl.textContent = css.join("\n");
    document.head.appendChild(styleEl);
    (settings.nav || []).forEach(function (item, i) {
      var link = document.querySelector('nav.main a[data-nav-index="' + i + '"]');
      if (link && item.visible === false) link.style.display = "none";
    });
  }

  /* 单页路由：当前视图由 hash 决定（#blog / #section/favorites / #stars …），不再读路径 */
  function currentPath() {
    var h = (location.hash || "").replace(/^#/, "");
    var seg = (h.split("?")[0] || "").split("/")[0] || "";
    if (seg === "about" || seg === "blog" || seg === "notes") return "/section?page=" + seg;
    if (seg === "section") {
      var key = (h.split("?")[0] || "").split("/")[1] || "";
      return "/section?section=" + key;
    }
    if (seg === "shares") return "/shares";
    if (seg === "stars") return "/stars";
    if (seg === "favorites") return "/favorites";
    return "/";
  }
  /* 数据里仍是旧式 href（/section.html?page=blog）：渲染时换成单页 hash，深链带 ?post= */
  function hashHref(h) {
    var s = String(h || "");
    var post = "";
    var pm = /#post-([\w-]+)$/.exec(s);
    if (pm) { post = pm[1]; s = s.slice(0, pm.index); }
    var r = "";
    var m = /section\.html\?page=(about|blog|notes)/.exec(s);
    if (m) r = "#" + m[1];
    else {
      var g = /section\.html\?section=([\w-]+)/.exec(s);
      if (g) r = "#section/" + g[1];
      else if (/shares\.html?$/.test(s)) r = "#shares";
      else if (/stars\.html?$/.test(s)) r = "#stars";
      else if (s === "/" || s === "" || /index\.html?$/.test(s)) r = "#";
      else r = s;
    }
    return post ? r + "?post=" + post : r;
  }
  /* 当前 hash 拆成 renderSection 要的 {page, section, post} */
  function hashRoute() {
    var h = (location.hash || "").replace(/^#/, "");
    var parts = h.split("?");
    var segs = (parts[0] || "").split("/");
    var q = {};
    if (parts[1]) parts[1].split("&").forEach(function (kv) { var p = kv.split("="); q[decodeURIComponent(p[0] || "")] = decodeURIComponent(p[1] || ""); });
    var first = segs[0] || "";
    var out = { page: "", section: "", post: q.post || "" };
    if (first === "about" || first === "blog" || first === "notes") out.page = first;
    else if (first === "section") out.section = segs[1] || "";
    return out;
  }

  /* 导航 href 可能是 /section.html?page=x 这种旧式写法，与干净 URL /section?page=x 是同一页；.html 在 ? 之前，不在字符串末尾，比较时去掉它 */
  function normHref(h) { return String(h || "").replace(/\.html(\?|$)/, "$1"); }

  /* 浅色模式的色板（固定值，与 cocoios 的浅色一致）；深色沿用后台 theme 设置 */
  var LIGHT_VARS = { background: "#f4f4f6", text: "#111114", muted: "#6e6e76" };
  var lastSettings = null;
  function applyThemeVars(settings) {
    var t = (settings && settings.theme) || {};
    var light = document.documentElement.getAttribute("data-theme") === "light";
    var root = document.documentElement;
    root.style.setProperty("--bg", light ? LIGHT_VARS.background : (t.background || "#000"));
    root.style.setProperty("--bg-image", (!light && t.backgroundImage) ? "url(" + JSON.stringify(t.backgroundImage) + ")" : "none");
    root.style.setProperty("--text", light ? LIGHT_VARS.text : (t.textColor || "#fafafa"));
    root.style.setProperty("--muted", light ? LIGHT_VARS.muted : (t.mutedColor || "#a3a3a3"));
  }
  /* 切换主题时只重算颜色变量，不重渲染导航与标题 */
  window.__takumiApplyTheme = function () { if (lastSettings) applyThemeVars(lastSettings); };

  /* 烘焙壳已是渲染结果时不重建节点：innerHTML 相同就跳过赋值，否则每次加载都会重建卡片、入场动画重播一次，看着像闪屏 */
  function setHtml(el, html) { if (el && el.innerHTML !== html) el.innerHTML = html; }
  function renderChrome(settings) {
    var root = document.documentElement;
    var t = settings.theme || {};
    lastSettings = settings;
    applyThemeVars(settings);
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
        a.href = hashHref(item.href);
        if (normHref(item.href) === here) { a.classList.add("current"); a.setAttribute("aria-current", "page"); }
        else { a.classList.remove("current"); a.removeAttribute("aria-current"); }
      });
    });
    document.querySelectorAll(".footer-text").forEach(function (el) { el.textContent = t.footerText || ""; });
    /* 浏览器标签标题：当前是哪个页面，标签就显示哪个页面名 + · Takumi */
    (function () {
      var cur = "";
      (settings.nav || []).forEach(function (item) { if (normHref(item.href) === here) cur = item.label; });
      document.title = (cur ? cur + " · " : "") + "Takumi";
    })();
    document.querySelectorAll("footer.site").forEach(function (ft) {
      var fd = t.footerDivider;
      ft.style.borderTop = fd ? (fd.visible === false ? "none" : ((fd.width == null ? 1 : +fd.width) + "px solid " + (fd.color || "var(--line)"))) : "";
    });
    document.querySelectorAll("footer.site nav").forEach(function (nav) {
      setHtml(nav, settings.nav.map(function (item, i) {
        if (item.visible === false) return "";
        return '<a href="' + esc(hashHref(item.href)) + '" data-nav-index="' + i + '">' + esc(item.label) + "</a>";
      }).join("<span>·</span>"));
    });
  }

  function renderHero(settings) {
    var hero = settings.hero || {};
    var img = document.getElementById("heroAvatar");
    if (img && hero.avatar) img.src = hero.avatar;
    var cap = document.getElementById("heroCaption");
    if (cap) cap.textContent = hero.avatarCaption || "";
    var title = document.getElementById("heroTitle");
    if (title) {
      /* 文字 logo（2026-11-30 用户定稿）：发光大标题换成这块，同位置同大小 */
      var logoHtml = '<div class="word">Takum<span class="i">ı<span class="dot"></span></span></div><div class="rule"><b></b><i></i></div>';
      if (title.tagName !== "DIV" || !title.classList.contains("takumi-logo")) {
        var logo = document.createElement("div");
        logo.id = "heroTitle";
        logo.className = "takumi-logo";
        logo.innerHTML = logoHtml;
        title.parentNode.replaceChild(logo, title);
      } else if (title.innerHTML !== logoHtml) {
        title.innerHTML = logoHtml;
      }
    }
    var intro = document.getElementById("heroIntro");
    if (intro) intro.innerHTML = textHtml(hero.intro || "");
    var row = document.getElementById("linksRow");
    if (row) {
      currentLinkItems = linkItems(settings);
      var parts = [];
      currentLinkItems.forEach(function (entry, idx) {
        var p = linkPart(entry, idx);
        if (p) parts.push(p);
      });
      row.innerHTML = parts.join('<span class="sep">·</span>');
      row.style.display = parts.length ? "" : "none";
    }
    renderSignalBars();
  }

  /* Signal bars on the SAME row as the @TAKUMI caption (capycola-style,
     2026-11-30): caption left, bars right, both under the avatar frame.
     Only on pages with the hero avatar block; safe to call on re-renders. */
  function renderSignalBars() {
    var frame = document.querySelector(".avatar-frame");
    if (!frame || document.querySelector(".avatar-meta")) return;
    var wrap = frame.parentNode;
    if (!wrap) return;
    var meta = document.createElement("div");
    meta.className = "avatar-meta";
    var cap = document.getElementById("heroCaption");
    if (cap && cap.parentNode === wrap) meta.appendChild(cap);
    var bars = document.createElement("div");
    bars.className = "signal-bars";
    bars.setAttribute("aria-hidden", "true");
    [3, 5, 8, 10, 13].forEach(function (h) {
      var b = document.createElement("span");
      b.className = "signal-bar";
      b.style.height = h + "px";
      bars.appendChild(b);
    });
    meta.appendChild(bars);
    wrap.appendChild(meta);
  }

  function renderHub(settings) {
    var ht = document.getElementById("hubTitle");
    if (ht) ht.textContent = settings.hubTitle || "分享";
    var list = document.getElementById("hubList");
    if (!list) return;
    var ctl = ((settings.styles || {})["hub-entry"]) || {};
    setHtml(list, (settings.hub || []).filter(function (e) { return e.visible !== false; }).map(function (e) {
      return '<a class="hub-row" data-control="hub-entry" data-hub-id="' + esc(e.id) + '" href="' + esc(hashHref(e.href)) + '"><span>' + esc(e.label) + '</span><span class="arrow">›</span></a>';
    }).join(""));
  }

  function excerpt(text) {
    return String(text || "").replace(/\s+/g, " ").slice(0, 80);
  }

  function renderBlocks(settings) {
    var wrap = document.getElementById("blocks");
    if (!wrap) return;
    var list = settings.blocks || [];
    setHtml(wrap, list.map(function (b) {
      var style = "";
      var inner = "";
      if (b.kind === "text") {
        inner = (b.title ? "<h2>" + esc(b.title) + "</h2>" : "") + "<p>" + textHtml(b.text || "") + "</p>";
      } else if (b.kind === "button") {
        var bs = "";
        if (b.bg) bs += "background:" + b.bg + ";";
        if (b.color) bs += "color:" + b.color + ";";
        if (b.fontSize) bs += "font-size:" + b.fontSize + "px;";
        inner = '<a class="block-btn" href="' + esc(b.url || "#") + '" target="_blank" rel="noopener" style="' + esc(bs) + '">' + esc(b.label || "按钮") + "</a>";
      } else if (b.kind === "image") {
        if (!b.src) return "";
        var img = '<img src="' + esc(b.src) + '" alt="" loading="lazy"' + (b.width ? ' style="width:' + (+b.width) + '%"' : "") + ">";
        if (b.url) img = '<a href="' + esc(b.url) + '" target="_blank" rel="noopener">' + img + "</a>";
        inner = '<figure class="block-img">' + img + (b.caption ? "<figcaption>" + esc(b.caption) + "</figcaption>" : "") + "</figure>";
      } else if (b.kind === "card") {
        inner = '<a class="block-card" href="' + esc(b.url || "#") + '" target="_blank" rel="noopener"><span><span class="block-card-title">' + esc(b.title || "") + '</span><span class="block-card-desc">' + esc(b.desc || "") + '</span></span><span class="arrow">›</span></a>';
      } else if (b.kind === "divider") {
        var ds = b.color ? ' style="border-color:' + esc(b.color) + '"' : "";
        inner = "<hr" + ds + ">";
      }
      if (!inner) return "";
      return '<div class="block" data-control="custom-block" data-block-id="' + esc(b.id) + '" style="' + esc(style) + '">' + inner + "</div>";
    }).join(""));
  }

  /* ---- free canvas: absolutely positioned elements, design width 840px ---- */
  var CANVAS_W = 840;
  function canvasElHtml(el) {
    var st = "left:" + (+el.x || 0) + "px;top:" + (+el.y || 0) + "px;width:" + (+el.w || 200) + "px;";
    if (el.fontSize) st += "font-size:" + el.fontSize + "px;";
    if (el.color) st += "color:" + el.color + ";";
    if (el.align) st += "text-align:" + el.align + ";";
    var cls = "canvas-el";
    var inner = "";
    if (el.kind === "text") {
      cls += " cv-text";
      inner = (el.title ? "<h3>" + esc(el.title) + "</h3>" : "") + "<p>" + textHtml(el.text || "") + "</p>";
    } else if (el.kind === "button") {
      var bs = "";
      if (el.bg) bs += "background:" + el.bg + ";";
      if (el.color) bs += "color:" + el.color + ";";
      inner = '<a class="cv-btn" href="' + esc(el.url || "#") + '" target="_blank" rel="noopener" style="' + esc(bs) + '">' + esc(el.label || "按钮") + "</a>";
    } else if (el.kind === "image") {
      if (!el.src) return "";
      cls += " cv-img";
      var img = '<img src="' + esc(el.src) + '" alt="" loading="lazy">';
      if (el.url) img = '<a href="' + esc(el.url) + '" target="_blank" rel="noopener">' + img + "</a>";
      inner = img + (el.caption ? '<div class="cv-cap">' + esc(el.caption) + "</div>" : "");
    } else if (el.kind === "card") {
      cls += " cv-card";
      inner = '<a class="cv-card" href="' + esc(el.url || "#") + '" target="_blank" rel="noopener"><span><span class="cv-card-title">' + esc(el.title || "") + '</span><span class="cv-card-desc">' + esc(el.desc || "") + '</span></span><span class="arrow">›</span></a>';
    } else if (el.kind === "shape") {
      cls += " cv-shape";
      st += "height:" + (+el.h || 120) + "px;";
      if (el.bg) st += "background:" + el.bg + ";";
      if (el.radius !== undefined && el.radius !== null && el.radius !== "") st += "border-radius:" + (+el.radius) + "px;";
    } else if (el.kind === "divider") {
      cls += " cv-divider";
      inner = el.color ? '<hr style="border-top-color:' + esc(el.color) + '">' : "<hr>";
    } else {
      return "";
    }
    return '<div class="' + cls + '" data-control="free-canvas" data-kind="' + esc(el.kind) + '" data-canvas-el="' + esc(el.id) + '" style="' + esc(st) + '">' + inner + "</div>";
  }
  function fitCanvas() {
    var layer = document.getElementById("freeCanvasLayer");
    if (!layer || !layer.parentElement) return;
    var main = layer.parentElement;
    var avail = layer.clientWidth || CANVAS_W;
    var s = avail / CANVAS_W;
    layer.style.transform = "scale(" + s + ")";
    var maxBottom = 0;
    layer.querySelectorAll(".canvas-el").forEach(function (el) {
      var top = parseFloat(el.style.top) || 0;
      maxBottom = Math.max(maxBottom, top + el.offsetHeight);
    });
    var need = Math.ceil(maxBottom * s) + 24;
    main.style.minHeight = need > 0 ? need + "px" : "";
  }
  function renderCanvas(settings) {
    var layer = document.getElementById("freeCanvasLayer");
    if (!layer) return;
    var els = (settings.canvas && settings.canvas.elements) || [];
    setHtml(layer, els.map(canvasElHtml).join(""));
    layer.querySelectorAll("img").forEach(function (img) { img.addEventListener("load", fitCanvas); });
    if (!window.__takumiCanvasFit) {
      window.__takumiCanvasFit = true;
      window.addEventListener("resize", fitCanvas);
      window.addEventListener("load", fitCanvas);
    }
    fitCanvas();
  }

  /* 页面标题后的英文小字（capycola About 页样式：珊瑚色小字、宽字距），只用于 about/blog/notes 列表页 */
  var PAGE_EN = { about: "ABOUT", blog: "BLOG", notes: "NOTES" };
  function setSecTitle(titleEl, title, key) {
    var en = PAGE_EN[key];
    if (en) titleEl.innerHTML = esc(title) + '<span class="page-title-en">' + en + "</span>";
    else titleEl.textContent = title;
  }
  var postTime = function (p) {
    if (p && p.ts) return +p.ts || 0;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String((p && p.date) || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0;
  };

  var COPY_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>';
  /* 代码卡片：语言名 + 复制按钮的头栏 + 代码体；lang 与 code 传入时已转义，不再转一次 */
  var codeCardHtml = function (lang, code) {
    return '<div class="code-card"><div class="code-head"><span class="code-lang">' + lang + '</span>' +
      '<button class="code-copy" type="button" aria-label="复制代码">' + COPY_SVG + "</button></div>" +
      '<pre class="code-body"><code>' + code + "</code></pre></div>";
  };
  /* 图片地址解析：img:N 是文章自带图片库里的短引用（正文里只留短行、图片本体存在 post.images 里），
     图片剥离后 post.images 不在、只留 post.imgHash，就按 /img/<id>/<N>?v=<hash> 单独取图；
     http(s)/data:image 是旧写法与外链，都照旧显示；都不是则当普通文字 */
  var resolveImg = function (src, images, post) {
    if (src.slice(0, 4) === "img:") {
      var key = src.slice(4);
      if (images && images[key]) return images[key];
      if (post && post.id && post.imgHash && post.imgHash[key]) return "/img/" + post.id + "/" + key + "?v=" + post.imgHash[key];
      return null;
    }
    return /^(https?:|data:image\/)/i.test(src) ? src : null;
  };
  var renderPostText = function (text, images, post) {
    var links = [];
    var html = esc(text);
    /* 代码围栏最先抽走：```语言\\n代码\\n```，内容里的链接、缩进、HTML 一律不动，原样放进 <pre>；
       用另一套占位符，渲染完其它内容后再还原，避免行首空格转换污染代码里的缩进（复制会带坏） */
    var codeCards = [];
    html = html.replace(/```([^\n`]*)\n([\s\S]*?)\n?```/g, function (m, lang, code) {
      codeCards.push(codeCardHtml(((lang || "").trim() || "text"), code));
      return "\u0002" + (codeCards.length - 1) + "\u0002";
    });
    /* 图片先于链接处理：![说明](地址) 显示成圆角卡片图 */
    html = html.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, function (m, alt, src) {
      var resolved = resolveImg(src, images, post);
      if (!resolved) return m;
      links.push('<span class="post-img-card"><img class="post-img" src="' + resolved + '" alt="' + alt + '" loading="lazy"></span>');
      return "\u0001" + (links.length - 1) + "\u0001";
    });
    html = html.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, function (m, t, u) {
      links.push('<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + t + "</a>");
      return "\u0001" + (links.length - 1) + "\u0001";
    });
    html = html.replace(/https?:\/\/[^\s<\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]+/g, function (u) {
      var trail = "";
      var tm = u.match(/[.,;:!?。，、；：！？）】」]+$/);
      if (tm) { trail = tm[0]; u = u.slice(0, -tm[0].length); }
      return '<a class="post-link" href="' + u + '" target="_blank" rel="noopener">' + u + "</a>" + trail;
    });
    html = html.replace(/\u0001(\d+)\u0001/g, function (m, i) { return links[+i]; });
    /* 保留行首缩进：HTML 会压掉行首空格，改成不换行空格（段首两个空格是中文排版习惯） */
    html = html.replace(/(^|\n)([ \t]+)/g, function (m, br, sp) {
      var nb = "";
      for (var i = 0; i < sp.length; i++) nb += sp[i] === "\t" ? "&nbsp;&nbsp;&nbsp;&nbsp;" : "&nbsp;";
      return br + nb;
    });
    /* 行中间的多个空格也保留：第一个留普通空格（还能换行），其余改不换行空格 */
    html = html.replace(/(\S)( {2,})/g, function (m, pre, sp) {
      return pre + " " + new Array(sp.length).join("&nbsp;");
    });
    html = html.replace(/\n/g, "<br>");
    return html.replace(/\u0002(\d+)\u0002/g, function (m, i) { return codeCards[+i]; });
  };
  var takeChars = function (s, n) { return Array.from(s).slice(0, n).join(""); };
  /* 折叠预览也要把链接渲染成蓝色可点链接：按“文字段/链接段”切分后再截断，绝不在链接中间切断、绝不露出 [文字](链接) 原文 */
  var previewHtml = function (text, budget, images, post) {
    var out = "", used = 0, last = 0;
    var re = /```([^\n`]*)\n([\s\S]*?)\n?```|!\[([^\]]*)\]\(([^)\s]+)\)|\[([^\]]+)\]\((https?:[^)\s]+)\)|(https?:\/\/[^\s<\u3000-\u303F\u3040-\u30FF\u3400-\u4DBF\u4E00-\u9FFF\uAC00-\uD7AF\uF900-\uFAFF\uFF00-\uFFEF]+)/g;
    var m;
    /* 行首缩进保留：与 renderPostText 同规则，只在真正行首处转换 */
    function indentChunk(h, atStart) {
      var re = atStart ? /(^|\n)([ \t]+)/g : /\n([ \t]+)/g;
      return h.replace(re, function (mm, br, sp) {
        var nb = "";
        for (var i = 0; i < sp.length; i++) nb += sp[i] === "\t" ? "&nbsp;&nbsp;&nbsp;&nbsp;" : "&nbsp;";
        return br + nb;
      });
    }
    function pushText(t, atStart) {
      if (used >= budget) return;
      var take = takeChars(t, budget - used);
      out += indentChunk(esc(take), atStart).replace(/(\S)( {2,})/g, function (m, pre, sp) {
        return pre + " " + new Array(sp.length).join("&nbsp;");
      }).replace(/\n/g, "<br>");
      used += Array.from(take).length;
    }
    function pushLink(display, url) {
      if (used >= budget) return;
      var take = takeChars(display, budget - used);
      out += '<a class="post-link" href="' + esc(url) + '" target="_blank" rel="noopener">' + esc(take) + "</a>";
      used += Array.from(take).length;
    }
    /* 预览里的图片不占字数预算，照样显示成卡片 */
    function pushImage(alt, src) {
      if (used >= budget) return;
      var resolved = resolveImg(src, images, post);
      if (!resolved) { pushText("![" + alt + "](" + src + ")", false); return; }
      out += '<span class="post-img-card"><img class="post-img" src="' + esc(resolved) + '" alt="' + esc(alt) + '" loading="lazy"></span>';
    }
    /* 预览里的代码围栏同样显示成卡片，不占字数预算 */
    function pushCode(lang, code) {
      if (used >= budget) return;
      out += codeCardHtml(esc((lang || "").trim() || "text"), esc(code));
    }
    while ((m = re.exec(text))) {
      if (m.index > last) pushText(text.slice(last, m.index), last === 0 || text[last - 1] === "\n");
      if (used >= budget) break;
      if (m[1] !== undefined) { pushCode(m[1], m[2]); }
      else if (m[3] !== undefined) { pushImage(m[3], m[4]); }
      else if (m[5] !== undefined) { pushLink(m[5], m[6]); }
      else {
        var u = m[7], trail = "";
        var tm = u.match(/[.,;:!?。，、；：！？）】」]+$/);
        if (tm) { trail = tm[0]; u = u.slice(0, -tm[0].length); }
        pushLink(u, u);
        if (trail) pushText(trail, false);
      }
      last = re.lastIndex;
    }
    if (last < text.length) pushText(text.slice(last), last === 0 || text[last - 1] === "\n");
    return out;
  };
  var postCardHtml = function (p) {
    var txt = p.text || "";
    /* 折叠按可见字数算：图片标记只算说明文字，代码围栏不算字数，短文+图/代码不折叠 */
    var chars = Array.from(txt.replace(/```[^\n`]*\n[\s\S]*?\n?```/g, "").replace(/!\[([^\]]*)\]\([^)\s]+\)/g, "$1"));
    var body = "";
    if (txt) {
      if (chars.length > 300) {
        body = '<div class="post-card-text post-card-preview">' + previewHtml(txt, 180, p.images, p) + "……</div>" +
          '<div class="post-card-text post-card-full" hidden>' + renderPostText(txt, p.images, p) + "</div>" +
          '<button class="post-more" type="button">展开全文</button>';
      } else {
        body = '<div class="post-card-text">' + renderPostText(txt, p.images, p) + "</div>";
      }
    }
    return '<article class="post-card" id="post-' + esc(p.id || "") + '">' +
      (p.pinned ? '<span class="post-pin">置顶</span>' : "") +
      (p.date ? '<p class="post-card-date">' + esc(p.date) + "</p>" : "") +
      '<h3 class="post-card-title">' + esc(p.title || "(无标题)") + "</h3>" + body + "</article>";
  };

  /* ---------- 栏目项目（仿 cocoios 应用目录）：列表行 + 详情弹窗 + 收藏 ----------
     弹窗开合跟搜索面板、二维码弹窗同一套过渡；切页时行跟卡片一起逐条浮现；
     收藏星星切换时抖一下（星标翻译切换同款 starPop）；推荐切换时内容轻换。 */
  var appOverlay = null, appCloseTimer = null, appCurrentId = null, appCurrentCol = "", heatCounts = null, heatLoading = null, colCat = "", colCatKey = "", colItemsNow = [];
  function favIds() {
    try {
      var v = JSON.parse(localStorage.getItem("takumi-favs") || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }
  function isFav(id) { return favIds().indexOf(id) >= 0; }
  function syncFavButtons(id, on) {
    document.querySelectorAll('[data-fav-id="' + id + '"]').forEach(function (b) {
      b.setAttribute("aria-pressed", on ? "true" : "false");
      b.classList.toggle("is-fav", on);
      if (b.classList.contains("app-favbtn")) b.textContent = on ? "★ 已收藏" : "☆ 收藏";
      else b.textContent = on ? "★" : "☆";
    });
  }
  function setFav(id, on) {
    var ids = favIds();
    var i = ids.indexOf(id);
    if (on && i < 0) ids.push(id);
    if (!on && i >= 0) ids.splice(i, 1);
    try { localStorage.setItem("takumi-favs", JSON.stringify(ids)); } catch (e) {}
    syncFavButtons(id, on);
  }
  function findAppItem(settings, id) {
    var secs = (settings && settings.sections) || {};
    var keys = Object.keys(secs);
    for (var i = 0; i < keys.length; i++) {
      var items = secs[keys[i]] && secs[keys[i]].items;
      if (!items) continue;
      for (var j = 0; j < items.length; j++) {
        if (items[j] && items[j].id === id) return { col: keys[i], item: items[j], section: secs[keys[i]] };
      }
    }
    return null;
  }
  /* 在本站的收藏页：只读本浏览器 localStorage 里星标过的项目，按收藏时间倒序排卡片 */
  function renderFavs() {
    var list = document.getElementById("favList");
    if (!list) return;
    var view0 = document.getElementById("view-favorites");
    var countEl0 = document.getElementById("favCount");
    var emptyEl0 = document.getElementById("favEmpty");
    if (countEl0) countEl0.textContent = "共 " + favIds().length + " 个";
    if (!view0 || view0.hidden) {
      /* 收藏页没显示时不在 DOM 里留卡片：全局数 .app-row 时只算当前页的（跟栏目列表同一规矩） */
      setHtml(list, "");
      list.hidden = true;
      if (emptyEl0) emptyEl0.hidden = true;
      return;
    }
    var ids = favIds().slice().reverse();
    var rows = [];
    ids.forEach(function (id) {
      var hit = lastSettings && findAppItem(lastSettings, id);
      if (hit) rows.push(hit.item);
    });
    var countEl = countEl0;
    var emptyEl = emptyEl0;
    if (countEl) countEl.textContent = "共 " + rows.length + " 个";
    if (!rows.length) {
      list.hidden = true;
      setHtml(list, "");
      if (emptyEl) emptyEl.hidden = false;
    } else {
      if (emptyEl) emptyEl.hidden = true;
      list.hidden = false;
      setHtml(list, rows.map(function (it) { return appRowHtml(it); }).join(""));
    }
    if (view0 && !view0.hidden) document.title = "收藏 · Takumi";
  }
  function appItemTime(p) {
    if (p && p.ts) return +p.ts || 0;
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String((p && p.updated) || ""));
    return m ? new Date(+m[1], +m[2] - 1, +m[3]).getTime() : 0;
  }
  function appMetaLine(it) {
    var parts = [];
    if (it.category) parts.push(it.category);
    if (it.size) parts.push(it.size);
    if (it.version) parts.push(it.version);
    return parts.join(" · ");
  }
  function appIconHtml(it, cls) {
    if (it.icon) return '<img class="' + cls + '" src="' + esc(it.icon) + '" alt="" loading="lazy">';
    var ch = (it.name || "?").slice(0, 1);
    return '<span class="' + cls + ' app-icon-ph">' + esc(ch) + "</span>";
  }
  /* 栏目分类胶囊条：跟星标页同一套（胶囊+数量+滑动标），点胶囊只筛当前栏目的项目 */
  function colCategories(items) {
    var seen = {}, out = [];
    items.forEach(function (it) {
      var c = (it.category || "").trim();
      if (c && !seen[c]) { seen[c] = 1; out.push(c); }
    });
    return out;
  }
  function syncColThumb(instant) {
    var wrap = document.getElementById("colBarWrap"), track = document.getElementById("colTrack"), thumb = document.getElementById("colThumb");
    if (!wrap || wrap.hidden || !track || !thumb) return;
    var active = track.querySelector(".chip.is-active");
    if (!active) { thumb.style.opacity = "0"; return; }
    thumb.style.opacity = "";
    if (instant) thumb.classList.add("is-instant");
    thumb.style.transform = "translate3d(" + active.offsetLeft + "px,0,0)";
    thumb.style.width = active.offsetWidth + "px";
    if (instant) { void thumb.offsetWidth; thumb.classList.remove("is-instant"); }
  }
  function renderColRows() {
    var listEl = document.getElementById("postList");
    if (!listEl) return;
    var items = colItemsNow.filter(function (it) { return !colCat || (it.category || "").trim() === colCat; });
    items = items.slice().sort(function (a, b) {
      return ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (appItemTime(b) - appItemTime(a));
    });
    setHtml(listEl, items.map(appRowHtml).join(""));
  }
  function renderColCats(items) {
    var wrap = document.getElementById("colBarWrap"), track = document.getElementById("colTrack");
    if (!wrap || !track) return;
    var cats = colCategories(items);
    track.querySelectorAll(".chip").forEach(function (ch) { ch.remove(); });
    if (!cats.length) { wrap.hidden = true; return; }
    if (colCat && cats.indexOf(colCat) < 0) colCat = "";
    wrap.hidden = false;
    var counts = { "": items.length };
    cats.forEach(function (c) { counts[c] = 0; });
    items.forEach(function (it) { var c = (it.category || "").trim(); if (c) counts[c]++; });
    var all = document.createElement("button");
    all.type = "button";
    all.className = "chip" + (colCat === "" ? " is-active" : "");
    all.setAttribute("aria-pressed", colCat === "" ? "true" : "false");
    all.dataset.cat = "";
    all.innerHTML = '全部 <span class="n">' + counts[""] + "</span>";
    track.appendChild(all);
    cats.forEach(function (c) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "chip" + (colCat === c ? " is-active" : "");
      b.setAttribute("aria-pressed", colCat === c ? "true" : "false");
      b.dataset.cat = c;
      b.innerHTML = esc(c) + ' <span class="n">' + counts[c] + "</span>";
      track.appendChild(b);
    });
    syncColThumb(true);
  }
  function selectColCat(cat) {
    colCat = cat;
    var track = document.getElementById("colTrack");
    if (track) track.querySelectorAll(".chip").forEach(function (ch) {
      var on = ch.dataset.cat === cat;
      ch.classList.toggle("is-active", on);
      ch.setAttribute("aria-pressed", on ? "true" : "false");
    });
    syncColThumb(false);
    renderColRows();
    var active = track && track.querySelector(".chip.is-active");
    if (active && active.scrollIntoView) {
      var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      active.scrollIntoView({ inline: "center", block: "nearest", behavior: reduced ? "auto" : "smooth" });
    }
  }
  if (!window.__takumiColCatReady) {
    window.__takumiColCatReady = true;
    var colTrackEl = document.getElementById("colTrack");
    if (colTrackEl) colTrackEl.addEventListener("click", function (e) {
      var b = e.target && e.target.closest ? e.target.closest(".chip") : null;
      if (b) selectColCat(b.dataset.cat);
    });
    window.addEventListener("resize", function () { syncColThumb(true); });
    window.addEventListener("orientationchange", function () { syncColThumb(true); });
  }
  function appNameHtml(it, noteCls) {
    return esc(it.name || "(未命名)") + (it.note ? ' <span class="' + noteCls + '">' + esc(it.note) + "</span>" : "");
  }
  /* 热度是真人点“获取”攒出来的：同一 IP 只记一次，没点过就不显示 */
  function loadHeatCounts(force) {
    if (typeof fetch !== "function") return Promise.resolve({});
    if (heatCounts && !force) return Promise.resolve(heatCounts);
    if (heatLoading) return heatLoading;
    heatLoading = fetch("/api/get-counts", { cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (j) {
      heatCounts = (j && j.counts) || {};
      heatLoading = null;
      return heatCounts;
    }).catch(function () { heatLoading = null; return {}; });
    return heatLoading;
  }
  function updateHeatCell(id, count) {
    if (!id || appCurrentId !== id || !appOverlay || appOverlay.hidden) return;
    var sc = document.getElementById("appScroll");
    if (!sc) return;
    var cells = sc.querySelectorAll(".app-cell");
    for (var i = 0; i < cells.length; i++) {
      var k = cells[i].querySelector(".app-cell-k");
      if (k && k.textContent === "热度") {
        var v = cells[i].querySelector(".app-cell-v");
        if (v) v.textContent = "下载 " + count + " 次";
        return;
      }
    }
    if (!(count > 0)) return;
    var cellHtml = '<div class="app-cell"><p class="app-cell-k">热度</p><p class="app-cell-v">下载 ' + count + " 次</p></div>";
    var grid = sc.querySelector(".app-grid");
    if (grid) { grid.insertAdjacentHTML("beforeend", cellHtml); return; }
    var actions = sc.querySelector(".app-actions");
    if (actions) actions.insertAdjacentHTML("afterend", '<div class="app-grid">' + cellHtml + "</div>");
  }
  function recordGetClick(id) {
    if (!id || typeof fetch !== "function") return;
    fetch("/api/get-click", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ id: id }),
      keepalive: true
    }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && typeof j.count === "number") {
        if (!heatCounts) heatCounts = {};
        heatCounts[id] = j.count;
        updateHeatCell(id, j.count);
      }
    }).catch(function () {});
  }
  function appRowHtml(it) {
    var fav = isFav(it.id);
    var meta = appMetaLine(it);
    return '<article class="app-row" data-app-id="' + esc(it.id || "") + '">' +
      appIconHtml(it, "app-icon") +
      '<div class="app-main">' +
      '<h3 class="app-name">' + appNameHtml(it, "app-note") + "</h3>" +
      (it.tagline ? '<p class="app-tag">' + esc(it.tagline) + "</p>" : "") +
      (meta ? '<p class="app-meta">' + esc(meta) + "</p>" : "") +
      "</div>" +
      '<button class="app-star' + (fav ? " is-fav" : "") + '" type="button" data-fav-id="' + esc(it.id || "") + '" aria-pressed="' + (fav ? "true" : "false") + '" aria-label="收藏">' + (fav ? "★" : "☆") + "</button>" +
      (it.getUrl ? '<a class="app-get" href="' + esc(it.getUrl) + '" target="_blank" rel="noopener">获取</a>' : "") +
      "</article>";
  }
  function appDetailHtml(hit) {
    var it = hit.item;
    var fav = isFav(it.id);
    var h = '<div class="app-detail">';
    /* macOS 窗口边框：标题栏（红绿灯 + Takumi + 分享/关闭）锁在顶部 */
    h += '<div class="app-topbar"><span class="app-dots"><i></i><i></i><i></i></span>' +
      '<span class="app-topbar-title">Takumi</span>' +
      '<button class="app-share" type="button" data-share-link="#app/' + esc(it.id || "") + '" aria-label="分享链接"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15V3"/><path d="M7 8l5-5 5 5"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/></svg></button>' +
      '<button class="app-close" type="button" aria-label="关闭">✕</button></div>';
    h += '<div class="app-locked">';
    h += '<div class="app-dhead">' + appIconHtml(it, "app-icon-lg") +
      '<div style="min-width:0"><h3 class="app-dname">' + appNameHtml(it, "app-dnote") + "</h3>" +
      (it.category ? '<span class="app-pill">' + esc(it.category) + "</span>" : "") +
      (it.tagline ? '<p class="app-dtag">' + esc(it.tagline) + "</p>" : "") + "</div></div>";
    h += '<div class="app-actions">' +
      (it.getUrl ? '<a class="app-get-big" href="' + esc(it.getUrl) + '" target="_blank" rel="noopener">获取</a>' : "") +
      '<button class="app-favbtn' + (fav ? " is-fav" : "") + '" type="button" data-fav-id="' + esc(it.id || "") + '" aria-pressed="' + (fav ? "true" : "false") + '">' + (fav ? "★ 已收藏" : "☆ 收藏") + "</button></div>";
    h += "</div>";
    /* 下面一部分滑动：信息格、介绍、安装方式、同类推荐只在 body 里滚，上面标题栏和名称按钮不动（跟视频里一样） */
    h += '<div class="app-body">';
    var cells = [];
    if (it.version) cells.push(["版本", it.version]);
    if (it.size) cells.push(["大小", it.size]);
    if (it.updated) cells.push(["更新", it.updated]);
    var heat = (heatCounts && heatCounts[it.id]) || 0;
    if (heat > 0) cells.push(["热度", "下载 " + heat + " 次"]);
    if (cells.length) {
      h += '<div class="app-grid">';
      cells.forEach(function (c) { h += '<div class="app-cell"><p class="app-cell-k">' + c[0] + '</p><p class="app-cell-v">' + esc(c[1]) + "</p></div>"; });
      h += "</div>";
    }
    if (it.intro) h += '<h4 class="app-sect">应用介绍</h4><div class="app-intro">' + renderPostText(it.intro, it.images, it) + "</div>";
    var steps = String(it.steps || "").split("\n").map(function (s) { return s.trim(); }).filter(Boolean);
    if (steps.length) {
      h += '<h4 class="app-sect">安装方式参考</h4><ol class="app-steps">';
      steps.forEach(function (s) { h += "<li>" + textHtml(s) + "</li>"; });
      h += "</ol>";
    }
    var recs = (((hit.section || {}).items) || []).filter(function (x) { return x && x.id !== it.id; })
      .slice().sort(function (a, b) {
        return ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (appItemTime(b) - appItemTime(a));
      }).slice(0, 4);
    if (recs.length) {
      h += '<h4 class="app-sect">同类推荐</h4><div class="app-recs">';
      recs.forEach(function (r) {
        var meta = appMetaLine(r);
        h += '<a class="app-rec" href="#app/' + esc(r.id || "") + '">' + appIconHtml(r, "app-icon-sm") +
          '<span class="app-rec-main"><b>' + appNameHtml(r, "app-note") + "</b>" +
          (meta ? "<i>" + esc(meta) + "</i>" : "") + "</span></a>";
      });
      h += "</div>";
    }
    h += "</div></div>";
    return h;
  }
  function copyAppLink(hash) {
    var url = location.origin + location.pathname + hash;
    function done() { if (window.__takumiToast) window.__takumiToast("链接已复制"); }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { fallbackCopy(url); done(); });
    } else { fallbackCopy(url); done(); }
    function fallbackCopy(t) {
      try {
        var ta = document.createElement("textarea");
        ta.value = t;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
      } catch (e) {}
    }
  }
  function toggleFavFrom(btn) {
    var id = btn.getAttribute("data-fav-id");
    if (!id) return;
    setFav(id, !isFav(id));
    renderFavs();
    var reduced = false;
    try { reduced = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); } catch (e) {}
    if (!reduced) {
      btn.classList.remove("fav-pop");
      void btn.offsetWidth;
      btn.classList.add("fav-pop");
      setTimeout(function () { btn.classList.remove("fav-pop"); }, 380);
    }
  }
  function ensureAppModal() {
    if (appOverlay) return appOverlay;
    appOverlay = document.createElement("div");
    appOverlay.className = "app-overlay";
    appOverlay.hidden = true;
    appOverlay.innerHTML = '<div class="app-dialog" role="dialog" aria-modal="true"><div class="app-scroll" id="appScroll"></div></div>';
    document.body.appendChild(appOverlay);
    appOverlay.addEventListener("click", function (e) {
      var rec = e.target && e.target.closest ? e.target.closest(".app-rec") : null;
      if (rec) {
        /* 同类推荐换一条：同样 replace，不产生新历史记录 */
        e.preventDefault();
        var href = rec.getAttribute("href") || "";
        if (window.__spaReplace) window.__spaReplace(href);
        else location.hash = href.replace(/^#/, "");
        return;
      }
      var sh = e.target && e.target.closest ? e.target.closest("[data-share-link]") : null;
      if (sh) { copyAppLink(sh.getAttribute("data-share-link")); return; }
      var cl = e.target && e.target.closest ? e.target.closest(".app-close") : null;
      if (cl) { closeAppModal(); return; }
      var fb = e.target && e.target.closest ? e.target.closest(".app-favbtn") : null;
      if (fb) { toggleFavFrom(fb); return; }
      var gb = e.target && e.target.closest ? e.target.closest("a.app-get-big") : null;
      if (gb) { recordGetClick(appCurrentId); return; }
      if (e.target === appOverlay) closeAppModal();
    });
    document.addEventListener("keydown", function (e) {
      if (!appOverlay || appOverlay.hidden) return;
      if (e.key === "Escape") closeAppModal();
    });
    return appOverlay;
  }
  function openApp(id) {
    var hit = findAppItem(lastSettings, id);
    if (!hit) return;
    var ov = ensureAppModal();
    var sc = document.getElementById("appScroll");
    var swapping = appCurrentId && appCurrentId !== id && !ov.hidden;
    appCurrentId = id;
    appCurrentCol = hit.col;
    sc.innerHTML = appDetailHtml(hit);
    var bd = sc.querySelector(".app-body");
    if (bd) bd.scrollTop = 0;
    loadHeatCounts().then(function () { updateHeatCell(id, (heatCounts && heatCounts[id]) || 0); });
    if (swapping) {
      /* 点同类推荐换一条：内容轻换，不重播开合动画 */
      sc.classList.remove("app-swap");
      void sc.offsetWidth;
      sc.classList.add("app-swap");
      return;
    }
    clearTimeout(appCloseTimer);
    ov.classList.remove("is-closing");
    ov.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (ov.hidden) return;
        ov.classList.add("is-open");
      });
    });
    var c = ov.querySelector(".app-close");
    if (c) c.focus();
  }
  function closeApp() {
    if (!appOverlay || appOverlay.hidden) return;
    clearTimeout(appCloseTimer);
    appOverlay.classList.remove("is-open");
    appOverlay.classList.add("is-closing");
    var finish = function () {
      appOverlay.hidden = true;
      appOverlay.classList.remove("is-closing");
      document.body.style.overflow = "";
      appCurrentId = null;
      appCloseTimer = null;
    };
    if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
    else appCloseTimer = setTimeout(finish, 170);
  }
  function closeAppModal() {
    if (!appOverlay || appOverlay.hidden) return;
    /* 从收藏页打开的弹窗，关掉回到收藏页；否则回到它所在的栏目页（replace，不留“弹窗”这一站，免得后退又弹回来） */
    var ret = null;
    try { ret = window.__takumiAppReturn || null; window.__takumiAppReturn = null; } catch (e) {}
    var col = appCurrentCol;
    var h = ret || ("#section/" + encodeURIComponent(col || ""));
    if (window.__spaReplace) window.__spaReplace(h);
    else if (window.__spaGo) window.__spaGo(h);
    else location.hash = h;
  }
  if (!window.__takumiAppReady) {
    window.__takumiAppReady = true;
    document.addEventListener("click", function (e) {
      var star = e.target && e.target.closest ? e.target.closest(".app-star") : null;
      if (star) { toggleFavFrom(star); return; }
      var row = e.target && e.target.closest ? e.target.closest(".app-row") : null;
      if (!row) return;
      var id = row.getAttribute("data-app-id");
      if (!id) return;
      /* 卡片上的“获取”不直接跳链接，跟点卡片一样打开大卡片；真正跳链接的是大卡片里的获取键，那里才记热度 */
      e.preventDefault();
      var h = "#app/" + encodeURIComponent(id);
      if (window.__spaReplace) window.__spaReplace(h);
      else if (window.__spaGo) window.__spaGo(h);
      else location.hash = h;
    });
  }

  function renderSection(settings, opts) {
    var rt = opts || hashRoute();
    var titleEl = document.getElementById("secTitle");
    var textEl = document.getElementById("secText");
    if (!titleEl || !textEl) return;
    /* 关于页那排主页链接只属于关于页：每次渲染先清掉旧的，别漏到博客/笔记页 */
    var staleXr = document.querySelector(".sec-xlink");
    if (staleXr) staleXr.remove();
    /* 栏目页那句占位介绍藏起来后，切到别的页要恢复显示，别把藏的状态带过去 */
    textEl.hidden = false;
    var colWrap = document.getElementById("colBarWrap");
    if (colWrap) colWrap.hidden = true;
    var listEl = document.getElementById("postList");
    var metaEl = document.getElementById("postMeta");
    var key = rt.page || rt.section || "";
    var pageKind = rt.page || "";
    var domain = settings.domain || "xxxtakumi.com";
    var here = currentPath();
    var navLabel = "";
    (settings.nav || []).forEach(function (item) { if (normHref(item.href) === here) navLabel = item.label; });
    if (metaEl) metaEl.hidden = true;
    if (listEl) listEl.hidden = true;
    /* 只有自定义栏目页的标题跟星标页一样小；关于/博客/笔记的标题保持原来大小 */
    titleEl.classList.toggle("col-title", !pageKind);
    var secView = document.getElementById("view-section");
    if (secView) secView.classList.toggle("col-view", !pageKind);
    if (pageKind === "blog" || pageKind === "notes") {
      var posts = ((settings.posts || {})[pageKind]) || [];
      var src = settings.pages || {};
      var entry = src[key] || {};
      var pageTitle = entry.title || key;
      setSecTitle(titleEl, pageTitle, pageKind);
      textEl.innerHTML = textHtml(entry.text || "");
      document.title = (navLabel || pageTitle) + " · Takumi";
      if (listEl) {
        listEl.hidden = false;
        if (!posts.length) {
          setHtml(listEl, '<p class="post-empty">还没有文章，去后台添加。</p>');
        } else {
          /* 星标页那种内框：每篇一张卡片、全文直接放在列表里，不跳单独一页；置顶的排前面 */
          /* 新发布的在上面：置顶最前，其余按发布时间倒序（ts 没有就按日期，同一天按原顺序） */
          var ordered = posts.slice().sort(function (a, b) {
            return ((b.pinned ? 1 : 0) - (a.pinned ? 1 : 0)) || (postTime(b) - postTime(a));
          });
          /* 正文渲染：[文字](链接) 与直接粘贴的链接都显示成蓝色可点链接；超 300 字只显示前 180 字，点蓝色“展开全文”看全文 */
          setHtml(listEl, ordered.map(postCardHtml).join(""));
          /* 直达某篇：旧 ?post= 链接与搜索结果的 #post- 锚点都滚到那张卡片并标出来，不跳新页；长文自动展开 */
          var targetId = rt.post || "";
          if (!targetId) { var hm = (location.hash || "").match(/^#post-(.+)$/); if (hm) targetId = decodeURIComponent(hm[1]); }
          if (targetId) {
            setTimeout(function () {
              var card = document.getElementById("post-" + targetId);
              if (card) {
                card.classList.add("post-card-target");
                var more = card.querySelector(".post-more");
                if (more) more.click();
                if (card.scrollIntoView) card.scrollIntoView({ block: "start" });
              }
            }, 0);
          }
        }
      }
      return;
    }
    var src2 = pageKind ? (settings.pages || {}) : (settings.sections || {});
    var entry2 = src2[key];
    /* 入口指过来、栏目数据还没存过的：别留白页，用入口名字顶一个空栏目壳，布局跟其他子页面一样（标题+共 0 个），后台存了数据就换成真的 */
    if (!entry2 && !pageKind) {
      var hubLabel = key;
      (settings.hub || []).forEach(function (h) {
        var m = /[?&]section=([^&#]+)/.exec(h.href || "");
        if (m) {
          var k = "";
          try { k = decodeURIComponent(m[1]); } catch (e) { k = m[1]; }
          if (k === key && h.label) hubLabel = h.label;
        }
      });
      entry2 = { title: hubLabel, text: "", items: [] };
    }
    if (entry2) {
      setSecTitle(titleEl, entry2.title || key, pageKind);
      textEl.textContent = entry2.text || "";
      document.title = (navLabel || entry2.title || key) + " · Takumi";
      /* 关于页正文下方：首页那排主页链接同步过来（取统一列表的数据，不硬编地址），每条各占一行 */
      if (pageKind === "about" && !rt.post) {
        currentLinkItems = linkItems(settings);
        var xparts = [];
        currentLinkItems.forEach(function (entry, idx) {
          var p = linkPart(entry, idx);
          if (p) xparts.push(p);
        });
        if (xparts.length) {
          var xr = document.createElement("div");
          xr.className = "links-row sec-xlink";
          xr.innerHTML = xparts.join("");
          textEl.parentNode.insertBefore(xr, textEl.nextSibling);
        }
      }
      /* 栏目页的项目：个数跟星标页一样显示在标题下面；项目按应用行排（图标+名字+简介+分类·大小·版本+收藏+获取），点行进详情弹窗 */
      if (!pageKind) {
        setHtml(listEl, "");
        /* 栏目里没东西、也没写过介绍：默认显示“内容还在整理…”，不用后台再编一句正文 */
        if ((!Array.isArray(entry2.items) || !entry2.items.length) && !String(entry2.text || "").trim()) textEl.textContent = "内容还在整理…";
        if (Array.isArray(entry2.items)) {
          var colItems = entry2.items;
          if (colCatKey !== key) { colCatKey = key; colCat = ""; }
          colItemsNow = colItems;
          /* 发了卡片的栏目，那句“内容还在整理”的占位介绍自己消失；没发卡片时还留着；自己写的正经介绍一直留着 */
          if (colItems.length && /内容还在整理/.test(String(entry2.text || ""))) textEl.hidden = true;
          if (metaEl) { metaEl.textContent = "共 " + colItems.length + " 个"; metaEl.hidden = false; }
          renderColCats(colItems);
          if (colItems.length && listEl) {
            listEl.hidden = false;
            renderColRows();
            loadHeatCounts();
          }
        }
      }
    }
  }

  /* 命令面板式搜索（参考 cocoios 的 cmd 面板：分组结果 + 快捷操作 + ↑↓/Enter/Esc/⌘K + 开合动画） */
  var searchIndex = [];
  var lastSearchSettings = null;
  /* 搜索索引每次渲染都重建：首屏快照可能是旧数据，后台新加的项目靠 revalidate 拉新数据后进索引 */
  function buildSearchIndex(st) {
    function hay(s) { return String(s || "").toLowerCase(); }
    var idx = [];
    Object.keys((st && st.sections) || {}).forEach(function (key) {
      var sec = st.sections[key] || {};
      ((sec.items) || []).forEach(function (it) {
        if (!it.name || !it.id) return;
        idx.push({ t: it.name, note: it.note || "", tagline: it.tagline || "", meta: appMetaLine(it), icon: it.icon || "", d: "应用", href: "#app/" + it.id, id: it.id, hay: hay(it.name + " " + (it.note || "") + " " + (it.tagline || "") + " " + (it.category || "") + " 应用"), thay: hay(it.name + " " + (it.note || "") + " " + (it.tagline || "")) });
      });
    });
    ["blog", "notes"].forEach(function (kind) {
      ((((st && st.posts) || {})[kind]) || []).forEach(function (p) {
        idx.push({ t: p.title, sub: p.date || (kind === "blog" ? "博客" : "笔记"), d: kind === "blog" ? "博客" : "笔记", href: "/section.html?page=" + kind + "#post-" + p.id, text: p.text || "", hay: hay(p.title + " " + (p.text || "") + " " + (kind === "blog" ? "博客" : "笔记")), thay: hay(p.title) });
      });
    });
    /* 收藏的开源项目也要能搜：名字、简介、译文、分类、语言都进索引，命中后出星标小卡片 */
    var repos = [];
    try { repos = (window.__stars && window.__stars.all) ? window.__stars.all() : []; } catch (e) { repos = []; }
    repos.forEach(function (r) {
      var full = String(r.full_name || "");
      if (!full) return;
      var repo = full.split("/")[1] || full;
      idx.push({ t: repo, d: "星标", href: r.html_url || "", jumpStars: true, gh: full, repo: r, hay: hay(full + " " + (r.description || "") + " " + (r.zh || "") + " " + (r.category || "") + " " + (r.language || "") + " 星标 github 开源"), thay: hay(full + " " + (r.category || "")) });
    });
    return idx;
  }
  function setupSearch(settings) {
    var btn = document.getElementById("searchBtn");
    if (!btn) return;
    btn.setAttribute("title", "搜索（⌘K）");
    btn.setAttribute("aria-keyshortcuts", "meta+k");
    var overlay = document.createElement("div");
    overlay.className = "search-overlay";
    overlay.hidden = true;
    overlay.innerHTML = '<div class="search-dialog" role="dialog" aria-modal="true" aria-label="搜索本站">'
      + '<div class="search-input-row"><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.8-3.8"/></svg><input id="searchInput" type="text" placeholder="搜索应用名、博客、笔记" autocomplete="off" role="combobox" aria-expanded="true" aria-controls="searchResults"><button type="button" class="search-close" aria-label="关闭搜索">×</button></div>'
      + '<div class="search-results" id="searchResults" role="listbox"></div>'
      + '<div class="search-foot"><span>↑ ↓ 选择 · Enter 前往</span><span>⌘K 打开 · Esc 关闭</span></div></div>';
    document.body.appendChild(overlay);
    var input = overlay.querySelector("input");
    var results = overlay.querySelector("#searchResults");
    var closeBtn = overlay.querySelector(".search-close");
    var open = false, closeTimer = null, sel = 0, items = [], returnFocus = null;
    function hay(s) { return String(s || "").toLowerCase(); }
    var actions = [
      { t: "切换深浅外观", sub: "外观", d: "快捷操作", act: "theme", hay: hay("切换深浅外观 外观 主题 黑白 浅色 深色"), thay: hay("切换深浅外观") },
      { t: "回到首页", sub: "导航", d: "快捷操作", href: "/", hay: hay("回到首页 首页 home"), thay: hay("回到首页") },
      { t: "我收藏的开源项目", sub: "星标", d: "快捷操作", href: "/stars.html", hay: hay("我收藏的开源项目 星标 github 开源 stars"), thay: hay("我收藏的开源项目") },
      { t: "打开分享页", sub: "分享", d: "快捷操作", href: "/shares.html", hay: hay("打开分享页 分享 shares"), thay: hay("打开分享页") }
    ];
    function excerpt(text, kw) {
      var raw = String(text || "").replace(/\[([^\]]*)\]\([^)]*\)/g, "$1");
      var i = raw.toLowerCase().indexOf(kw);
      if (i < 0) return null;
      var s = Math.max(0, i - 20), e = Math.min(raw.length, i + kw.length + 30);
      var out = raw.slice(s, e).replace(/\s+/g, " ");
      return (s > 0 ? "…" : "") + out + (e < raw.length ? "…" : "");
    }
    function fmtCount(n) {
      n = +n || 0;
      if (n < 1000) return String(n);
      if (n < 1000000) { var k = n / 1000; if (k >= 999.95) return "1m"; return (Math.round(k * 10) / 10).toString().replace(/\.0$/, "") + "k"; }
      return (Math.round(n / 100000) / 10).toString().replace(/\.0$/, "") + "m";
    }
    function heatOf(id) { return (heatCounts && heatCounts[id]) || 0; }
    function topHeatApps(n) {
      var scored = [];
      searchIndex.forEach(function (it) { if (it.d === "应用") { var c = heatOf(it.id); if (c > 0) scored.push({ it: it, c: c }); } });
      scored.sort(function (a, b) { return b.c - a.c; });
      return scored.slice(0, n || 3).map(function (x) { return x.it; });
    }
    function topStarredRepos(n) {
      if (window.__stars && window.__stars.top) { try { return window.__stars.top(n || 3) || []; } catch (e) { return []; } }
      return [];
    }
    function miniAppHtml(it, i) {
      var c = heatOf(it.id);
      var sub = it.tagline || it.meta || "";
      return '<button type="button" class="search-item search-mini-card" role="option" data-i="' + i + '" aria-selected="' + (i === sel) + '"><span class="mini-icon">' + appIconHtml({ name: it.t, icon: it.icon }, "mini-icon-img") + '</span><span class="mini-main"><span class="mini-title">' + esc(it.t) + (it.note ? '<span class="mini-note">' + esc(it.note) + '</span>' : '') + '</span>' + (sub ? '<span class="mini-sub">' + esc(sub) + '</span>' : '') + '</span>' + (c > 0 ? '<span class="mini-side">下载 ' + c + ' 次</span>' : '') + '</button>';
    }
    function miniStarHtml(r, i) {
      var full = String(r.full_name || "");
      var parts = full.split("/");
      var repo = parts[1] || full, owner = parts[0] || "";
      var av = owner ? '<img src="https://github.com/' + encodeURIComponent(owner) + '.png" alt="" loading="lazy" onerror="this.style.display=\'none\'">' : '';
      var sub = [owner, r.category].filter(function (x) { return !!x; }).join(" · ");
      return '<button type="button" class="search-item search-mini-card" role="option" data-i="' + i + '" aria-selected="' + (i === sel) + '"><span class="mini-icon">' + av + '</span><span class="mini-main"><span class="mini-title">' + esc(repo) + '</span>' + (sub ? '<span class="mini-sub">' + esc(sub) + '</span>' : '') + '</span><span class="mini-side">★ ' + fmtCount(r.stars) + '</span></button>';
    }
    function renderList() {
      var kw = input.value.trim().toLowerCase();
      var html = "", n = 0;
      items = [];
      function pushItem(it, makeHtml) { var i = items.length; html += makeHtml(i); items.push(it); n++; }
      if (!kw) {
        /* 空查询不列全部内容：只放自动抓取的热门应用（真实热度）和星标最高的收藏（真实星标数），没有就不显示 */
        var hot = topHeatApps(3);
        if (hot.length) {
          html += '<div class="search-group-label">热门应用</div>';
          hot.forEach(function (it) { pushItem(it, function (i) { return miniAppHtml(it, i); }); });
        }
        var top = topStarredRepos(3);
        if (top.length) {
          html += '<div class="search-group-label">星标最高</div>';
          top.forEach(function (r) {
            var full = String(r.full_name || "");
            var repo = (full.split("/")[1]) || full;
            pushItem({ t: repo, d: "星标最高", href: r.html_url, jumpStars: true, gh: full }, function (i) { return miniStarHtml(r, i); });
          });
        }
      } else {
        var pool = searchIndex.concat(actions).filter(function (it) {
          /* 只输一个字时只看标题行：一个字母在简介里到处都是，全文匹配会把不相干的全翻出来；两个字以上才翻全文 */
          var h = (kw.length === 1 && it.thay) ? it.thay : it.hay;
          return h.indexOf(kw) > -1;
        });
        var groups = ["应用", "星标", "博客", "笔记", "快捷操作"];
        groups.forEach(function (g) {
          var list = pool.filter(function (it) { return it.d === g; });
          if (!list.length) return;
          html += '<div class="search-group-label">' + esc(g) + "</div>";
          list.forEach(function (it) {
            if (g === "应用") { pushItem(it, function (i) { return miniAppHtml(it, i); }); return; }
            if (g === "星标") { pushItem(it, function (i) { return miniStarHtml(it.repo, i); }); return; }
            var sub = it.sub;
            if (it.text && it.t.toLowerCase().indexOf(kw) < 0) { var ex = excerpt(it.text, kw); if (ex) sub = ex; }
            pushItem(it, function (i) { return '<button type="button" class="search-item" role="option" data-i="' + i + '" aria-selected="' + (i === sel) + '"><span class="t">' + esc(it.t) + '</span><span class="s">' + esc(sub) + "</span></button>"; });
          });
        });
        if (!n) html = '<div class="search-empty">未找到与「' + esc(input.value.trim()) + '」匹配的内容</div>';
      }
      results.innerHTML = html;
      if (sel >= items.length) sel = 0;
    }
    function syncSel(scroll) {
      results.querySelectorAll(".search-item").forEach(function (el) {
        var active = Number(el.getAttribute("data-i")) === sel;
        el.setAttribute("aria-selected", String(active));
        if (active && scroll) el.scrollIntoView({ block: "nearest" });
      });
    }
    function go(it) {
      if (!it) return;
      if (it.jumpStars) {
        /* 点星标卡片跳到本站星标页对应卡片（不再弹确认去 GitHub，卡片上的跳转键仍可去 GitHub） */
        closeSearch();
        if (window.__spaGo) { window.__spaGo("#stars"); setTimeout(function () { if (window.__stars && window.__stars.jumpTo) window.__stars.jumpTo(it.gh); }, 120); }
        else { window.open(it.href, "_blank", "noopener"); }
        return;
      }
      if (it.act === "theme") {
        closeSearch();
        var tb = document.querySelector(".theme-btn");
        if (tb) tb.click();
        return;
      }
      if (window.__spaGo) { window.__spaGo(hashHref(it.href)); return; }
      location.href = it.href;
    }
    function openSearch() {
      if (lastSearchSettings) searchIndex = buildSearchIndex(lastSearchSettings);
      clearTimeout(closeTimer);
      overlay.classList.remove("is-closing");
      returnFocus = document.activeElement;
      open = true;
      overlay.hidden = false;
      input.value = "";
      sel = 0;
      renderList();
      loadHeatCounts(true).then(function () { if (open && !input.value.trim()) renderList(); });
      if (window.__stars && window.__stars.reload) { try { var pr = window.__stars.reload(); if (pr && pr.then) pr.then(function () { if (open && !input.value.trim()) renderList(); }); } catch (e) {} }
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          if (!open) return;
          overlay.classList.add("is-open");
          input.focus();
        });
      });
    }
    function closeSearch() {
      if (!open) return;
      open = false;
      overlay.classList.remove("is-open");
      overlay.classList.add("is-closing");
      clearTimeout(closeTimer);
      var finish = function () {
        overlay.hidden = true;
        overlay.classList.remove("is-closing");
        if (returnFocus && returnFocus.isConnected) returnFocus.focus({ preventScroll: true });
        returnFocus = null;
      };
      if (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches) finish();
      else closeTimer = setTimeout(finish, 170);
    }
    btn.addEventListener("click", function () { if (open) closeSearch(); else openSearch(); });
    searchCloser = closeSearch;
    closeBtn.addEventListener("click", closeSearch);
    overlay.addEventListener("click", function (e) { if (e.target === overlay) closeSearch(); });
    var composing = false;
    input.addEventListener("compositionstart", function () { composing = true; });
    input.addEventListener("compositionend", function () { composing = false; sel = 0; renderList(); });
    input.addEventListener("input", function () { if (composing) return; sel = 0; renderList(); });
    results.addEventListener("click", function (e) {
      var el = e.target && e.target.closest ? e.target.closest(".search-item") : null;
      if (!el) return;
      go(items[Number(el.getAttribute("data-i"))]);
    });
    results.addEventListener("mouseover", function (e) {
      var el = e.target && e.target.closest ? e.target.closest(".search-item") : null;
      if (!el) return;
      sel = Number(el.getAttribute("data-i"));
      syncSel(false);
    });
    overlay.addEventListener("keydown", function (e) {
      if (e.key !== "Tab") return;
      var f = [input, closeBtn].concat(Array.prototype.slice.call(results.querySelectorAll(".search-item")));
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    });
    document.addEventListener("keydown", function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") { e.preventDefault(); if (open) closeSearch(); else openSearch(); return; }
      if (!open || e.isComposing) return;
      if (e.key === "Escape") { e.preventDefault(); closeSearch(); }
      else if (e.key === "ArrowDown" && items.length) { e.preventDefault(); sel = (sel + 1) % items.length; syncSel(true); }
      else if (e.key === "ArrowUp" && items.length) { e.preventDefault(); sel = (sel - 1 + items.length) % items.length; syncSel(true); }
      else if (e.key === "Enter" && items.length) { e.preventDefault(); go(items[sel]); }
    });
  }

  function render(settings, sectionOpts) {
    window.__takumiRendered = true;
    renderChrome(settings);
    renderHero(settings);
    renderHub(settings);
    renderBlocks(settings);
    renderCanvas(settings);
    renderSection(settings, sectionOpts);
    renderFavs();
    applyStyles(settings);
    if (!window.__takumiSearchReady) { setupSearch(settings); window.__takumiSearchReady = true; }
    lastSearchSettings = settings;
    searchIndex = buildSearchIndex(settings);
  }

  var searchCloser = null;
  /* Exposed for the visual editor preview (preview.js): re-render the
     page from a settings object without reloading. */
  window.__takumi = {
    render: render, merge: merge, DEFAULTS: DEFAULTS, renderSection: renderSection,
    refreshSearch: function () { if (lastSearchSettings) searchIndex = buildSearchIndex(lastSearchSettings); },
    closeSearch: function () { if (searchCloser) searchCloser(); },
    findApp: findAppItem, openApp: openApp, closeApp: closeApp
  };

  document.addEventListener("DOMContentLoaded", function () {
    /* 单页路由接管启动时这里不再跑：app.js 已渲染过，再跑一遍会闪 */
    if (window.__spaRouter) return;
    /* 回退渲染已画过一遍时不再重画：之前每次加载都画两遍（直接渲染 + 这里 fetch 后重渲染），
       快网上看不出来，慢网下两次渲染隔得久、整页肉眼可见地闪一次 */
    if (window.__takumiRendered) return;
    fetch("/site.json", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) { if (!window.__takumiRendered) render(merge(DEFAULTS, data || {})); })
      .catch(function () { if (!window.__takumiRendered) render(DEFAULTS); });
  });
})();
