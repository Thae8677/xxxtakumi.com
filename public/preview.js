/* Visual-editor preview helper. Only active when the page is opened
   with ?edit=1 inside the admin console. Works like slides: click any
   single object and it gets a tight orange frame that follows the
   object's own size, plus a small card with just that object's own
   settings. Drag to move, drag the corner handle to resize. The +
   button adds objects, the gear button edits whole-site settings.
   Does nothing on the public site. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  if (qs.get("edit") !== "1") return;

  var CANVAS_W = 840;
  var TEXT_MAP = {
    "domain": "domain",
    "hero-title": "hero.title",
    "hero-intro": "hero.intro",
    "hero-caption": "hero.avatarCaption",
    "hub-title": "hubTitle",
    "footer": "theme.footerText",
    "section-title": "pages.about.title",
    "section-text": "pages.about.text"
  };
  var CONTROL_LABELS = {
    "domain": "域名", "nav": "导航", "search-btn": "搜索按钮", "hero-avatar": "头像", "hero-caption": "头像标注",
    "hero-title": "大标题", "hero-intro": "介绍", "hero-links": "链接行",
    "hub-title": "分享标题", "hub-entry": "入口", "section-title": "页面标题",
    "section-text": "页面正文", "footer": "页脚", "free-canvas": "画布元素", "custom-block": "控件块"
  };
  var FONT_STACKS = {
    system: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    serif: 'Georgia,"Songti SC","SimSun",serif',
    sans: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    mono: 'ui-monospace,SFMono-Regular,Menlo,monospace',
    kaiti: '"Kaiti SC","KaiTi","STKaiti","楷体","BiauKai",serif',
    fangsong: '"FangSong","STFangsong","仿宋","FangSong_GB2312",serif',
    yuanti: '"Yuanti SC","YouYuan","幼圆",sans-serif',
    lishu: '"LiSu","STLisu","隶书",serif',
    "noto-serif": '"Noto Serif SC","Songti SC","SimSun",serif',
    "noto-sans": '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif',
    dengxian: '"DengXian","等线","Microsoft YaHei",sans-serif'
  };
  var FONT_OPTS = [["system", "系统默认"], ["serif", "衬线（宋体）"], ["sans", "无衬线（黑体）"], ["mono", "等宽"], ["kaiti", "楷体"], ["fangsong", "仿宋"], ["yuanti", "幼圆"], ["lishu", "隶书"], ["noto-serif", "思源宋体"], ["noto-sans", "思源黑体"], ["dengxian", "等线"]];

  var style = document.createElement("style");
  style.textContent = "[data-control]{cursor:pointer;touch-action:none}[data-nav-index],[data-hero-link-index],[data-contact-index]{display:inline-block}"
    + "body.pv-dragging,body.pv-dragging *{user-select:none!important;-webkit-user-select:none!important}"
    + "#freeCanvasLayer{pointer-events:none}.canvas-el{pointer-events:auto;touch-action:none}"
    + "body.cv-editing #freeCanvasLayer{background-image:linear-gradient(to right,rgba(128,128,128,.18) 1px,transparent 1px),linear-gradient(to bottom,rgba(128,128,128,.18) 1px,transparent 1px);background-size:20px 20px}"
    + ".cv-ui{position:absolute;z-index:20;display:flex;align-items:center;justify-content:center}"
    + ".cv-del{top:calc(-12px * var(--cv-ui,1));right:calc(-12px * var(--cv-ui,1));width:calc(24px * var(--cv-ui,1));height:calc(24px * var(--cv-ui,1));border-radius:50%;border:0;background:#f59e0b;color:#111;font-size:calc(16px * var(--cv-ui,1));line-height:1;cursor:pointer;padding:0}"
    + ".cv-resize{right:calc(-7px * var(--cv-ui,1));bottom:calc(-7px * var(--cv-ui,1));width:calc(18px * var(--cv-ui,1));height:calc(18px * var(--cv-ui,1));background:#f59e0b;cursor:nwse-resize;border-radius:3px}"
    + ".pv-ui{font-family:system-ui,-apple-system,'PingFang SC',sans-serif}"
    + ".pv-selbox{position:fixed;z-index:9997;border:2px solid #f59e0b;pointer-events:none;box-sizing:border-box}"
    + ".pv-selbox .c{position:absolute;width:10px;height:10px;background:#fff;border:2px solid #f59e0b;box-sizing:border-box}"
    + ".pv-selbox .c.tl{left:-6px;top:-6px}.pv-selbox .c.tr{right:-6px;top:-6px}.pv-selbox .c.bl{left:-6px;bottom:-6px}.pv-selbox .c.br{right:-6px;bottom:-6px}"
    + ".pv-resize{position:absolute;right:-10px;bottom:-10px;width:20px;height:20px;background:#f59e0b;border:2px solid #fff;border-radius:4px;cursor:nwse-resize;pointer-events:auto;touch-action:none;box-sizing:border-box}"
    + ".pv-card{position:fixed;z-index:9999;width:264px;max-height:62vh;overflow-y:auto;background:#111;border:1px solid #444;border-radius:14px;padding:12px;box-shadow:0 6px 24px rgba(0,0,0,.5);color:#fafafa;box-sizing:border-box}"
    + ".pv-card h4{margin:0 0 8px;font-size:14px}"
    + ".pv-card label{display:block;font-size:12px;color:#a3a3a3;margin:9px 0 4px}"
    + ".pv-card input[type=text],.pv-card input[type=url],.pv-card input[type=number]{width:100%;background:#0a0a0a;border:1px solid #333;color:#fafafa;border-radius:8px;padding:8px 9px;font-size:14px;outline:none;box-sizing:border-box}"
    + ".pv-card input[type=range]{width:100%;accent-color:#f59e0b}"
    + ".pv-card input[type=color]{width:100%;height:34px;padding:3px;background:#0a0a0a;border:1px solid #333;border-radius:8px;cursor:pointer;box-sizing:border-box}"
    + ".pv-card .pv-row{display:flex;align-items:center;gap:6px;margin-top:9px;font-size:13px}"
    + ".pv-card .pv-row .pv-lab{color:#a3a3a3;font-size:12px;flex:none}"
    + ".pv-card .pv-row button{border:1px solid #444;background:#222;color:#fafafa;border-radius:999px;padding:6px 11px;font-size:13px;cursor:pointer;white-space:nowrap}"
    + ".pv-card .pv-row button.on{background:#fafafa;color:#000}"
    + ".pv-card .pv-row b{min-width:36px;text-align:center;font-size:13px}"
    + ".pv-card .pv-acts{display:flex;gap:6px;flex-wrap:wrap;margin-top:12px;padding-top:10px;border-top:1px solid #262626}"
    + ".pv-card .pv-acts button{border:1px solid #444;background:#222;color:#fafafa;border-radius:999px;padding:7px 12px;font-size:13px;cursor:pointer}"
    + ".pv-card .pv-file{display:block;text-align:center;border:1px solid #444;border-radius:999px;padding:8px;font-size:13px;cursor:pointer;color:#fafafa;margin-top:9px}"
    + ".pv-fab{position:fixed;z-index:9998;width:46px;height:46px;border-radius:50%;border:1px solid #444;background:#fafafa;color:#111;font-size:22px;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;line-height:1}"
    + "#pv-addBtn{right:14px;bottom:16px}"
    + "#pv-gearBtn{left:14px;bottom:16px;font-size:19px}"
    + ".pv-menu{position:fixed;z-index:9999;background:#111;border:1px solid #444;border-radius:14px;padding:8px;box-shadow:0 6px 24px rgba(0,0,0,.5);min-width:168px}"
    + ".pv-menu h4{margin:6px 8px 4px;font-size:12px;color:#a3a3a3;font-weight:600}"
    + ".pv-menu button{display:block;width:100%;text-align:left;border:0;background:transparent;color:#fafafa;border-radius:8px;padding:9px 10px;font-size:14px;cursor:pointer}"
    + ".pv-menu button:active{background:#222}"
    + ".pv-pop{position:fixed;z-index:9999;background:#111;border:1px solid #444;border-radius:14px;padding:14px;box-shadow:0 6px 24px rgba(0,0,0,.5);width:230px}"
    + ".pv-pop label{display:block;font-size:12px;color:#a3a3a3;margin:10px 0 5px}"
    + ".pv-pop label:first-child{margin-top:0}"
    + ".pv-pop input[type=text],.pv-pop select{width:100%;background:#0a0a0a;border:1px solid #333;color:#fafafa;border-radius:8px;padding:9px 10px;font-size:14px;outline:none;box-sizing:border-box}"
    + ".pv-pop input[type=color]{width:100%;height:36px;padding:3px;background:#0a0a0a;border:1px solid #333;border-radius:8px;cursor:pointer}";
  document.head.appendChild(style);
  var pstyle = document.createElement("style");
  pstyle.textContent = ".pv-palette{margin-top:6px}.pv-palette .pv-swatches{display:flex;flex-wrap:wrap;gap:5px}.pv-palette .pv-sw{width:20px;height:20px;border-radius:5px;border:1px solid #555;padding:0;cursor:pointer}.pv-palette .pv-sw[data-on=\"1\"]{outline:2px solid #f59e0b;outline-offset:1px}.pv-palette .pv-sep{width:1px;background:#444;margin:0 2px}.pv-palette .pv-custom{display:flex;gap:6px;margin-top:6px}.pv-palette .pv-hex{flex:1;min-width:0}.pv-palette .pv-picker{width:34px;height:32px;padding:2px;flex:none;background:#0a0a0a;border:1px solid #333;border-radius:8px;cursor:pointer;box-sizing:border-box}";
  document.head.appendChild(pstyle);
  if (document.body) document.body.classList.add("cv-editing");

  var selected = null; /* {el, target} */
  var lastSettings = null;
  var currentDevice = "desktop"; /* set by the admin frame's width switch */
  var editingEl = null;
  var frameEl = null;
  var cardEl = null;
  var paletteMenu = null;
  var gearPop = null;

  function tell(msg) { try { parent.postMessage(msg, location.origin); } catch (e) { /* no parent */ } }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function rgbToHex(rgb) {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb || "");
    if (!m) return "#000000";
    function h(n) { var s = (+n).toString(16); return s.length < 2 ? "0" + s : s; }
    return "#" + h(m[1]) + h(m[2]) + h(m[3]);
  }
  /* Tight box around the object's own content: a lone text node gets
     the range box (so the frame hugs the words, not the full row). */
  function tightRect(el) {
    if (!el) return null;
    try {
      var nodes = el.childNodes;
      for (var i = 0; i < nodes.length; i++) {
        if (nodes[i].nodeType === 3 && nodes[i].textContent.trim()) {
          var range = document.createRange();
          range.selectNodeContents(nodes[i]);
          var rr = range.getBoundingClientRect();
          if (rr && rr.width > 0 && rr.height > 0) return rr;
        }
      }
    } catch (e) { /* fall through to element box */ }
    return el.getBoundingClientRect();
  }
  function resolveTarget(node) {
    if (!node || !node.closest) return null;
    var el = node.closest("[data-canvas-el]");
    if (el) return { el: el, target: { kind: "canvas", id: el.getAttribute("data-canvas-el") } };
    el = node.closest("[data-block-id]");
    if (el) return { el: el, target: { kind: "block", id: el.getAttribute("data-block-id") } };
    el = node.closest("a[data-nav-index]");
    if (el) return { el: el, target: { kind: "nav-item", index: +el.getAttribute("data-nav-index") } };
    el = node.closest("[data-hero-link-index]");
    if (el) return { el: el, target: { kind: "hero-link", index: +el.getAttribute("data-hero-link-index") } };
    el = node.closest("[data-contact-index]");
    if (el) return { el: el, target: { kind: "contact", index: +el.getAttribute("data-contact-index") } };
    el = node.closest("[data-hub-id]");
    if (el) return { el: el, target: { kind: "hub-entry", id: el.getAttribute("data-hub-id") } };
    el = node.closest("[data-control]");
    if (el) return { el: el, target: { kind: "control", id: el.getAttribute("data-control") } };
    return null;
  }
  function itemData(t) {
    var s = lastSettings || {};
    if (!t) return null;
    if (t.kind === "nav-item") return (s.nav || [])[t.index] || null;
    if (t.kind === "hero-link") return ((s.hero || {}).links || [])[t.index] || null;
    if (t.kind === "contact") return (s.contacts || [])[t.index] || null;
    if (t.kind === "hub-entry") {
      var found = null;
      (s.hub || []).forEach(function (e) { if (e.id === t.id) found = e; });
      return found;
    }
    if (t.kind === "block") {
      var bf = null;
      (s.blocks || []).forEach(function (b) { if (b.id === t.id) bf = b; });
      return bf;
    }
    if (t.kind === "canvas") {
      var cf = null;
      (((s.canvas || {}).elements) || []).forEach(function (e) { if (e.id === t.id) cf = e; });
      return cf;
    }
    return null;
  }
  function removeCanvasUI() {
    document.querySelectorAll(".cv-ui").forEach(function (n) { n.remove(); });
  }
  function addCanvasUI(el) {
    removeCanvasUI();
    if (!el || !el.hasAttribute("data-canvas-el")) return;
    var del = document.createElement("button");
    del.type = "button"; del.className = "cv-ui cv-del"; del.setAttribute("data-cv-del", ""); del.textContent = "×";
    el.appendChild(del);
    var rs = document.createElement("span");
    rs.className = "cv-ui cv-resize"; rs.setAttribute("data-cv-resize", "");
    el.appendChild(rs);
  }
  function hideFrame() { if (frameEl) { frameEl.remove(); frameEl = null; } }
  function positionFrame() {
    if (!frameEl || !selected) return;
    var r = tightRect(selected.el);
    if (!r) return;
    frameEl.style.left = (r.left - 3) + "px";
    frameEl.style.top = (r.top - 3) + "px";
    frameEl.style.width = (r.width + 6) + "px";
    frameEl.style.height = (r.height + 6) + "px";
  }
  function drawFrame() {
    hideFrame();
    if (!selected) return;
    var r = tightRect(selected.el);
    if (!r) return;
    frameEl = document.createElement("div");
    frameEl.className = "pv-ui pv-selbox";
    frameEl.innerHTML = '<i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i>' +
      (selected.target.kind === "canvas" ? "" : '<span class="pv-resize" data-pv-resize></span>');
    document.body.appendChild(frameEl);
    positionFrame();
  }
  function hideCard() { if (cardEl) { cardEl.remove(); cardEl = null; } }
  function select(resolved) {
    selected = resolved || null;
    addCanvasUI(selected ? selected.el : null);
    if (selected) {
      var t = selected.target;
      tell({
        type: "takumi-select", target: t,
        control: t.kind === "control" ? t.id : (t.kind === "canvas" ? "free-canvas" : t.kind === "block" ? "custom-block" : null),
        blockId: t.kind === "block" ? t.id : null,
        elId: t.kind === "canvas" ? t.id : null
      });
      drawFrame();
      showCard();
    } else {
      tell({ type: "takumi-select", target: null, control: null, blockId: null, elId: null });
      hideFrame();
      hideCard();
    }
  }
  function applySettings(s) {
    if (!window.__takumi) return;
    lastSettings = s || {};
    window.__takumi.render(window.__takumi.merge(window.__takumi.DEFAULTS, s || {}));
    document.querySelectorAll("[data-control]").forEach(function (el) { el.style.transform = ""; });
    keepEditParam();
  }
  function keepEditParam() {
    document.querySelectorAll("a[href]").forEach(function (a) {
      var href = a.getAttribute("href");
      if (!href || href.charAt(0) === "#" || /^https?:\/\//i.test(href) || href.indexOf("edit=1") > -1) return;
      var sep = href.indexOf("?") > -1 ? "&" : "?";
      a.setAttribute("href", href + sep + "edit=1");
    });
  }
  var PALETTE_SWATCHES = ["#000000", "#1c1c1e", "#262626", "#525252", "#737373", "#a3a3a3", "#d4d4d4", "#f5f5f5", "#ffffff", "#ef4444", "#f97316", "#f59e0b", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899"];
  function normHex(v) { v = String(v == null ? "" : v).trim(); if (!v) return ""; if (v.charAt(0) !== "#") v = "#" + v; if (/^#[0-9a-fA-F]{3}$/.test(v)) v = "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]; return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : ""; }
  function paletteRecents() { try { return JSON.parse(localStorage.getItem("takumi-palette-recents") || "[]") || []; } catch (e) { return []; } }
  function paletteRemember(c) { try { var r = paletteRecents().filter(function (x) { return x !== c; }); r.unshift(c); localStorage.setItem("takumi-palette-recents", JSON.stringify(r.slice(0, 8))); } catch (e) {} }
  function paletteHtml(value, key) {
    var v = normHex(value) || "#fafafa";
    var rec = paletteRecents();
    function sw(c) { var n = normHex(c) || c; return '<button type="button" class="pv-sw" data-c="' + n + '" style="background:' + n + '" title="' + n + '"' + (n === v ? ' data-on="1"' : "") + "></button>"; }
    return '<div class="pv-palette" data-palette="' + key + '"><div class="pv-swatches">' + PALETTE_SWATCHES.map(sw).join("") + (rec.length ? '<span class="pv-sep"></span>' + rec.map(sw).join("") : "") + '</div><div class="pv-custom"><input type="text" class="pv-hex" value="' + esc(v) + '" placeholder="#000000" spellcheck="false"><input type="color" class="pv-picker" value="' + v + '" title="自定义取色"></div></div>';
  }
  function fontRow(cur) {
    return '<label>字体<select data-f="fontFamily">' + FONT_OPTS.map(function (o) { return '<option value="' + o[0] + '"' + (cur === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label>";
  }
  function lockStateFor(t) {
    var base = null, mob = null;
    if (t.kind === "control") { base = ((lastSettings || {}).styles || {})[t.id] || {}; mob = base.mobile || {}; }
    else if (t.kind === "block") { base = itemData(t) || {}; mob = base.mobile || {}; }
    else return { locked: false, pos: null };
    if (currentDevice === "mobile" && mob.locked !== undefined) return { locked: !!mob.locked, pos: mob.locked ? (mob.lockPos || base.lockPos || null) : null };
    return { locked: !!base.locked, pos: base.lockPos || null };
  }
  function captureLockPos(el) {
    var r = el.getBoundingClientRect();
    var p = el.offsetParent || document.body;
    var pr = p.getBoundingClientRect();
    return { x: Math.round(r.left - pr.left - (p.clientLeft || 0)), y: Math.round(r.top - pr.top - (p.clientTop || 0)), w: Math.round(r.width) };
  }
  function lockRowHtml(lk) {
    if (lk.locked && lk.pos) {
      return '<div class="pv-row"><span class="pv-lab">位置</span>' +
        [["x", "X"], ["y", "Y"], ["w", "宽"]].map(function (g) {
          return '<label style="flex:1">' + g[1] + '<input type="number" data-lockgeo="' + g[0] + '" value="' + Math.round(lk.pos[g[0]] || 0) + '"></label>';
        }).join("") + "</div>" +
        '<div class="pv-row"><span class="pv-lab">锁定</span><button type="button" data-act="unlock">解锁，回到排版</button></div>';
    }
    return '<div class="pv-row"><span class="pv-lab">锁定</span><button type="button" data-act="lock">锁定位置（不动）</button></div>';
  }
  function peersRowHtml() {
    return '<div class="pv-row"><span class="pv-lab">对齐</span><button type="button" data-act="peers">跟同类对齐</button></div>';
  }
  function nudgeOrigin(t) {
    var n = null;
    if (t.kind === "control" && lastSettings && lastSettings.styles && lastSettings.styles[t.id]) n = lastSettings.styles[t.id].nudge;
    else { var d = itemData(t); if (d) n = d.nudge; }
    return { x: n ? (+n.x || 0) : 0, y: n ? (+n.y || 0) : 0 };
  }
  function postPatch(patch) {
    if (!selected) return;
    var t = selected.target;
    if (t.kind === "control" || t.kind === "block" || t.kind === "canvas") tell({ type: "takumi-style", target: t, patch: patch, device: currentDevice });
    else tell({ type: "takumi-item", item: t, patch: patch, device: currentDevice });
  }
  function postNudge(x, y) {
    if (!selected) return;
    var t = selected.target;
    if (t.kind === "control") tell({ type: "takumi-nudge", control: t.id, x: x, y: y, device: currentDevice });
    else if (t.kind === "block" || t.kind === "canvas") tell({ type: "takumi-style", target: t, patch: { nudge: { x: x, y: y } }, device: currentDevice });
    else tell({ type: "takumi-item", item: t, patch: { nudge: { x: x, y: y } }, device: currentDevice });
  }
  /* Effective value: mobile override wins when editing phone width. */
  function effObj(base, mob) {
    if (currentDevice === "mobile" && mob) {
      var o = {};
      Object.keys(base || {}).forEach(function (k) { o[k] = base[k]; });
      Object.keys(mob).forEach(function (k) { if (mob[k] !== undefined && mob[k] !== null && mob[k] !== "") o[k] = mob[k]; });
      return o;
    }
    return base || {};
  }
  function applyDividerLive(fd) {
    document.querySelectorAll("footer.site").forEach(function (ft) {
      ft.style.borderTop = fd.visible === false ? "none" : (((fd.width == null ? 1 : +fd.width)) + "px solid " + (fd.color || "var(--line)"));
    });
  }

  /* ---- floating format card: just this object's own settings ---- */
  function cardTitle(t) {
    var d = itemData(t);
    if (t.kind === "control") return CONTROL_LABELS[t.id] || t.id;
    if (t.kind === "canvas") return "画布 · " + (d ? (d.title || d.label || d.text || "元素") : "元素");
    if (t.kind === "block") return "控件 · " + (d ? (d.title || d.label || d.text || "块") : "块");
    if (t.kind === "nav-item") return "导航 · " + (d ? d.label : "");
    if (t.kind === "hero-link") return "链接 · " + (d ? d.label : "");
    if (t.kind === "contact") return "联系方式 · " + (d ? d.label : "");
    if (t.kind === "hub-entry") return "入口 · " + (d ? d.label : "");
    return "";
  }
  function fText(label, key, val) {
    return '<label>' + label + '<input type="text" data-f="' + key + '" value="' + esc(val) + '"></label>';
  }
  function fUrl(label, key, val) {
    return '<label>' + label + '<input type="url" data-f="' + key + '" value="' + esc(val) + '"></label>';
  }
  function sizeRow(size, lab) {
    return '<div class="pv-row"><span class="pv-lab">' + (lab || "字号") + '</span><button type="button" data-sz="-2">-</button><b data-sz-val>' + Math.round(size || 16) + '</b><button type="button" data-sz="2">+</button></div>';
  }
  function colorRow(color) {
    return '<div class="pv-row"><span class="pv-lab">颜色</span></div>' + paletteHtml(color, "color");
  }
  function alignRow(align) {
    function b(v, lab) { return '<button type="button" data-al="' + v + '" class="' + (align === v ? "on" : "") + '">' + lab + "</button>"; }
    return '<div class="pv-row"><span class="pv-lab">对齐</span>' + b("left", "左") + b("center", "中") + b("right", "右") + "</div>";
  }
  function showCard() {
    hideCard();
    if (!selected) return;
    var t = selected.target;
    var el = selected.el;
    var d = itemData(t);
    var dEff = effObj(d, d && d.mobile);
    var s = lastSettings || {};
    var st = (s.styles || {})[t.id] || {};
    var stEff = effObj(st, st.mobile);
    var cs = window.getComputedStyle(el);
    var lk = (t.kind === "control" || t.kind === "block") ? lockStateFor(t) : { locked: false, pos: null };
    var size = parseFloat(cs.fontSize) || 16;
    var color = rgbToHex(cs.color);
    var align = (cs.textAlign || "left").toLowerCase();
    var html = "<h4>" + esc(cardTitle(t)) + "</h4>";
    var acts = "";
    if (t.kind === "control") {
      var id = t.id;
      if (id === "hero-avatar") {
        var avSize = parseFloat(cs.getPropertyValue("--avatar-size")) || (s.hero && s.hero.avatarSize) || st.fontSize || 220;
        html += '<label>大小<input type="range" min="60" max="320" step="2" data-f="avatarSize" value="' + Math.round(avSize) + '"></label>';
        html += '<label class="pv-file">换图片<input type="file" accept="image/*" data-f="avatarFile" hidden></label>';
        html += '<div class="pv-row"><span class="pv-lab">位置</span>' +
          [["left", "左"], ["top", "上"], ["right", "右"]].map(function (p) {
            return '<button type="button" data-pos="' + p[0] + '" class="' + ((stEff.position || "left") === p[0] ? "on" : "") + '">' + p[1] + "</button>";
          }).join("") + "</div>";
        html += fText("标注文字", "ctext-caption", (s.hero && s.hero.avatarCaption) || "");
      } else if (id === "search-btn") {
        html += sizeRow(size, "大小") + colorRow(color);
      } else if (TEXT_MAP[id]) {
        var cur = id === "domain" ? (s.domain || "") : id === "hero-title" ? ((s.hero || {}).title || "") : id === "hero-intro" ? ((s.hero || {}).intro || "") : id === "hero-caption" ? ((s.hero || {}).avatarCaption || "") : id === "hub-title" ? (s.hubTitle || "") : id === "footer" ? ((s.theme || {}).footerText || "") : "";
        html += fText("文字", "ctext", cur);
        html += sizeRow(size) + colorRow(color) + alignRow(align);
        if (id === "footer") {
          var fd = (s.theme || {}).footerDivider || {};
          html += '<div class="pv-row"><span class="pv-lab">分割线颜色</span></div>' + paletteHtml(fd.color || "#737373", "divColor");
          html += '<label>分割线粗细<input type="range" min="0" max="6" step="1" data-f="divWidth" value="' + (fd.width == null ? 1 : fd.width) + '"></label>';
          html += '<div class="pv-row"><span class="pv-lab">分割线</span><button type="button" data-act="divToggle">' + (fd.visible === false ? "显示分割线" : "隐藏分割线") + "</button></div>";
        }
      } else if (id === "nav") {
        html += alignRow(align);
      } else if (id === "hero-links") {
        html += alignRow(align);
      }
      if (id !== "hero-avatar") html += fontRow(stEff.fontFamily || "");
      html += lockRowHtml(lk);
      acts += '<button type="button" data-act="hide">隐藏</button>';
    } else if (t.kind === "nav-item" || t.kind === "hero-link" || t.kind === "contact" || t.kind === "hub-entry") {
      var labelKey = "label", urlKey = t.kind === "contact" ? "url" : "href";
      html += fText(t.kind === "contact" ? "名称" : "文字", "label", d ? d[labelKey] : "");
      html += fUrl("链接", "href", d ? d[urlKey] : "");
      html += sizeRow(dEff.fontSize || size) + colorRow(dEff.color || color);
      html += fontRow(dEff.fontFamily || "") + peersRowHtml();
      acts += '<button type="button" data-act="hide">隐藏</button>';
    } else if (t.kind === "block") {
      if (!d) { hideCard(); return; }
      if (d.kind === "text") {
        html += fText("标题", "title", d.title) + fText("正文", "text", d.text);
        html += sizeRow(dEff.fontSize || size) + colorRow(dEff.color || color) + alignRow(dEff.align || align);
      } else if (d.kind === "button") {
        html += fText("文字", "label", d.label) + fUrl("链接", "url", d.url);
        html += sizeRow(dEff.fontSize || size) + colorRow(dEff.color || color);
        html += '<div class="pv-row"><span class="pv-lab">底色</span></div>' + paletteHtml(d.bg || "#fafafa", "bg");
      } else if (d.kind === "image") {
        html += fUrl("图片链接", "src", d.src) + fText("说明", "caption", d.caption) + fUrl("点图跳转", "url", d.url);
        html += '<label>宽度<input type="range" min="10" max="100" step="5" data-f="width" value="' + (d.width || 100) + '"></label>';
      } else if (d.kind === "card") {
        html += fText("标题", "title", d.title) + fText("简介", "desc", d.desc) + fUrl("链接", "url", d.url);
        html += sizeRow(dEff.fontSize || size) + colorRow(dEff.color || color);
      } else if (d.kind === "divider") {
        html += '<div class="pv-row"><span class="pv-lab">颜色</span></div>' + paletteHtml(d.color || "#737373", "color");
      }
      if (d.kind !== "divider" && d.kind !== "image") html += fontRow(dEff.fontFamily || "");
      html += peersRowHtml() + lockRowHtml(lk);
      acts += '<button type="button" data-act="del">删除</button>';
    } else if (t.kind === "canvas") {
      if (!d) { hideCard(); return; }
      html += '<div class="pv-row"><span class="pv-lab">位置</span>' +
        [["x", "X"], ["y", "Y"], ["w", "宽"], ["h", "高"]].map(function (g) {
          var v = g[0] === "x" ? d.x : g[0] === "y" ? d.y : g[0] === "w" ? d.w : d.h;
          return '<label style="flex:1">' + g[1] + '<input type="number" data-geo="' + g[0] + '" value="' + Math.round(v || 0) + '"></label>';
        }).join("") + "</div>";
      if (d.kind === "text") {
        html += fText("标题", "title", d.title) + fText("正文", "text", d.text);
        html += sizeRow(d.fontSize || size) + colorRow(d.color || color) + alignRow(d.align || align);
      } else if (d.kind === "button") {
        html += fText("文字", "label", d.label) + fUrl("链接", "url", d.url);
        html += sizeRow(d.fontSize || size) + colorRow(d.color || color);
        html += '<div class="pv-row"><span class="pv-lab">底色</span></div>' + paletteHtml(d.bg || "#fafafa", "bg");
      } else if (d.kind === "image") {
        html += fUrl("图片链接", "src", d.src) + fText("说明", "caption", d.caption) + fUrl("点图跳转", "url", d.url);
      } else if (d.kind === "card") {
        html += fText("标题", "title", d.title) + fText("简介", "desc", d.desc) + fUrl("链接", "url", d.url);
        html += sizeRow(d.fontSize || size) + colorRow(d.color || color);
      } else if (d.kind === "shape") {
        html += '<div class="pv-row"><span class="pv-lab">填充色</span></div>' + paletteHtml(d.bg || "#262626", "bg");
        html += '<label>圆角<input type="range" min="0" max="60" step="2" data-f="radius" value="' + (d.radius == null ? 12 : d.radius) + '"></label>';
      } else if (d.kind === "divider") {
        html += '<div class="pv-row"><span class="pv-lab">颜色</span></div>' + paletteHtml(d.color || "#737373", "color");
      }
      acts += '<button type="button" data-act="del">删除</button>';
    }
    acts += '<button type="button" data-act="more">更多设置</button>';
    html += '<div class="pv-acts">' + acts + "</div>";
    cardEl = document.createElement("div");
    cardEl.className = "pv-ui pv-card";
    cardEl.innerHTML = html;
    cardEl.style.visibility = "hidden";
    document.body.appendChild(cardEl);
    bindCard(el, t, d);
    positionCard();
    cardEl.style.visibility = "";
  }
  function positionCard() {
    if (!cardEl || !selected) return;
    var r = tightRect(selected.el);
    if (!r) return;
    var w = cardEl.offsetWidth || 264, h = cardEl.offsetHeight || 200;
    var left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    var top = r.bottom + 10;
    if (top + h > window.innerHeight - 8) top = Math.max(8, r.top - h - 10);
    cardEl.style.left = left + "px";
    cardEl.style.top = Math.max(8, top) + "px";
  }
  function setDisplayText(el, t, v) {
    if (t.kind === "hub-entry") {
      var sp = el.querySelector("span");
      if (sp) sp.textContent = v;
      return;
    }
    if (t.kind === "control" || t.kind === "nav-item" || t.kind === "hero-link" || t.kind === "contact") el.textContent = v;
  }
  function bindCard(el, t, d) {
    var card = cardEl;
    if (!card) return;
    card.querySelectorAll("[data-f]").forEach(function (input) {
      var key = input.getAttribute("data-f");
      input.addEventListener("input", function () {
        if (key === "ctext" || key === "ctext-caption") {
          var cid = key === "ctext-caption" ? "hero-caption" : t.id;
          setDisplayText(el, { kind: "control", id: cid }, input.value);
        } else if (key === "label" || key === "title") {
          if (t.kind === "block" || t.kind === "canvas") { /* re-render on change */ }
          else setDisplayText(el, t, input.value);
        } else if (key === "color") {
          el.style.color = input.value;
        } else if (key === "fontFamily") {
          if (FONT_STACKS[input.value]) el.style.fontFamily = FONT_STACKS[input.value];
        } else if (key === "bg") {
          if (t.kind === "canvas" && d && d.kind === "shape") el.style.background = input.value;
          else { var btn = el.querySelector("a"); if (btn) btn.style.background = input.value; }
        } else if (key === "avatarSize") {
          var img = document.getElementById("heroAvatar");
          if (img) img.style.setProperty("--avatar-size", input.value + "px");
          positionFrame();
        } else if (key === "width") {
          var im = el.querySelector("img");
          if (im) im.style.width = input.value + "%";
        } else if (key === "radius") {
          el.style.borderRadius = input.value + "px";
        } else if (key === "divColor" || key === "divWidth") {
          var fdL = ((lastSettings && lastSettings.theme) || {}).footerDivider || {};
          var live = {};
          Object.keys(fdL).forEach(function (k) { live[k] = fdL[k]; });
          live[key === "divColor" ? "color" : "width"] = key === "divColor" ? input.value : +input.value;
          applyDividerLive(live);
        }
      });
      input.addEventListener("change", function () {
        var v = input.value;
        if (key === "ctext") {
          tell({ type: "takumi-text", control: t.id, text: v });
        } else if (key === "ctext-caption") {
          tell({ type: "takumi-text", control: "hero-caption", text: v });
        } else if (key === "avatarSize") {
          postPatch({ fontSize: +v });
        } else if (key === "avatarFile") {
          if (input.files && input.files[0]) readImageFile(input.files[0], function (src) { tell({ type: "takumi-avatar", src: src }); });
        } else if (key === "width" || key === "radius") {
          var p = {}; p[key] = +v; postPatch(p);
        } else if (key === "divColor" || key === "divWidth") {
          var fd0 = ((lastSettings && lastSettings.theme) || {}).footerDivider || {};
          var dpatch = {};
          dpatch[key === "divColor" ? "color" : "width"] = key === "divColor" ? v : +v;
          var merged0 = {};
          Object.keys(fd0).forEach(function (k) { merged0[k] = fd0[k]; });
          Object.keys(dpatch).forEach(function (k) { merged0[k] = dpatch[k]; });
          applyDividerLive(merged0);
          tell({ type: "takumi-divider", patch: dpatch });
        } else if (key === "color" || key === "bg") {
          var p2 = {}; p2[key] = v; postPatch(p2);
        } else if (key === "href") {
          var p3 = {}; p3[t.kind === "contact" ? "url" : "href"] = v; postPatch(p3);
        } else {
          var p4 = {}; p4[key] = v; postPatch(p4);
        }
      });
    });
    card.querySelectorAll("[data-sz]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var size = parseFloat(window.getComputedStyle(el).fontSize) || 16;
        var ns = Math.max(10, Math.round(size + (+btn.getAttribute("data-sz"))));
        el.style.fontSize = ns + "px";
        var val = card.querySelector("[data-sz-val]");
        if (val) val.textContent = ns;
        postPatch({ fontSize: ns });
        positionFrame(); positionCard();
      });
    });
    card.querySelectorAll("[data-al]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var v = btn.getAttribute("data-al");
        el.style.textAlign = v;
        postPatch({ align: v });
      });
    });
    card.querySelectorAll("[data-pos]").forEach(function (btn) {
      btn.addEventListener("click", function () { postPatch({ position: btn.getAttribute("data-pos"), nudge: null }); });
    });
    card.querySelectorAll("[data-geo]").forEach(function (input) {
      input.addEventListener("change", function () {
        if (!d) return;
        tell({
          type: "takumi-canvas-move", id: d.id,
          x: +((card.querySelector('[data-geo="x"]') || {}).value || d.x || 0),
          y: +((card.querySelector('[data-geo="y"]') || {}).value || d.y || 0),
          w: +((card.querySelector('[data-geo="w"]') || {}).value || d.w || 0),
          h: d.kind === "shape" ? +((card.querySelector('[data-geo="h"]') || {}).value || d.h || 0) : undefined
        });
      });
    });
    card.querySelectorAll("[data-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-act");
        if (act === "more") { tell({ type: "takumi-open-panel", target: t }); return; }
        if (act === "divToggle") {
          var fd1 = ((lastSettings && lastSettings.theme) || {}).footerDivider || {};
          var vis = fd1.visible === false;
          var merged1 = {};
          Object.keys(fd1).forEach(function (k) { merged1[k] = fd1[k]; });
          merged1.visible = vis;
          applyDividerLive(merged1);
          tell({ type: "takumi-divider", patch: { visible: vis } });
          return;
        }
        if (act === "lock") { tell({ type: "takumi-lock", target: t, locked: true, lockPos: captureLockPos(el), device: currentDevice }); return; }
        if (act === "unlock") { tell({ type: "takumi-lock", target: t, locked: false, device: currentDevice }); return; }
        if (act === "peers") { tell({ type: "takumi-align-peers", target: t, device: currentDevice }); return; }
        if (act === "hide") { postPatch({ visible: false }); hideCard(); hideFrame(); return; }
        if (act === "del") { tell({ type: "takumi-del", kind: t.kind, id: t.id }); }
      });
    });
    card.querySelectorAll("[data-palette]").forEach(function (pal) {
      var pkey = pal.getAttribute("data-palette");
      function applyPal(c, commit) {
        var n = normHex(c);
        if (!n) return;
        if (pkey === "color") { el.style.color = n; if (commit) postPatch({ color: n }); }
        else if (pkey === "bg") { var a = el.querySelector("a"); if (a) a.style.backgroundColor = n; else el.style.backgroundColor = n; if (commit) postPatch({ bg: n }); }
        else if (pkey === "divColor") {
          var fd0 = ((lastSettings && lastSettings.theme) || {}).footerDivider || {};
          var merged0 = {}; Object.keys(fd0).forEach(function (k) { merged0[k] = fd0[k]; }); merged0.color = n;
          applyDividerLive(merged0);
          if (commit) tell({ type: "takumi-divider", patch: { color: n } });
        }
        if (commit) paletteRemember(n);
        var hex = pal.querySelector(".pv-hex"); if (hex) hex.value = n;
        var pk = pal.querySelector(".pv-picker"); if (pk) pk.value = n;
        pal.querySelectorAll(".pv-sw").forEach(function (s) { if (s.getAttribute("data-c") === n) s.setAttribute("data-on", "1"); else s.removeAttribute("data-on"); });
      }
      pal.addEventListener("click", function (ev) { var b = ev.target.closest(".pv-sw"); if (b) applyPal(b.getAttribute("data-c"), true); });
      var hex = pal.querySelector(".pv-hex");
      if (hex) hex.addEventListener("change", function () { applyPal(hex.value, true); });
      var pk = pal.querySelector(".pv-picker");
      if (pk) { pk.addEventListener("input", function () { applyPal(pk.value, false); }); pk.addEventListener("change", function () { applyPal(pk.value, true); }); }
    });
    card.querySelectorAll("[data-lockgeo]").forEach(function (input) {
      input.addEventListener("change", function () {
        var cur = lockStateFor(t).pos || captureLockPos(el);
        var np = { x: cur.x || 0, y: cur.y || 0, w: cur.w || 0 };
        card.querySelectorAll("[data-lockgeo]").forEach(function (inp) { np[inp.getAttribute("data-lockgeo")] = +inp.value || 0; });
        tell({ type: "takumi-lock", target: t, locked: true, lockPos: np, device: currentDevice });
      });
    });
  }
  function readImageFile(file, done) {
    var reader = new FileReader();
    reader.onload = function () {
      var img = new Image();
      img.onload = function () {
        var max = 1200, w = img.width, h = img.height, sc = Math.min(1, max / Math.max(w, h));
        var cv = document.createElement("canvas");
        cv.width = Math.round(w * sc); cv.height = Math.round(h * sc);
        cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
        done(cv.toDataURL("image/jpeg", 0.85));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---- dragging: canvas elements move/resize, anything else nudges
         or resizes from the frame's corner handle ---- */
  function canvasScale() {
    var layer = document.getElementById("freeCanvasLayer");
    if (!layer || !layer.clientWidth) return 1;
    return layer.clientWidth / CANVAS_W;
  }
  function updateUiScale() {
    var s = canvasScale();
    var v = s > 0 ? Math.min(3, 1 / s) : 1;
    document.documentElement.style.setProperty("--cv-ui", v);
  }
  function snap(v) { return Math.round(v / 5) * 5; }
  var drag = null;
  document.addEventListener("pointerdown", function (e) {
    if (editingEl) return;
    if (!e.target || !e.target.closest) return;
    if (selected && e.target.closest("[data-pv-resize]")) {
      var rt = selected.target;
      if (rt.kind === "canvas") return;
      var startRect = tightRect(selected.el);
      var apply = "font", startSize = parseFloat(window.getComputedStyle(selected.el).fontSize) || 16;
      if (rt.kind === "control" && rt.id === "hero-avatar") {
        apply = "avatar";
        var im = document.getElementById("heroAvatar");
        startSize = (im && parseFloat(window.getComputedStyle(im).getPropertyValue("--avatar-size"))) || (lastSettings && lastSettings.hero && lastSettings.hero.avatarSize) || 220;
      }
      if (rt.kind === "block") {
        var bd = itemData(rt);
        if (bd && bd.kind === "image") { apply = "imgwidth"; startSize = bd.width || 100; }
      }
      var lkR = lockStateFor(rt);
      if (lkR.locked && lkR.pos) apply = "lockwidth";
      drag = { mode: "resize", apply: apply, tgt: rt, lockX: lkR.pos ? (lkR.pos.x || 0) : 0, lockY: lkR.pos ? (lkR.pos.y || 0) : 0, sx: e.clientX, startW: startRect ? startRect.width : 100, startSize: startSize, moved: false, el: selected.el, lastVal: startSize };
      e.preventDefault();
      return;
    }
    if (e.target.closest(".pv-ui")) return;
    var del = e.target.closest("[data-cv-del]");
    var cel = e.target.closest("[data-canvas-el]");
    if (del && cel) {
      e.preventDefault();
      e.stopPropagation();
      tell({ type: "takumi-canvas-del", id: cel.getAttribute("data-canvas-el") });
      return;
    }
    if (cel) {
      var r0 = resolveTarget(cel);
      if (r0) select(r0);
      var handle = e.target.closest("[data-cv-resize]");
      drag = {
        mode: handle ? "canvas-resize" : "canvas-move",
        id: cel.getAttribute("data-canvas-el"),
        kind: cel.getAttribute("data-kind") || "",
        sx: e.clientX, sy: e.clientY,
        ox: parseFloat(cel.style.left) || 0,
        oy: parseFloat(cel.style.top) || 0,
        ow: parseFloat(cel.style.width) || cel.offsetWidth || 100,
        oh: parseFloat(cel.style.height) || cel.offsetHeight || 60,
        s: canvasScale(),
        moved: false,
        el: cel
      };
      e.preventDefault();
      return;
    }
    var res = resolveTarget(e.target);
    if (res) {
      select(res);
      var lk0 = lockStateFor(res.target);
      if (lk0.locked && lk0.pos) {
        drag = { mode: "lockmove", tgt: res.target, sx: e.clientX, sy: e.clientY, ox: lk0.pos.x || 0, oy: lk0.pos.y || 0, ow: lk0.pos.w || 0, moved: false, el: res.el };
      } else {
        var n0 = nudgeOrigin(res.target);
        drag = { mode: "nudge", sx: e.clientX, sy: e.clientY, ox: n0.x, oy: n0.y, moved: false, el: res.el };
      }
      e.preventDefault();
    }
  }, true);
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (e.cancelable) e.preventDefault();
    if (drag.mode === "resize") {
      var dxr = e.clientX - drag.sx;
      if (!drag.moved && Math.abs(dxr) <= 2) return;
      drag.moved = true;
      document.body.classList.add("pv-dragging");
      hideCard();
      var ratio = drag.startW > 0 ? (drag.startW + dxr) / drag.startW : 1;
      if (drag.apply === "font") {
        drag.lastVal = Math.max(10, Math.round(drag.startSize * ratio));
        drag.el.style.fontSize = drag.lastVal + "px";
      } else if (drag.apply === "avatar") {
        drag.lastVal = Math.max(40, Math.min(400, Math.round(drag.startSize * ratio)));
        var im = document.getElementById("heroAvatar");
        if (im) im.style.setProperty("--avatar-size", drag.lastVal + "px");
      } else if (drag.apply === "imgwidth") {
        drag.lastVal = Math.max(10, Math.min(100, Math.round(drag.startSize * ratio)));
        var im2 = drag.el.querySelector("img");
        if (im2) im2.style.width = drag.lastVal + "%";
      } else if (drag.apply === "lockwidth") {
        drag.lastVal = Math.max(40, Math.round(drag.startW + dxr));
        drag.el.style.width = drag.lastVal + "px";
      }
      positionFrame();
      return;
    }
    if (drag.mode === "lockmove") {
      var dxL = e.clientX - drag.sx, dyL = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(dxL) + Math.abs(dyL) <= 4) return;
      drag.moved = true;
      document.body.classList.add("pv-dragging");
      hideCard();
      drag.el.style.left = (drag.ox + dxL) + "px";
      drag.el.style.top = (drag.oy + dyL) + "px";
      positionFrame();
      return;
    }
    if (drag.mode === "nudge") {
      var dx = e.clientX - drag.sx;
      var dy = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) <= 4) return;
      drag.moved = true;
      document.body.classList.add("pv-dragging");
      hideCard();
      drag.el.style.transform = "translate(" + (drag.ox + dx) + "px," + (drag.oy + dy) + "px)";
      positionFrame();
      return;
    }
    var dxc = (e.clientX - drag.sx) / drag.s;
    var dyc = (e.clientY - drag.sy) / drag.s;
    if (!drag.moved && Math.abs(dxc) + Math.abs(dyc) <= 2) return;
    drag.moved = true;
    document.body.classList.add("pv-dragging");
    hideCard();
    if (drag.mode === "canvas-move") {
      drag.el.style.left = Math.max(0, snap(drag.ox + dxc)) + "px";
      drag.el.style.top = Math.max(0, snap(drag.oy + dyc)) + "px";
    } else {
      drag.el.style.width = Math.max(40, Math.min(CANVAS_W, snap(drag.ow + dxc))) + "px";
      if (drag.kind === "shape") drag.el.style.height = Math.max(20, snap(drag.oh + dyc)) + "px";
    }
    positionFrame();
  });
  document.addEventListener("pointerup", function () {
    if (!drag) return;
    document.body.classList.remove("pv-dragging");
    if (drag.moved) {
      if (drag.mode === "lockmove") {
        tell({ type: "takumi-lock", target: drag.tgt, locked: true, lockPos: { x: parseFloat(drag.el.style.left) || 0, y: parseFloat(drag.el.style.top) || 0, w: drag.ow || 0 }, device: currentDevice });
      } else if (drag.mode === "resize") {
        if (drag.apply === "lockwidth") tell({ type: "takumi-lock", target: drag.tgt, locked: true, lockPos: { x: drag.lockX || 0, y: drag.lockY || 0, w: drag.lastVal }, device: currentDevice });
        else if (drag.apply === "avatar" || drag.apply === "font") postPatch({ fontSize: drag.lastVal });
        else if (drag.apply === "imgwidth") postPatch({ width: drag.lastVal });
      } else if (drag.mode === "nudge") {
        var m = /translate\((-?\d+)px,\s*(-?\d+)px\)/.exec(drag.el.style.transform || "");
        if (m) postNudge(+m[1], +m[2]);
      } else {
        tell({
          type: "takumi-canvas-move",
          id: drag.id,
          x: parseFloat(drag.el.style.left) || 0,
          y: parseFloat(drag.el.style.top) || 0,
          w: parseFloat(drag.el.style.width) || 0,
          h: drag.kind === "shape" ? (parseFloat(drag.el.style.height) || 0) : undefined
        });
      }
    }
    drag = null;
  });

  /* ---- double-click to rewrite text in place ---- */
  document.addEventListener("dblclick", function (e) {
    if (editingEl) return;
    var el = e.target && e.target.closest ? e.target.closest("[data-control]") : null;
    if (!el || el.hasAttribute("data-canvas-el") || el.hasAttribute("data-block-id")) return;
    var id = el.getAttribute("data-control");
    if (!TEXT_MAP[id]) return;
    e.preventDefault();
    hideCard(); hideFrame();
    editingEl = el;
    el.contentEditable = "true";
    el.focus();
    try {
      var range = document.createRange();
      range.selectNodeContents(el);
      var s = window.getSelection();
      s.removeAllRanges();
      s.addRange(range);
    } catch (err) { /* selection is best-effort */ }
    el.addEventListener("blur", function onBlur() {
      el.removeEventListener("blur", onBlur);
      el.contentEditable = "false";
      editingEl = null;
      tell({ type: "takumi-text", control: id, text: (typeof el.innerText === "string" ? el.innerText : el.textContent) });
    });
    el.addEventListener("keydown", function onKey(ev) {
      if (ev.key === "Enter" && !ev.shiftKey) { ev.preventDefault(); el.blur(); }
    });
  });

  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && (e.target.closest(".pv-ui") || e.target.closest("[data-cv-del]"))) return;
    if (paletteMenu && e.target && e.target.closest && !e.target.closest("#pv-addBtn")) closeMenus();
    var res = e.target && e.target.closest ? resolveTarget(e.target) : null;
    if (res) {
      e.preventDefault();
      e.stopPropagation();
      select(res);
      return;
    }
    select(null);
  }, true);

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin) return;
    var d = e.data || {};
    if (d.type === "takumi-settings") {
      if (d.device) currentDevice = d.device;
      if (selected && selected.el && selected.el.style && (!selected.target || selected.target.kind !== "canvas")) {
        /* Drop stale inline drag styles so the new stylesheet rules win. */
        selected.el.style.left = ""; selected.el.style.top = ""; selected.el.style.width = ""; selected.el.style.transform = ""; selected.el.style.fontSize = "";
      }
      applySettings(d.settings);
      var el = elementFromDescriptor(d);
      if (el) { var r = resolveTarget(el); if (r) select(r); else select(null); }
      else select(null);
    }
    if (d.type === "takumi-highlight") {
      var target = elementFromDescriptor(d);
      if (target) { var r2 = resolveTarget(target); if (r2) { select(r2); target.scrollIntoView({ block: "center" }); } }
    }
  });
  function elementFromDescriptor(d) {
    if (d.item) {
      if (d.item.kind === "nav-item") return document.querySelector('a[data-nav-index="' + d.item.index + '"]');
      if (d.item.kind === "hero-link") return document.querySelector('[data-hero-link-index="' + d.item.index + '"]');
      if (d.item.kind === "contact") return document.querySelector('[data-contact-index="' + d.item.index + '"]');
      if (d.item.kind === "hub-entry") return document.querySelector('[data-hub-id="' + d.item.id + '"]');
    }
    if (d.elId) return document.querySelector('[data-canvas-el="' + d.elId + '"]');
    if (d.blockId) return document.querySelector('[data-block-id="' + d.blockId + '"]');
    if (d.select) return document.querySelector('[data-control="' + d.select + '"]');
    return null;
  }

  /* ---- floating + palette and global gear ---- */
  function closeMenus() {
    if (paletteMenu) { paletteMenu.remove(); paletteMenu = null; }
    if (gearPop) { gearPop.remove(); gearPop = null; }
  }
  function buildChrome() {
    var addBtn = document.createElement("button");
    addBtn.type = "button"; addBtn.id = "pv-addBtn"; addBtn.className = "pv-ui pv-fab"; addBtn.textContent = "＋"; addBtn.title = "添加";
    addBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (paletteMenu) { closeMenus(); return; }
      closeMenus();
      paletteMenu = document.createElement("div");
      paletteMenu.className = "pv-ui pv-menu";
      paletteMenu.innerHTML = "<h4>放到画布上（随便拖）</h4>" +
        [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["shape", "色块"], ["divider", "分隔线"]].map(function (k) { return '<button type="button" data-add="canvas:' + k[0] + '">' + k[1] + "</button>"; }).join("") +
        "<h4>放到内容区（排在介绍下面）</h4>" +
        [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["divider", "分隔线"]].map(function (k) { return '<button type="button" data-add="block:' + k[0] + '">' + k[1] + "</button>"; }).join("");
      paletteMenu.style.right = "14px";
      paletteMenu.style.bottom = "72px";
      document.body.appendChild(paletteMenu);
      paletteMenu.querySelectorAll("[data-add]").forEach(function (b) {
        b.addEventListener("click", function () {
          var parts = b.getAttribute("data-add").split(":");
          tell({ type: "takumi-add", where: parts[0], kind: parts[1] });
          closeMenus();
        });
      });
    });
    document.body.appendChild(addBtn);
    var gearBtn = document.createElement("button");
    gearBtn.type = "button"; gearBtn.id = "pv-gearBtn"; gearBtn.className = "pv-ui pv-fab"; gearBtn.textContent = "⚙"; gearBtn.title = "全局设置";
    gearBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      if (gearPop) { closeMenus(); return; }
      closeMenus();
      gearPop = document.createElement("div");
      gearPop.className = "pv-ui pv-pop";
      var st = (lastSettings && lastSettings.theme) || {};
      gearPop.innerHTML =
        '<label>背景颜色</label><input type="color" data-g="background" value="' + (st.background || "#000000") + '">' +
        '<label>文字颜色</label><input type="color" data-g="textColor" value="' + (st.textColor || "#fafafa") + '">' +
        '<label>次要文字颜色</label><input type="color" data-g="mutedColor" value="' + (st.mutedColor || "#a3a3a3") + '">' +
        '<label>字体</label><select data-g="fontFamily">' +
        [["system", "系统默认"], ["serif", "衬线"], ["sans", "无衬线"], ["mono", "等宽"]].map(function (o) { return '<option value="' + o[0] + '"' + ((st.fontFamily || "system") === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
        '<label>页脚文字</label><input type="text" data-g="footerText" value="' + esc(st.footerText || "").replace(/"/g, "&quot;") + '">';
      gearPop.style.left = "14px";
      gearPop.style.bottom = "72px";
      document.body.appendChild(gearPop);
      gearPop.querySelectorAll("[data-g]").forEach(function (input) {
        var key = input.getAttribute("data-g");
        input.addEventListener("input", function () {
          if (key === "background") document.documentElement.style.setProperty("--bg", input.value);
          if (key === "textColor") document.documentElement.style.setProperty("--text", input.value);
          if (key === "mutedColor") document.documentElement.style.setProperty("--muted", input.value);
          if (key === "footerText") { var f = document.querySelector('[data-control="footer"]'); if (f) f.textContent = input.value; }
        });
        input.addEventListener("change", function () { tell({ type: "takumi-theme", key: key, value: input.value }); });
      });
    });
    document.body.appendChild(gearBtn);
  }

  window.addEventListener("scroll", function () { hideCard(); hideFrame(); }, true);
  window.addEventListener("resize", function () { hideCard(); hideFrame(); });

  var observer = new MutationObserver(function () { keepEditParam(); });
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });

  buildChrome();
  /* Fallback for opening ?edit=1 outside the admin frame: seed the
     card values from the live settings so fields are not empty. */
  fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) { if (!lastSettings) lastSettings = s || {}; }).catch(function () { /* parent push covers the admin case */ });
  window.addEventListener("resize", updateUiScale);
  window.addEventListener("load", function () { updateUiScale(); setTimeout(function () { tell({ type: "takumi-ready" }); }, 400); });
  updateUiScale();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { tell({ type: "takumi-ready" }); });
  } else {
    tell({ type: "takumi-ready" });
  }
})();
