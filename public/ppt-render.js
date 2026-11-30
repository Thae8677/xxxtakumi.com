/* PPT renderer shared by the free-shape editor canvas and the public
   pages. Pure rendering: reads settings / shape data, writes DOM,
   never writes data back. The legacy renderer (site.js) is untouched;
   pages that carry no ppt data fall back to it (see boot). */
(function () {
  "use strict";

  var DESIGN_W = { desktop: 880, mobile: 390 };

  /* Font stacks copied verbatim from the legacy renderer. */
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

  var SEARCH_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>';

  var PPT_CSS = [
    ".ppt-slide{position:relative;width:880px;margin:0 auto;box-sizing:border-box}",
    ".ppt-slide-mobile{width:390px}",
    "@media (max-width:640px){.ppt-slide-desktop{display:none}}",
    "@media (min-width:641px){.ppt-slide-mobile{display:none}}",
    ".ppt-shape{position:absolute;box-sizing:border-box}",
    ".ppt-shape.ppt-text{white-space:pre-line;overflow-wrap:break-word}",
    "#ppt-mount{max-width:880px;margin:0 auto;padding:0 20px;box-sizing:border-box}",
    "body.ppt-active>header.site,body.ppt-active>main.wrap,body.ppt-active>footer.site{display:none}",
    ".ppt-nav{display:flex;flex-wrap:wrap;gap:10px 30px;align-items:center;width:100%}",
    ".ppt-nav a.current{text-decoration:underline;text-underline-offset:6px;text-decoration-thickness:2px}",
    ".ppt-shape-image img{display:block;width:100%}",
    ".ppt-figure{margin:0}",
    ".ppt-caption{color:var(--muted,#a3a3a3);font-size:13px;line-height:1.5;margin-top:8px;text-align:center}",
    ".ppt-btn{display:inline-block;background:#fafafa;color:#000;padding:12px 26px;border-radius:999px;font-weight:600;text-decoration:none}",
    ".ppt-card{display:flex;align-items:center;gap:12px;border:1px solid var(--line,#262626);border-radius:16px;padding:18px;text-decoration:none}",
    ".ppt-shape-search .search-btn{margin:0;background:none;border:1px solid var(--line,#262626);color:inherit;border-radius:999px;width:34px;height:34px;cursor:pointer;display:flex;align-items:center;justify-content:center;flex:none;padding:0}",
    ".ppt-shape-search .search-btn svg{width:17px;height:17px}",
    ".ppt-divider hr{margin:0;border:0}",
    ".ppt-posts{width:100%}"
  ].join("\n");

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function hasVal(v) { return v !== undefined && v !== null && v !== ""; }
  function num(v, def) { var n = +v; return isFinite(n) ? n : (def || 0); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* Only data:, http(s): and root-relative sources may become an <img>. */
  function safeSrc(src) {
    if (typeof src !== "string") return "";
    var s = src.replace(/^\s+|\s+$/g, "");
    if (!s || /[\s<>"]/.test(s)) return "";
    if (s.indexOf("//") === 0) return "";
    if (s.indexOf("data:") === 0 || s.indexOf("http://") === 0 || s.indexOf("https://") === 0 || s.charAt(0) === "/") return s;
    return "";
  }
  /* Only root-relative, fragment and http(s) links survive. */
  function safeHref(href) {
    if (typeof href !== "string") return "";
    var s = href.replace(/^\s+|\s+$/g, "");
    if (!s || /[\s<>"]/.test(s)) return "";
    var low = s.toLowerCase();
    if (low.indexOf("javascript:") === 0 || low.indexOf("vbscript:") === 0 || low.indexOf("data:") === 0) return "";
    if (s.indexOf("//") === 0) return "";
    if (s.charAt(0) === "#" || s.charAt(0) === "/" || s.indexOf("http://") === 0 || s.indexOf("https://") === 0) return s;
    return "";
  }
  function cssColor(v) {
    if (typeof v !== "string") return "";
    var s = v.replace(/^\s+|\s+$/g, "");
    if (!s) return "";
    if (/^#[0-9a-fA-F]{3}$/.test(s) || /^#[0-9a-fA-F]{4}$/.test(s) || /^#[0-9a-fA-F]{6}$/.test(s) || /^#[0-9a-fA-F]{8}$/.test(s)) return s;
    if (/^(rgba?|hsla?)\([\d\s.,%]+\)$/.test(s)) return s;
    if (/^(transparent|currentColor|inherit)$/.test(s) || /^[a-zA-Z]{3,20}$/.test(s)) return s;
    return "";
  }
  function safeShadow(v) {
    if (typeof v !== "string") return "";
    var s = v.replace(/^\s+|\s+$/g, "");
    if (!s || s.length > 120) return "";
    if (/url|expression|javascript|;/i.test(s)) return "";
    if (!/^[0-9a-zA-Z\s.,%#()\-]+$/.test(s)) return "";
    return s;
  }
  function fontStackFor(key) {
    if (typeof key === "string" && FONT_STACKS[key]) return FONT_STACKS[key];
    if (typeof key === "string" && key.indexOf(",") > -1 && !/[<>;{}]/.test(key)) return key;
    return "";
  }
  function lineHeightVal(v) {
    if (typeof v === "number" && isFinite(v) && v > 0) return String(v);
    if (typeof v === "string" && /^[\d.]+(px|em|rem|%)?$/.test(v.replace(/^\s+|\s+$/g, ""))) return v.replace(/^\s+|\s+$/g, "");
    return "";
  }
  function radiusVal(v) {
    if (typeof v === "number" && isFinite(v)) return v + "px";
    if (typeof v === "string") {
      var s = v.replace(/^\s+|\s+$/g, "");
      if (/^\d+(\.\d+)?%$/.test(s)) return s;
      if (/^\d+(\.\d+)?$/.test(s)) return s + "px";
    }
    return "";
  }
  function targetVal(t) {
    if (t === "_blank" || t === "_self" || t === "_parent" || t === "_top") return t;
    return "";
  }
  function linkAttrs(shape, defaultBlank) {
    var href = safeHref(shape && shape.link && shape.link.href);
    if (!href) return "";
    var t = targetVal(shape.link.target);
    if (!t && defaultBlank) t = "_blank";
    var out = ' href="' + esc(href) + '"';
    if (t) out += ' target="' + t + '"';
    if (t === "_blank") out += ' rel="noopener"';
    return out;
  }
  function excerpt(text) {
    return String(text || "").replace(/\s+/g, " ").slice(0, 80);
  }
  function parseQuery(search) {
    var out = {};
    try {
      var s = String(search || "");
      if (s.charAt(0) === "?") s = s.slice(1);
      var parts = s.split("&");
      for (var i = 0; i < parts.length; i++) {
        if (!parts[i]) continue;
        var eq = parts[i].indexOf("=");
        var k = decodeURIComponent(parts[i].slice(0, eq < 0 ? parts[i].length : eq).replace(/\+/g, " "));
        var v = eq < 0 ? "" : decodeURIComponent(parts[i].slice(eq + 1).replace(/\+/g, " "));
        out[k] = v;
      }
    } catch (e) { /* malformed query: keep what parsed */ }
    return out;
  }
  function currentPath() {
    try {
      var p = location.pathname || "/";
      if (p === "/section.html") {
        var q = parseQuery(location.search);
        return q.page ? "/section.html?page=" + q.page : "/section.html?section=" + (q.section || "");
      }
      return p === "/" ? "/" : p;
    } catch (e) { return "/"; }
  }
  function estLines(text, fontSize, width) {
    var cpl = Math.max(1, Math.floor(width / Math.max(8, fontSize * 0.62)));
    var total = 0;
    var lines = String(text || "").split("\n");
    for (var i = 0; i < lines.length; i++) total += Math.max(1, Math.ceil(lines[i].length / cpl));
    return total;
  }
  function estHeight(text, fontSize, width, lh) {
    return Math.ceil(estLines(text, fontSize, width) * fontSize * (lh || 1.6));
  }

  function ensureStyles() {
    if (typeof document === "undefined" || !document.getElementById || !document.createElement) return;
    if (document.getElementById("ppt-render-styles")) return;
    var el = document.createElement("style");
    el.id = "ppt-render-styles";
    el.setAttribute("data-ppt", "1");
    if ("textContent" in el) el.textContent = PPT_CSS; else el.innerHTML = PPT_CSS;
    var head = document.head || (document.getElementsByTagName ? document.getElementsByTagName("head")[0] : null);
    if (head && head.appendChild) head.appendChild(el);
  }

  function hasPPT(settings) {
    return !!(settings && settings.ppt && Array.isArray(settings.ppt.pages));
  }

  /* ---------------- migrate: legacy settings -> ppt ---------------- */

  function cleanObj(obj) {
    var out = {};
    if (!obj) return out;
    for (var k in obj) {
      if (Object.prototype.hasOwnProperty.call(obj, k) && obj[k] !== undefined) out[k] = obj[k];
    }
    return out;
  }
  function mkShape(id, kind, x, y, w, h, style, content, link) {
    return {
      id: id, kind: kind, x: num(x, 0), y: num(y, 0), w: num(w, 0), h: num(h, 0),
      rotation: 0, locked: false, hidden: false,
      style: cleanObj(style || {}), content: cleanObj(content || {}), link: cleanObj(link || {})
    };
  }
  /* Effective control style: mobile override wins when present. */
  function ctlEff(st, isMobile) {
    var out = {};
    if (st) {
      for (var k in st) {
        if (k !== "mobile" && Object.prototype.hasOwnProperty.call(st, k)) out[k] = st[k];
      }
    }
    if (isMobile && st && st.mobile) {
      var m = st.mobile;
      for (var k2 in m) {
        if (Object.prototype.hasOwnProperty.call(m, k2) && hasVal(m[k2])) out[k2] = m[k2];
      }
    }
    return out;
  }
  /* Font size for a control, scaled down on mobile unless overridden. */
  function scaledSize(styles, id, base, isMobile, scale) {
    var st = (styles || {})[id] || {};
    var mob = st.mobile || {};
    if (isMobile && hasVal(mob.fontSize)) return num(mob.fontSize, 0);
    if (hasVal(st.fontSize)) {
      var v = num(st.fontSize, 0);
      return isMobile ? Math.round(v * scale) : v;
    }
    return isMobile ? Math.round(base * scale) : base;
  }
  /* Copy font/color/align from a control style onto a shape. When
     fixedSize is given it wins over the control's fontSize. */
  function styleFromCtl(shape, styles, id, isMobile, fixedSize) {
    var eff = ctlEff((styles || {})[id] || {}, isMobile);
    if (fixedSize !== null && fixedSize !== undefined) {
      shape.style.fontSize = fixedSize;
    } else if (hasVal(eff.fontSize)) {
      shape.style.fontSize = num(eff.fontSize, 0);
    }
    if (hasVal(eff.color)) shape.style.color = eff.color;
    if (hasVal(eff.fontFamily)) shape.style.fontFamily = eff.fontFamily;
    if (hasVal(eff.align)) shape.style.align = eff.align;
    return eff;
  }
  /* Copy visibility / lock / nudge from a control style onto a shape. */
  function placeFromCtl(shape, styles, id, isMobile) {
    var st = (styles || {})[id] || {};
    var eff = ctlEff(st, isMobile);
    if (eff.visible === false) shape.hidden = true;
    var locked = isMobile
      ? (st.mobile && st.mobile.locked !== undefined ? !!st.mobile.locked : !!st.locked)
      : !!st.locked;
    var lockPos = isMobile ? ((st.mobile && st.mobile.lockPos) || st.lockPos) : st.lockPos;
    if (locked) {
      shape.locked = true;
      if (lockPos) {
        shape.x = num(lockPos.x, shape.x);
        shape.y = num(lockPos.y, shape.y);
        if (lockPos.w) shape.w = num(lockPos.w, shape.w);
      }
    } else {
      var nudge = isMobile ? ((st.mobile && st.mobile.nudge) || null) : st.nudge;
      if (nudge) {
        shape.x = num(shape.x, 0) + num(nudge.x, 0);
        shape.y = num(shape.y, 0) + num(nudge.y, 0);
      }
    }
  }
  /* Per-item lock (nav / link / block items carry their own lockPos). */
  function applyItemLock(shape, item, isMobile) {
    if (!item) return;
    var mob = item.mobile || {};
    var locked = isMobile
      ? (mob.locked !== undefined ? !!mob.locked : !!item.locked)
      : !!item.locked;
    var lockPos = isMobile ? (mob.lockPos || item.lockPos) : item.lockPos;
    if (locked) {
      shape.locked = true;
      if (lockPos) {
        shape.x = num(lockPos.x, shape.x);
        shape.y = num(lockPos.y, shape.y);
        if (lockPos.w) shape.w = num(lockPos.w, shape.w);
      }
    }
  }
  /* Effective per-item fields: mobile override wins when present. */
  function effItem(item, isMobile) {
    var out = {};
    if (item) {
      for (var k in item) {
        if (k !== "mobile" && Object.prototype.hasOwnProperty.call(item, k)) out[k] = item[k];
      }
    }
    if (isMobile && item && item.mobile) {
      var m = item.mobile;
      for (var k2 in m) {
        if (Object.prototype.hasOwnProperty.call(m, k2) && hasVal(m[k2])) out[k2] = m[k2];
      }
    }
    return out;
  }

  function masterShapes(s, isMobile) {
    var theme = s.theme || {};
    var styles = s.styles || {};
    var textColor = theme.textColor || "#fafafa";
    var muted = theme.mutedColor || "#a3a3a3";
    var W = isMobile ? 390 : 880;
    var out = [];
    var domain = mkShape("mig-master-domain", "text", 0, 0, isMobile ? 390 : 300, 0,
      { fontSize: 15, bold: true, color: textColor, letterSpacing: 2 },
      { text: s.domain || "xxxtakumi.com" }, {});
    styleFromCtl(domain, styles, "domain", isMobile, null);
    placeFromCtl(domain, styles, "domain", isMobile);
    out.push(domain);
    var nav = mkShape("mig-master-nav", "nav", 0, isMobile ? 30 : 34, isMobile ? 330 : 800, 0,
      { fontSize: num(theme.navFontSize, 16), color: textColor, align: "right" }, {}, {});
    styleFromCtl(nav, styles, "nav", isMobile, null);
    placeFromCtl(nav, styles, "nav", isMobile);
    out.push(nav);
    var search = mkShape("mig-master-search", "search", isMobile ? 348 : 836, isMobile ? 26 : 30, 34, 34,
      { fontSize: 17, color: textColor }, {}, {});
    styleFromCtl(search, styles, "search-btn", isMobile, null);
    placeFromCtl(search, styles, "search-btn", isMobile);
    out.push(search);
    var footY = isMobile ? 860 : 600;
    var foot = mkShape("mig-master-footer", "footer-text", 0, footY, W, 0,
      { fontSize: 14, color: muted, align: "center" },
      { text: theme.footerText || "" }, {});
    foot.pinBottom = true;
    styleFromCtl(foot, styles, "footer", isMobile, null);
    placeFromCtl(foot, styles, "footer", isMobile);
    out.push(foot);
    var footNav = mkShape("mig-master-footernav", "nav", 0, footY + 34, W, 0,
      { fontSize: 14, color: textColor, align: "center" }, {}, {});
    footNav.pinBottom = true;
    out.push(footNav);
    if (isMobile) {
      for (var i = 0; i < out.length; i++) out[i].id = out[i].id + "-m";
    }
    return out;
  }

  function blockShapes(s, isMobile, startY) {
    var list = s.blocks || [];
    var W = isMobile ? 390 : 880;
    var out = [];
    var y = startY;
    for (var i = 0; i < list.length; i++) {
      var b = list[i];
      var eff = effItem(b, isMobile);
      var idBase = "mig-block-" + i;
      var shape = null;
      if (b.kind === "text") {
        var text = (b.title ? b.title + "\n" : "") + (b.text || "");
        shape = mkShape(idBase, "text", 0, y, W, 0,
          { fontSize: eff.fontSize, color: eff.color, fontFamily: eff.fontFamily, align: eff.align, lineHeight: 1.8 },
          { text: text }, {});
        y += Math.max(30, estHeight(text, num(eff.fontSize, 16), W, 1.8) + 8) + 26;
      } else if (b.kind === "button") {
        shape = mkShape(idBase, "button", 0, y, 220, 0,
          { fill: eff.bg, color: eff.color, fontSize: eff.fontSize },
          { label: b.label || "按钮" }, { href: b.url || "#", target: "_blank" });
        y += 48 + 26;
      } else if (b.kind === "image") {
        if (!b.src) continue;
        var wpx = Math.round(W * (num(eff.width, 100) / 100));
        shape = mkShape(idBase, "image", 0, y, wpx, 0, {},
          { src: b.src, caption: b.caption || "" }, { href: b.url || "", target: "_blank" });
        y += Math.round(wpx * 9 / 16) + 26;
      } else if (b.kind === "card") {
        shape = mkShape(idBase, "card", 0, y, W, 0,
          { fontSize: eff.fontSize, color: eff.color },
          { title: b.title || "", desc: b.desc || "" }, { href: b.url || "#", target: "_blank" });
        y += 76 + 26;
      } else if (b.kind === "divider") {
        shape = mkShape(idBase, "divider", 0, y, W, 0,
          { borderColor: b.color || "#262626", borderWidth: 1 }, {}, {});
        y += 26;
      } else {
        continue;
      }
      applyItemLock(shape, b, isMobile);
      if (isMobile) shape.id = idBase + "-m";
      out.push(shape);
    }
    return out;
  }

  function canvasShapes(s, isMobile) {
    var els = ((s.canvas || {}).elements) || [];
    var sc = isMobile ? 390 / 840 : 1;
    var out = [];
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var kind = el.kind;
      var idBase = "mig-canvas-" + i;
      var x = Math.round(num(el.x, 0) * sc);
      var w = Math.round(num(el.w, 200) * sc);
      var y = num(el.y, 0);
      var h = kind === "shape" ? num(el.h, 120) : 0;
      var style = { fontSize: el.fontSize, color: el.color, align: el.align };
      if (kind === "shape") { style.fill = el.bg; style.radius = el.radius; }
      if (kind === "button") style.fill = el.bg;
      if (kind === "divider") style.borderColor = el.color;
      var content = null;
      var link = { href: el.url || "", target: "_blank" };
      if (kind === "text") content = { text: (el.title ? el.title + "\n" : "") + (el.text || "") };
      else if (kind === "button") content = { label: el.label || "按钮" };
      else if (kind === "image") {
        if (!el.src) continue;
        content = { src: el.src, caption: el.caption || "" };
      }
      else if (kind === "card") content = { title: el.title || "", desc: el.desc || "" };
      else if (kind === "divider") content = {};
      else if (kind === "shape") content = { text: el.text || "" };
      else continue;
      var shape = mkShape(idBase, kind, x, y, w, h, style, content, link);
      if (isMobile) shape.id = idBase + "-m";
      out.push(shape);
    }
    return out;
  }

  function homeShapes(s, isMobile) {
    var hero = s.hero || {};
    var theme = s.theme || {};
    var styles = s.styles || {};
    var textColor = theme.textColor || "#fafafa";
    var muted = theme.mutedColor || "#a3a3a3";
    var W = isMobile ? 390 : 880;
    var headY = isMobile ? 90 : 110;

    var avEff = ctlEff(styles["hero-avatar"] || {}, isMobile);
    var avSize = num(avEff.fontSize, num(hero.avatarSize, 220));
    var avatarPos = avEff.position || "left";
    var avatarX, titleX, titleW, titleY, captionY;
    if (!isMobile) {
      if (avatarPos === "right") { avatarX = 640; titleX = 0; titleW = 560; }
      else if (avatarPos === "top") { avatarX = 0; titleX = 0; titleW = W; }
      else { avatarX = 0; titleX = avSize + 48; titleW = W - titleX; }
      captionY = headY + avSize + 14;
      titleY = avatarPos === "top" ? captionY + 28 : headY;
    } else {
      avatarX = avatarPos === "right" ? Math.max(0, W - avSize) : 0;
      titleX = 0; titleW = W;
      captionY = headY + avSize + 14;
      titleY = captionY + 28;
    }

    var avatar = mkShape("mig-home-avatar", "image", avatarX, headY, avSize, avSize, {},
      { src: hero.avatar || "", caption: "" }, {});
    placeFromCtl(avatar, styles, "hero-avatar", isMobile);
    var caption = mkShape("mig-home-caption", "text", avatarX, captionY, avSize, 0,
      { fontSize: 13, color: muted, align: "center" },
      { text: hero.avatarCaption || "" }, {});
    styleFromCtl(caption, styles, "hero-caption", isMobile, null);
    placeFromCtl(caption, styles, "hero-caption", isMobile);

    var titleSize = scaledSize(styles, "hero-title", 96, isMobile, 0.58);
    var title = mkShape("mig-home-title", "text", titleX, titleY, titleW, 0,
      { fontSize: titleSize, bold: true, color: textColor, lineHeight: 1.05 },
      { text: hero.title || "" }, {});
    styleFromCtl(title, styles, "hero-title", isMobile, titleSize);
    if (hasVal(ctlEff(styles["hero-title"] || {}, isMobile).fontFamily)) {
      title.style.fontFamily = ctlEff(styles["hero-title"] || {}, isMobile).fontFamily;
    } else if (hasVal(theme.fontFamily)) {
      title.style.fontFamily = theme.fontFamily;
    }
    placeFromCtl(title, styles, "hero-title", isMobile);

    var titleH = estHeight(hero.title || "", titleSize, titleW, 1.05);
    var introY = titleY + titleH + 18;
    var intro = mkShape("mig-home-intro", "text", titleX, introY, titleW, 0,
      { fontSize: 20, color: muted, lineHeight: 1.7 },
      { text: hero.intro || "" }, {});
    styleFromCtl(intro, styles, "hero-intro", isMobile, null);
    placeFromCtl(intro, styles, "hero-intro", isMobile);

    var introH = estHeight(hero.intro || "", num(intro.style.fontSize, 20), titleW, 1.7);
    var linksY = introY + introH + 26;
    var links = mkShape("mig-home-links", "links", titleX, linksY, titleW, 0,
      { fontSize: 16, color: textColor }, {}, {});
    styleFromCtl(links, styles, "hero-links", isMobile, null);
    placeFromCtl(links, styles, "hero-links", isMobile);

    var out = [avatar, caption, title, intro, links];
    var blocks = blockShapes(s, isMobile, linksY + 40);
    var canvas = canvasShapes(s, isMobile);
    for (var i = 0; i < blocks.length; i++) out.push(blocks[i]);
    for (var j = 0; j < canvas.length; j++) out.push(canvas[j]);
    if (isMobile) {
      for (var k = 0; k < out.length; k++) {
        if (out[k].id.indexOf("-m") !== out[k].id.length - 2) out[k].id = out[k].id + "-m";
      }
    }
    return out;
  }

  function contentPageShapes(s, key, source, isMobile) {
    var entry = source === "pages" ? (s.pages || {})[key] : (s.sections || {})[key];
    entry = entry || {};
    var styles = s.styles || {};
    var theme = s.theme || {};
    var muted = theme.mutedColor || "#a3a3a3";
    var W = isMobile ? 390 : 880;
    var titleSize = scaledSize(styles, "section-title", 56, isMobile, 0.72);
    var titleY = isMobile ? 80 : 90;
    var title = mkShape("mig-" + source + "-" + key + "-title", "text", 0, titleY, W, 0,
      { fontSize: titleSize, bold: true, lineHeight: 1.15 },
      { text: entry.title || key }, {});
    styleFromCtl(title, styles, "section-title", isMobile, titleSize);
    placeFromCtl(title, styles, "section-title", isMobile);
    var bodyY = isMobile ? 150 : 170;
    var body = mkShape("mig-" + source + "-" + key + "-text", "text", 0, bodyY, W, 0,
      { fontSize: 18, color: muted, lineHeight: 1.7 },
      { text: entry.text || "" }, {});
    styleFromCtl(body, styles, "section-text", isMobile, null);
    placeFromCtl(body, styles, "section-text", isMobile);
    var out = [title, body];
    if (source === "pages" && (key === "blog" || key === "notes")) {
      var repY = bodyY + Math.max(30, estHeight(entry.text || "", num(body.style.fontSize, 18), W, 1.7)) + 24;
      var rep = mkShape("mig-page-" + key + "-posts", "posts-repeater", 0, repY, W, 0,
        { fontSize: 16 }, { list: key }, {});
      out.push(rep);
    }
    if (isMobile) {
      for (var i = 0; i < out.length; i++) out[i].id = out[i].id + "-m";
    }
    return out;
  }

  function sharesShapes(s, isMobile) {
    var styles = s.styles || {};
    var W = isMobile ? 390 : 880;
    var titleSize = scaledSize(styles, "hub-title", 56, isMobile, 0.72);
    var title = mkShape("mig-shares-title", "text", 0, isMobile ? 80 : 90, W, 0,
      { fontSize: titleSize, bold: true, lineHeight: 1.15 },
      { text: s.hubTitle || "分享" }, {});
    styleFromCtl(title, styles, "hub-title", isMobile, titleSize);
    placeFromCtl(title, styles, "hub-title", isMobile);
    var hub = mkShape("mig-shares-hub", "hub-repeater", 0, isMobile ? 150 : 170, W, 0,
      { fontSize: 26 }, {}, {});
    styleFromCtl(hub, styles, "hub-entry", isMobile, null);
    var out = [title, hub];
    if (isMobile) {
      for (var i = 0; i < out.length; i++) out[i].id = out[i].id + "-m";
    }
    return out;
  }

  function migrate(settings) {
    var s = settings || {};
    if (hasPPT(s)) {
      try { return JSON.parse(JSON.stringify(s.ppt)); } catch (e) { return s.ppt; }
    }
    var theme = s.theme || {};
    var bgColor = theme.background || "#000000";
    var bgImage = theme.backgroundImage || "";
    var ppt = {
      version: 1,
      bg: {
        desktop: { color: bgColor, image: bgImage },
        mobile: { color: bgColor, image: bgImage }
      },
      master: { desktop: masterShapes(s, false), mobile: masterShapes(s, true) },
      pages: []
    };
    var hero = s.hero || {};
    ppt.pages.push({
      id: "home", title: hero.title || "Takumi", source: "home", sourceKey: "home",
      desktop: homeShapes(s, false), mobile: homeShapes(s, true)
    });
    var pageKeys = Object.keys(s.pages || {});
    for (var i = 0; i < pageKeys.length; i++) {
      var key = pageKeys[i];
      var entry = (s.pages || {})[key] || {};
      ppt.pages.push({
        id: key, title: entry.title || key, source: "pages", sourceKey: key,
        desktop: contentPageShapes(s, key, "pages", false),
        mobile: contentPageShapes(s, key, "pages", true)
      });
    }
    var secKeys = Object.keys(s.sections || {});
    for (var j = 0; j < secKeys.length; j++) {
      var skey = secKeys[j];
      var sentry = (s.sections || {})[skey] || {};
      ppt.pages.push({
        id: skey, title: sentry.title || skey, source: "sections", sourceKey: skey,
        desktop: contentPageShapes(s, skey, "sections", false),
        mobile: contentPageShapes(s, skey, "sections", true)
      });
    }
    ppt.pages.push({
      id: "shares", title: s.hubTitle || "分享", source: "shares", sourceKey: "shares",
      desktop: sharesShapes(s, false), mobile: sharesShapes(s, true)
    });
    return ppt;
  }

  /* ---------------- rendering ---------------- */

  function shapeCss(shape) {
    var st = shape.style || {};
    var kind = shape.kind || "text";
    var d = [];
    d.push("left:" + num(shape.x, 0) + "px");
    d.push("top:" + num(shape.y, 0) + "px");
    if (num(shape.w, 0) > 0) d.push("width:" + num(shape.w, 0) + "px");
    if (num(shape.h, 0) > 0) d.push("height:" + num(shape.h, 0) + "px");
    if (num(shape.rotation, 0)) d.push("transform:rotate(" + num(shape.rotation, 0) + "deg)");
    if (hasVal(st.fontSize)) d.push("font-size:" + num(st.fontSize, 0) + "px");
    var fs = fontStackFor(st.fontFamily);
    if (fs) d.push("font-family:" + fs);
    if (st.bold === true) d.push("font-weight:700");
    else if (st.bold === false) d.push("font-weight:400");
    if (st.italic === true) d.push("font-style:italic");
    var col = cssColor(st.color);
    if (col) d.push("color:" + col);
    if (st.align === "left" || st.align === "center" || st.align === "right" || st.align === "justify") d.push("text-align:" + st.align);
    var lh = lineHeightVal(st.lineHeight);
    if (lh) d.push("line-height:" + lh);
    if (hasVal(st.letterSpacing)) d.push("letter-spacing:" + num(st.letterSpacing, 0) + "px");
    var fill = cssColor(st.fill);
    /* Button/card fill paints the control itself (see shapeInner), not
       the wrapper, or it would show as a band behind the control. */
    if (fill && kind !== "button" && kind !== "card") d.push("background-color:" + fill);
    var bc = cssColor(st.borderColor);
    var bw = hasVal(st.borderWidth) ? num(st.borderWidth, 0) : 0;
    /* Divider border lives on the <hr> (see shapeInner), not the wrapper. */
    if (kind !== "divider" && (bc || bw > 0)) d.push("border:" + Math.max(bw, bc ? 1 : 0) + "px solid " + (bc || "#262626"));
    var rv = radiusVal(st.radius);
    if (rv) d.push("border-radius:" + rv);
    if (st.opacity !== undefined && st.opacity !== null && isFinite(+st.opacity)) d.push("opacity:" + clamp(+st.opacity, 0, 1));
    var sh = safeShadow(st.shadow);
    if (sh) d.push("box-shadow:" + sh);
    if (shape.hidden) d.push("display:none");
    return d.join(";");
  }

  function navInner(shape, ctx) {
    var settings = ctx.settings || {};
    var st = shape.style || {};
    var justify = st.align === "right" ? "flex-end" : st.align === "center" ? "center" : "flex-start";
    var here = currentPath();
    var parts = [];
    var items = settings.nav || [];
    for (var i = 0; i < items.length; i++) {
      var item = items[i];
      if (!item || item.visible === false) continue;
      var href = safeHref(item.href);
      var cur = href && (href === here || (href === "/" && here === "/"));
      parts.push('<a data-nav-index="' + i + '"' + (href ? ' href="' + esc(href) + '"' : "") + (cur ? ' class="current"' : "") + ">" + esc(item.label || "") + "</a>");
    }
    return '<div class="ppt-nav" style="justify-content:' + justify + '">' + parts.join("") + "</div>";
  }

  function linksInner(shape, ctx) {
    var settings = ctx.settings || {};
    var hero = settings.hero || {};
    var st = shape.style || {};
    var rowStyle = "";
    if (hasVal(st.fontSize)) rowStyle += "font-size:" + num(st.fontSize, 0) + "px;";
    var col = cssColor(st.color);
    if (col) rowStyle += "color:" + col + ";";
    var justify = st.align === "right" ? "flex-end" : st.align === "center" ? "center" : "flex-start";
    rowStyle += "justify-content:" + justify + ";";
    var parts = [];
    var links = hero.links || [];
    for (var i = 0; i < links.length; i++) {
      var l = links[i];
      if (!l || l.visible === false || !l.url) continue;
      var href = safeHref(l.url);
      if (!href) continue;
      parts.push('<a href="' + esc(href) + '" target="_blank" rel="noopener" data-hero-link-index="' + i + '">' + esc(l.label || "") + (l.handle ? " " + esc(l.handle) : "") + "</a>");
    }
    var contacts = settings.contacts || [];
    for (var j = 0; j < contacts.length; j++) {
      var c = contacts[j];
      if (!c || c.visible === false || !c.url) continue;
      var chref = safeHref(c.url);
      if (!chref) continue;
      parts.push('<a href="' + esc(chref) + '" target="_blank" rel="noopener" data-contact-index="' + j + '">' + esc(c.label || "") + "</a>");
    }
    return '<div class="links-row" style="' + esc(rowStyle) + '">' + parts.join('<span class="sep">·</span>') + "</div>";
  }

  function searchInner(shape, ctx) {
    var st = shape.style || {};
    var svgSize = hasVal(st.fontSize) ? num(st.fontSize, 17) : 17;
    return '<button type="button" class="search-btn ppt-search-btn" id="searchBtn" aria-label="搜索">' +
      SEARCH_SVG.replace("<svg ", '<svg style="width:' + svgSize + 'px;height:' + svgSize + 'px" ') + "</button>";
  }

  function postsInner(shape, ctx) {
    var settings = ctx.settings || {};
    var listKey = (shape.content && shape.content.list) || ctx.pageId;
    if (listKey !== "blog" && listKey !== "notes") listKey = "blog";
    var posts = (((settings.posts || {})[listKey]) || []);
    var st = shape.style || {};
    if (!posts.length) return '<p class="post-empty">还没有文章，去后台添加。</p>';
    var titleStyle = hasVal(st.fontSize) ? ' style="font-size:' + num(st.fontSize, 0) + 'px"' : "";
    var rowStyle = "";
    var col = cssColor(st.color);
    if (col) rowStyle = ' style="color:' + col + '"';
    var rows = [];
    for (var i = 0; i < posts.length; i++) {
      var p = posts[i] || {};
      var href = "/section.html?page=" + listKey + "&post=" + (p.id || "");
      rows.push('<a class="post-row" href="' + esc(href) + '"' + rowStyle + ">" +
        '<span class="post-row-title"' + titleStyle + ">" + esc(p.title || "(无标题)") + "</span>" +
        (p.date ? '<span class="post-row-date">' + esc(p.date) + "</span>" : "") +
        (excerpt(p.text) ? '<span class="post-row-ex">' + esc(excerpt(p.text)) + "</span>" : "") + "</a>");
    }
    return '<div class="ppt-posts">' + rows.join("") + "</div>";
  }

  function hubInner(shape, ctx) {
    var settings = ctx.settings || {};
    var st = shape.style || {};
    var rowStyle = "";
    if (hasVal(st.fontSize)) rowStyle += "font-size:" + num(st.fontSize, 0) + "px;";
    var col = cssColor(st.color);
    if (col) rowStyle += "color:" + col + ";";
    var rows = [];
    var hub = settings.hub || [];
    for (var i = 0; i < hub.length; i++) {
      var e = hub[i];
      if (!e || e.visible === false) continue;
      var href = safeHref(e.href);
      rows.push('<a class="hub-row" data-hub-id="' + esc(e.id || "") + '"' + (href ? ' href="' + esc(href) + '"' : "") + (rowStyle ? ' style="' + esc(rowStyle) + '"' : "") + "><span>" + esc(e.label || "") + '</span><span class="arrow">›</span></a>');
    }
    return '<div class="hub-list">' + rows.join("") + "</div>";
  }

  function shapeInner(shape, ctx) {
    var kind = shape.kind || "text";
    var content = shape.content || {};
    var st = shape.style || {};
    if (kind === "nav") return navInner(shape, ctx);
    if (kind === "links") return linksInner(shape, ctx);
    if (kind === "search") return searchInner(shape, ctx);
    if (kind === "posts-repeater") return postsInner(shape, ctx);
    if (kind === "hub-repeater") return hubInner(shape, ctx);
    if (kind === "image") {
      var src = safeSrc(content.src);
      if (!src) return "";
      var imgStyle = num(shape.h, 0) > 0 ? "height:100%;object-fit:cover" : "height:auto";
      var img = '<img src="' + esc(src) + '" alt="" loading="lazy" style="' + imgStyle + '">';
      var wrapped = img;
      var href = safeHref(shape.link && shape.link.href);
      if (href) wrapped = '<a href="' + esc(href) + '" target="_blank" rel="noopener">' + img + "</a>";
      return '<figure class="ppt-figure">' + wrapped + (content.caption ? '<div class="ppt-caption">' + esc(content.caption) + "</div>" : "") + "</figure>";
    }
    if (kind === "button") {
      var attrs = linkAttrs(shape, true);
      var tag = attrs ? "a" : "span";
      var bStyle = "";
      var bFill = cssColor(st.fill);
      var bCol = cssColor(st.color);
      if (bFill) bStyle += "background-color:" + bFill + ";";
      if (bCol) bStyle += "color:" + bCol + ";";
      return "<" + tag + ' class="ppt-btn"' + attrs + (bStyle ? ' style="' + bStyle + '"' : "") + ">" + esc(content.label || "按钮") + "</" + tag + ">";
    }
    if (kind === "card") {
      var cAttrs = linkAttrs(shape, true);
      var cTag = cAttrs ? "a" : "div";
      var cFill = cssColor(st.fill);
      return "<" + cTag + ' class="block-card ppt-card"' + cAttrs + (cFill ? ' style="background-color:' + cFill + '"' : "") + "><span><span class=\"block-card-title\">" + esc(content.title || "") + "</span>" +
        (content.desc ? '<span class="block-card-desc">' + esc(content.desc) + "</span>" : "") +
        '</span><span class="arrow">›</span></' + cTag + ">";
    }
    if (kind === "divider") {
      var bw = hasVal(st.borderWidth) ? num(st.borderWidth, 1) : 1;
      var bc = cssColor(st.borderColor) || cssColor(st.fill) || "#262626";
      return '<hr style="border:0;border-top:' + bw + "px solid " + bc + ';width:100%">';
    }
    if (kind === "shape") return esc(content.text || "");
    /* text / footer-text */
    return esc(content.text || "");
  }

  function buildShapeEl(shape, ctx, isMasterShape) {
    var el = document.createElement("div");
    var kind = shape.kind || "text";
    el.className = "ppt-shape ppt-shape-" + kind + ((kind === "text" || kind === "footer-text") ? " ppt-text" : "");
    el.setAttribute("data-shape-id", shape.id || "");
    el.setAttribute("data-kind", kind);
    if (isMasterShape) el.setAttribute("data-master", "1");
    if (shape.locked) el.setAttribute("data-locked", "1");
    if (shape.pinBottom) el.setAttribute("data-pin-bottom", "1");
    el.style.cssText = shapeCss(shape);
    el.innerHTML = shapeInner(shape, ctx);
    var href = safeHref(shape.link && shape.link.href);
    if (href && (kind === "text" || kind === "footer-text" || kind === "shape")) {
      var t = targetVal(shape.link.target);
      var aAttrs = ' href="' + esc(href) + '" style="color:inherit;text-decoration:inherit;display:block"';
      if (t) aAttrs += ' target="' + t + '"';
      if (t === "_blank") aAttrs += ' rel="noopener"';
      el.innerHTML = "<a" + aAttrs + ">" + el.innerHTML + "</a>";
    }
    return el;
  }

  function buildSlideEl(shapes, ctx, masterOf) {
    var slide = document.createElement("div");
    var device = ctx.device || "desktop";
    slide.className = "ppt-slide ppt-slide-" + device;
    slide.setAttribute("data-device", device);
    if (ctx.pageId) slide.setAttribute("data-page-id", ctx.pageId);
    if (ctx.editable) slide.setAttribute("data-editable", "1");
    for (var i = 0; i < shapes.length; i++) {
      slide.appendChild(buildShapeEl(shapes[i], ctx, masterOf ? masterOf(shapes[i], i) : !!ctx.isMaster));
    }
    return slide;
  }

  function computeSlideHeight(slideEl) {
    var height = 0;
    var kids = slideEl.children || slideEl.childNodes || [];
    for (var i = 0; i < kids.length; i++) {
      var kid = kids[i];
      if (!kid || !kid.style) continue;
      if (kid.style.display === "none") continue;
      var top = parseFloat(kid.style.top) || kid.offsetTop || 0;
      var h = kid.offsetHeight || parseFloat(kid.style.height) || 0;
      if (top + h > height) height = top + h;
    }
    return height;
  }

  /* Footer shapes (pinBottom) always sit below the page content: if the
     content grows past their authored position they are pushed down as a
     group, preserving their relative offsets. Never pulls them up. */
  function flowFooter(slideEl) {
    var kids = slideEl.children || slideEl.childNodes || [];
    var contentBottom = 0, pinMin = Infinity, pins = [];
    for (var i = 0; i < kids.length; i++) {
      var kid = kids[i];
      if (!kid || !kid.style || !kid.getAttribute) continue;
      if (kid.style.display === "none") continue;
      var top = parseFloat(kid.style.top) || kid.offsetTop || 0;
      var h = kid.offsetHeight || parseFloat(kid.style.height) || 0;
      if (kid.getAttribute("data-pin-bottom")) {
        pins.push(kid);
        if (top < pinMin) pinMin = top;
      } else if (top + h > contentBottom) {
        contentBottom = top + h;
      }
    }
    if (!pins.length || pinMin === Infinity) return 0;
    var shift = Math.max(0, contentBottom + 40 - pinMin);
    if (shift > 0) {
      for (var j = 0; j < pins.length; j++) {
        var p = pins[j];
        var pt = parseFloat(p.style.top) || p.offsetTop || 0;
        p.style.top = (pt + shift) + "px";
      }
    }
    return shift;
  }

  function layoutSlide(slideEl) {
    flowFooter(slideEl);
    return computeSlideHeight(slideEl);
  }

  function renderSlide(mountEl, shapes, ctx) {
    ctx = ctx || {};
    ensureStyles();
    var slide = buildSlideEl(shapes || [], ctx, function () { return !!ctx.isMaster; });
    if (mountEl && mountEl.appendChild) mountEl.appendChild(slide);
    var height = layoutSlide(slide);
    if (height > 0) slide.style.height = height + "px";
    return { slideEl: slide, height: height };
  }

  function refreshSlides(rootEl) {
    if (!rootEl || !rootEl.querySelectorAll) return;
    var list = rootEl.querySelectorAll(".ppt-slide");
    for (var i = 0; i < list.length; i++) {
      var h = layoutSlide(list[i]);
      if (h > 0) list[i].style.height = h + "px";
    }
    fitSlides(rootEl);
  }

  /* ---------------- page assembly ---------------- */

  function findPage(ppt, pageId) {
    var pages = (ppt && ppt.pages) || [];
    for (var i = 0; i < pages.length; i++) {
      if (pages[i].id === pageId) return pages[i];
    }
    if (pageId === "home") {
      for (var j = 0; j < pages.length; j++) {
        if (pages[j].source === "home") return pages[j];
      }
    }
    return null;
  }

  function resolvePageId() {
    try {
      var p = (typeof location !== "undefined" && location.pathname) || "/";
      if (p.indexOf("section.html") > -1) {
        var q = parseQuery(location.search);
        return q.page || q.section || "about";
      }
      if (p.indexOf("shares.html") > -1) return "shares";
      return "home";
    } catch (e) { return "home"; }
  }

  function getPostDetail(settings) {
    try {
      var q = parseQuery(location.search);
      if (!q.post || (q.page !== "blog" && q.page !== "notes")) return null;
      var posts = (((settings || {}).posts || {})[q.page]) || [];
      for (var i = 0; i < posts.length; i++) {
        if (posts[i] && posts[i].id === q.post) return { kind: q.page, post: posts[i] };
      }
      return null;
    } catch (e) { return null; }
  }

  function detailShapes(settings, kind, post, isMobile) {
    var theme = (settings || {}).theme || {};
    var textColor = theme.textColor || "#fafafa";
    var muted = theme.mutedColor || "#a3a3a3";
    var W = isMobile ? 390 : 880;
    var titleSize = isMobile ? 34 : 48;
    var pageTitle = (((settings.pages || {})[kind]) || {}).title || kind;
    var y = isMobile ? 80 : 90;
    var shapes = [];
    shapes.push(mkShape("ppt-detail-title", "text", 0, y, W, 0,
      { fontSize: titleSize, bold: true, color: textColor, lineHeight: 1.2 },
      { text: post.title || "" }, {}));
    y += Math.max(40, estHeight(post.title || "", titleSize, W, 1.2)) + 14;
    if (post.date) {
      shapes.push(mkShape("ppt-detail-date", "text", 0, y, W, 0,
        { fontSize: 14, color: muted }, { text: post.date }, {}));
      y += 28;
    }
    shapes.push(mkShape("ppt-detail-body", "text", 0, y, W, 0,
      { fontSize: 18, color: muted, lineHeight: 1.8 }, { text: post.text || "" }, {}));
    y += Math.max(30, estHeight(post.text || "", 18, W, 1.8)) + 36;
    shapes.push(mkShape("ppt-detail-back", "button", 0, y, 200, 0,
      { fontSize: 15 }, { label: "← 返回" + pageTitle },
      { href: "/section.html?page=" + kind, target: "" }));
    return shapes;
  }

  function applyBg(settings, ppt, device) {
    var theme = (settings || {}).theme || {};
    function bgFor(dev) {
      var b = (ppt && ppt.bg && ppt.bg[dev]) || {};
      return { color: b.color || theme.background || "#000000", image: b.image || theme.backgroundImage || "" };
    }
    function imageValue(image) {
      var src = safeSrc(image);
      if (!src) return "none";
      return 'url("' + src.replace(/["\\]/g, "") + '")';
    }
    var root = (typeof document !== "undefined") ? document.documentElement : null;
    var desk = bgFor("desktop");
    var mob = bgFor("mobile");
    if (root && root.style && root.style.setProperty) {
      root.style.setProperty("--bg", cssColor(desk.color) || desk.color);
      root.style.setProperty("--bg-image", imageValue(desk.image));
      root.style.setProperty("--text", cssColor(theme.textColor) || theme.textColor || "#fafafa");
      root.style.setProperty("--muted", cssColor(theme.mutedColor) || theme.mutedColor || "#a3a3a3");
      var ff = fontStackFor(theme.fontFamily);
      if (ff) root.style.setProperty("--font", ff);
      root.style.setProperty("--base-size", num(theme.fontSize, 16) + "px");
      root.style.setProperty("--nav-size", num(theme.navFontSize, 16) + "px");
    }
    var old = (typeof document !== "undefined" && document.getElementById) ? document.getElementById("ppt-bg-style") : null;
    if (device === "both") {
      var mobColor = cssColor(mob.color);
      var css = "@media (max-width:640px){:root{";
      if (mobColor) css += "--bg:" + mobColor + ";";
      css += "--bg-image:" + imageValue(mob.image) + ";}}";
      var el = old;
      if (!el) {
        el = document.createElement("style");
        el.id = "ppt-bg-style";
        if (document.head) document.head.appendChild(el);
      }
      if ("textContent" in el) el.textContent = css; else el.innerHTML = css;
    } else if (old) {
      if (old.parentNode) old.parentNode.removeChild(old);
      else if (old.remove) old.remove();
      if (device === "mobile" && root && root.style && root.style.setProperty) {
        root.style.setProperty("--bg", cssColor(mob.color) || mob.color);
        root.style.setProperty("--bg-image", imageValue(mob.image));
      }
    }
  }

  function renderPage(mountEl, settings, opts) {
    opts = opts || {};
    settings = settings || {};
    ensureStyles();
    if (!mountEl) return { slides: [], page: null };
    mountEl.innerHTML = "";
    var device = opts.device || "both";
    var ppt = hasPPT(settings) ? settings.ppt : migrate(settings);
    var detail = getPostDetail(settings);
    var explicitId = opts.pageId;
    var pageId = explicitId || resolvePageId();
    var page = null;
    if (detail && (!explicitId || explicitId === detail.kind)) {
      page = {
        id: "post:" + detail.kind + ":" + detail.post.id, title: detail.post.title || "",
        source: "pages", sourceKey: detail.kind,
        desktop: detailShapes(settings, detail.kind, detail.post, false),
        mobile: detailShapes(settings, detail.kind, detail.post, true)
      };
      pageId = page.id;
    } else {
      page = findPage(ppt, pageId);
    }
    var devices = device === "both" ? ["desktop", "mobile"] : [device];
    var slides = [];
    for (var d = 0; d < devices.length; d++) {
      var dev = devices[d];
      var master = (ppt.master && ppt.master[dev]) || [];
      var pageShapes = page ? (page[dev] || []) : [];
      var all = [];
      for (var m = 0; m < master.length; m++) all.push(master[m]);
      for (var p = 0; p < pageShapes.length; p++) all.push(pageShapes[p]);
      var ctx = { settings: settings, device: dev, pageId: pageId, isMaster: false, editable: false };
      var slide = buildSlideEl(all, ctx, (function (count) {
        return function (shape, idx) { return idx < count; };
      })(master.length));
      var height = layoutSlide(slide);
      if (height > 0) slide.style.height = height + "px";
      mountEl.appendChild(slide);
      slides.push(slide);
    }
    if (typeof document !== "undefined" && document.body) {
      if (mountEl.removeAttribute) mountEl.removeAttribute("hidden");
      else if (mountEl.hidden !== undefined) mountEl.hidden = false;
      if (document.body.classList && document.body.classList.add) document.body.classList.add("ppt-active");
    }
    applyBg(settings, ppt, device);
    if (page && pageId !== "home") {
      var domain = settings.domain || "xxxtakumi.com";
      var t = page.title ? page.title + " · " + domain : domain;
      if (typeof document !== "undefined") document.title = t;
    }
    setupSearch(settings);
    fitSlides(mountEl);
    for (var s = 0; s < slides.length; s++) {
      var imgs = slides[s].querySelectorAll ? slides[s].querySelectorAll("img") : [];
      for (var q = 0; q < imgs.length; q++) {
        if (imgs[q].addEventListener) {
          imgs[q].addEventListener("load", (function (root) {
            return function () { refreshSlides(root); };
          })(mountEl));
        }
      }
    }
    if (typeof window !== "undefined" && window.addEventListener) {
      window.addEventListener("load", (function (root) {
        return function () { refreshSlides(root); };
      })(mountEl));
      if (document.fonts && document.fonts.ready && document.fonts.ready.then) {
        document.fonts.ready.then((function (root) {
          return function () { refreshSlides(root); };
        })(mountEl));
      }
    }
    return { slides: slides, page: page };
  }

  function fitSlides(rootEl) {
    if (!rootEl) return;
    var slides = [];
    if (rootEl.className && String(rootEl.className).indexOf("ppt-slide") > -1) {
      slides = [rootEl];
    } else if (rootEl.querySelectorAll) {
      var list = rootEl.querySelectorAll(".ppt-slide");
      for (var i = 0; i < list.length; i++) slides.push(list[i]);
    }
    for (var j = 0; j < slides.length; j++) {
      var slide = slides[j];
      if (typeof window !== "undefined" && window.getComputedStyle) {
        try {
          if (window.getComputedStyle(slide).display === "none") continue;
        } catch (e) { /* stub environments: fall through */ }
      }
      var designW = String(slide.className || "").indexOf("ppt-slide-mobile") > -1 ? DESIGN_W.mobile : DESIGN_W.desktop;
      var parent = slide.parentElement || rootEl;
      var avail = (parent && parent.clientWidth) || designW;
      var sc = avail / designW;
      if (!(sc > 0)) sc = 1;
      if (sc > 1) sc = 1;
      slide.style.transformOrigin = "0 0";
      slide.style.transform = "scale(" + sc + ")";
      var h = slide.offsetHeight || parseFloat(slide.style.height) || computeSlideHeight(slide);
      if (h > 0 && parent && parent.style) {
        parent.style.height = Math.ceil(h * sc) + "px";
        parent.style.overflow = "hidden";
      }
    }
    if (typeof window !== "undefined" && window.addEventListener && !rootEl._pptFitBound) {
      rootEl._pptFitBound = true;
      window.addEventListener("resize", (function (root) {
        return function () { fitSlides(root); };
      })(rootEl));
    }
  }

  /* ---------------- search (same index and behavior as legacy) ---------------- */

  function setupSearch(settings) {
    if (typeof document === "undefined" || !document.querySelectorAll || !document.createElement || !document.body) return;
    settings = settings || {};
    var oldOverlay = document.querySelector(".search-overlay[data-ppt-search]");
    if (oldOverlay) {
      if (oldOverlay.parentNode) oldOverlay.parentNode.removeChild(oldOverlay);
      else if (oldOverlay.remove) oldOverlay.remove();
    }
    var btns = document.querySelectorAll("#searchBtn, .ppt-search-btn");
    if (!btns || !btns.length) return;
    var overlay = document.createElement("div");
    overlay.className = "search-overlay";
    overlay.setAttribute("data-ppt-search", "1");
    overlay.hidden = true;
    overlay.innerHTML = '<button type="button" class="search-close" aria-label="关闭">×</button><input id="searchInput" type="search" placeholder="搜索本站…" autocomplete="off"><div class="search-results" id="searchResults"></div>';
    document.body.appendChild(overlay);
    var input = overlay.querySelector("input");
    var results = overlay.querySelector("#searchResults");
    var closeBtn = overlay.querySelector(".search-close");
    var index = [];
    var nav = settings.nav || [];
    for (var i = 0; i < nav.length; i++) {
      if (nav[i] && nav[i].visible !== false) index.push({ t: nav[i].label || "", d: "导航", href: nav[i].href || "#" });
    }
    var hub = settings.hub || [];
    for (var j = 0; j < hub.length; j++) {
      if (hub[j] && hub[j].visible !== false) index.push({ t: hub[j].label || "", d: "分享", href: hub[j].href || "#" });
    }
    var pages = settings.pages || {};
    var pageKeys = Object.keys(pages);
    for (var k = 0; k < pageKeys.length; k++) {
      var entry = pages[pageKeys[k]] || {};
      index.push({ t: entry.title || pageKeys[k], d: "页面", href: "/section.html?page=" + pageKeys[k] });
    }
    var kinds = ["blog", "notes"];
    for (var c = 0; c < kinds.length; c++) {
      var posts = (((settings.posts || {})[kinds[c]]) || []);
      for (var p = 0; p < posts.length; p++) {
        index.push({ t: posts[p].title || "", d: kinds[c] === "blog" ? "博客" : "笔记", href: "/section.html?page=" + kinds[c] + "&post=" + posts[p].id });
      }
    }
    function run() {
      var kw = input.value.replace(/^\s+|\s+$/g, "").toLowerCase();
      var html = "";
      for (var n = 0; n < index.length; n++) {
        var it = index[n];
        if (!kw || String(it.t).toLowerCase().indexOf(kw) > -1) {
          html += '<a href="' + esc(it.href) + '"><small>' + esc(it.d) + "</small>" + esc(it.t) + "</a>";
        }
      }
      results.innerHTML = html || "<p style='color:#a3a3a3'>没有找到。</p>";
    }
    var seen = [];
    for (var b = 0; b < btns.length; b++) {
      if (seen.indexOf(btns[b]) > -1) continue;
      seen.push(btns[b]);
      btns[b].addEventListener("click", function () {
        overlay.hidden = false;
        run();
        if (input && input.focus) input.focus();
      });
    }
    if (closeBtn) closeBtn.addEventListener("click", function () { overlay.hidden = true; });
    overlay.addEventListener("click", function (e) { if (e.target === overlay) overlay.hidden = true; });
    if (input) input.addEventListener("input", run);
    if (typeof window !== "undefined" && !window.__pptSearchEsc) {
      window.__pptSearchEsc = true;
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") {
          var ov = document.querySelector(".search-overlay[data-ppt-search]");
          if (ov) ov.hidden = true;
        }
      });
    }
  }

  /* ---------------- boot / legacy fallback ---------------- */

  function loadSiteJs() {
    return new Promise(function (resolve) {
      if (typeof window !== "undefined" && window.__takumi) { resolve(); return; }
      var s = document.createElement("script");
      s.src = "/site.js";
      s.onload = function () { resolve(); };
      s.onerror = function () { resolve(); };
      var head = document.head || document.documentElement;
      if (head && head.appendChild) head.appendChild(s);
      else resolve();
    });
  }

  function fallbackToLegacy(mount, settings) {
    PPTRender.fallbackUsed = true;
    if (typeof document !== "undefined" && document.body && document.body.classList && document.body.classList.remove) {
      document.body.classList.remove("ppt-active");
    }
    if (mount) {
      if (mount.remove) mount.remove();
      else if (mount.parentNode) mount.parentNode.removeChild(mount);
    }
    return loadSiteJs().then(function () {
      if (typeof window !== "undefined" && window.__takumi && window.__takumi.render && window.__takumi.merge && window.__takumi.DEFAULTS) {
        window.__takumi.render(window.__takumi.merge(window.__takumi.DEFAULTS, settings || {}));
      }
    });
  }

  /* 首屏快照：构建时把 site.json 内联为 window.__SITE__，首屏同步渲染、
     不用等网络，刷新/跳转不再黑屏；后台再拉一次，数据变了才重渲染。 */
  function snapshotSettings() {
    try {
      if (typeof window !== "undefined" && window.__SITE__ && typeof window.__SITE__ === "object") return window.__SITE__;
    } catch (e) {}
    return null;
  }
  function sameSettings(a, b) {
    try { return JSON.stringify(a) === JSON.stringify(b); } catch (e) { return false; }
  }
  function renderSettings(mount, settings) {
    if (settings && hasPPT(settings)) {
      PPTRender.fallbackUsed = false;
      /* 回退渲染会摘掉 #ppt-mount；后台校验若从“无 ppt”切回“有 ppt”，需先重建挂载点再画形状 */
      if (typeof document !== "undefined") {
        if (!mount || !mount.isConnected) {
          mount = document.getElementById("ppt-mount");
          if (!mount) {
            mount = document.createElement("div");
            mount.id = "ppt-mount";
            document.body.insertBefore(mount, document.body.firstChild);
          }
        }
      }
      renderPage(mount, settings, { device: "both" });
      return true;
    }
    return fallbackToLegacy(mount, settings);
  }
  function revalidate(mount, snap) {
    if (typeof fetch !== "function") return;
    fetch("/site.json", { cache: "no-store" }).then(function (r) {
      return r.ok ? r.json() : null;
    }).then(function (fresh) {
      if (!fresh || sameSettings(fresh, snap)) return;
      var p = renderSettings(mount, fresh);
      if (p && typeof p.then === "function") p.then(function () { if (window.__macosRefresh) window.__macosRefresh(); });
      else if (typeof window !== "undefined" && window.__macosRefresh) window.__macosRefresh();
    }).catch(function () {});
  }

  var bootStarted = false;
  var bootPromise = null;
  function boot() {
    if (bootStarted) return bootPromise;
    bootStarted = true;
    bootPromise = (function () {
      if (typeof document === "undefined" || !document.getElementById) return Promise.resolve(false);
      var mount = document.getElementById("ppt-mount");
      if (!mount) { PPTRender.fallbackUsed = false; return Promise.resolve(false); }
      var snap = snapshotSettings();
      if (snap) {
        var done = renderSettings(mount, snap);
        revalidate(mount, snap);
        if (done && typeof done.then === "function") return done.then(function () { return true; });
        return Promise.resolve(true);
      }
      if (typeof fetch !== "function") return fallbackToLegacy(mount, null);
      return fetch("/site.json", { cache: "no-store" }).then(function (r) {
        return r.ok ? r.json() : null;
      }).then(function (settings) {
        return renderSettings(mount, settings);
      }).catch(function () {
        return fallbackToLegacy(mount, null);
      });
    })();
    return bootPromise;
  }

  var PPTRender = {
    DESIGN_W: DESIGN_W,
    FONT_STACKS: FONT_STACKS,
    esc: esc,
    hasPPT: hasPPT,
    migrate: migrate,
    renderSlide: renderSlide,
    renderPage: renderPage,
    fitSlides: fitSlides,
    setupSearch: setupSearch,
    boot: boot,
    fallbackUsed: false
  };
  if (typeof window !== "undefined") window.PPTRender = PPTRender;

  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot);
    } else {
      boot();
    }
  }
})();
