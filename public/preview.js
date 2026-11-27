/* Visual-editor preview helper. Only active when the page is opened
   with ?edit=1 inside the admin console. Everything is edited
   directly on the page here: drag anything to move it, double-click
   text to rewrite it, use the floating toolbar for size / color /
   alignment, the + button to add things, and the gear button for
   whole-site settings. Does nothing on the public site. */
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
    "footer": "theme.footerText"
  };
  var FONT_STACKS = {
    system: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    serif: 'Georgia,"Songti SC","SimSun",serif',
    sans: 'system-ui,-apple-system,"PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif',
    mono: 'ui-monospace,SFMono-Regular,Menlo,monospace'
  };

  var style = document.createElement("style");
  style.textContent = "[data-control]{cursor:pointer;touch-action:none}[data-control]:hover{outline:2px dashed #f59e0b;outline-offset:3px}[data-control].ctl-selected{outline:2px solid #f59e0b;outline-offset:3px}"
    + "body.pv-dragging,body.pv-dragging *{user-select:none!important;-webkit-user-select:none!important}"
    + "#freeCanvasLayer{pointer-events:none}.canvas-el{pointer-events:auto;touch-action:none}"
    + "body.cv-editing #freeCanvasLayer{background-image:linear-gradient(to right,rgba(128,128,128,.18) 1px,transparent 1px),linear-gradient(to bottom,rgba(128,128,128,.18) 1px,transparent 1px);background-size:20px 20px}"
    + ".cv-ui{position:absolute;z-index:20;display:flex;align-items:center;justify-content:center}"
    + ".cv-del{top:calc(-12px * var(--cv-ui,1));right:calc(-12px * var(--cv-ui,1));width:calc(24px * var(--cv-ui,1));height:calc(24px * var(--cv-ui,1));border-radius:50%;border:0;background:#f59e0b;color:#111;font-size:calc(16px * var(--cv-ui,1));line-height:1;cursor:pointer;padding:0}"
    + ".cv-resize{right:calc(-7px * var(--cv-ui,1));bottom:calc(-7px * var(--cv-ui,1));width:calc(18px * var(--cv-ui,1));height:calc(18px * var(--cv-ui,1));background:#f59e0b;cursor:nwse-resize;border-radius:3px}"
    + ".pv-ui{font-family:system-ui,-apple-system,'PingFang SC',sans-serif}"
    + ".pv-toolbar{position:fixed;z-index:9999;display:flex;gap:4px;align-items:center;background:#111;border:1px solid #444;border-radius:999px;padding:5px 6px;box-shadow:0 6px 24px rgba(0,0,0,.45)}"
    + ".pv-toolbar button{border:0;background:#222;color:#fafafa;border-radius:999px;padding:7px 11px;font-size:13px;cursor:pointer;white-space:nowrap}"
    + ".pv-toolbar button:active{opacity:.7}"
    + ".pv-toolbar label{display:flex;align-items:center;padding:0 2px}"
    + ".pv-toolbar input[type=color]{width:30px;height:30px;padding:2px;border:1px solid #444;border-radius:50%;background:#222;cursor:pointer}"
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
    + ".pv-pop input[type=text],.pv-pop select{width:100%;background:#0a0a0a;border:1px solid #333;color:#fafafa;border-radius:8px;padding:9px 10px;font-size:14px;outline:none}"
    + ".pv-pop input[type=color]{width:100%;height:36px;padding:3px;background:#0a0a0a;border:1px solid #333;border-radius:8px;cursor:pointer}";
  document.head.appendChild(style);
  if (document.body) document.body.classList.add("cv-editing");

  var selected = null;
  var lastSettings = null;
  var editingEl = null;
  var toolbar = null;
  var paletteMenu = null;
  var gearPop = null;

  function tell(msg) { try { parent.postMessage(msg, location.origin); } catch (e) { /* no parent */ } }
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
  function targetOf(el) {
    if (!el) return null;
    if (el.hasAttribute("data-canvas-el")) return { kind: "canvas", id: el.getAttribute("data-canvas-el") };
    if (el.hasAttribute("data-block-id")) return { kind: "block", id: el.getAttribute("data-block-id") };
    var c = el.getAttribute("data-control");
    if (c) return { kind: "control", id: c };
    return null;
  }
  function select(el) {
    if (selected) selected.classList.remove("ctl-selected");
    selected = el || null;
    if (selected) selected.classList.add("ctl-selected");
    addCanvasUI(selected);
    var t = targetOf(selected);
    tell({ type: "takumi-select", control: t && t.kind === "control" ? t.id : (t ? t.kind === "canvas" ? "free-canvas" : "custom-block" : null), blockId: t && t.kind === "block" ? t.id : null, elId: t && t.kind === "canvas" ? t.id : null });
    if (selected) showToolbar(); else hideToolbar();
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
  function nudgeOf(control) {
    if (lastSettings && lastSettings.styles && lastSettings.styles[control] && lastSettings.styles[control].nudge) {
      var n = lastSettings.styles[control].nudge;
      return { x: +n.x || 0, y: +n.y || 0 };
    }
    return { x: 0, y: 0 };
  }

  /* ---- floating toolbar ---- */
  function rgbToHex(rgb) {
    var m = /rgba?\((\d+),\s*(\d+),\s*(\d+)/.exec(rgb || "");
    if (!m) return "#000000";
    function h(n) { var s = (+n).toString(16); return s.length < 2 ? "0" + s : s; }
    return "#" + h(m[1]) + h(m[2]) + h(m[3]);
  }
  function hideToolbar() { if (toolbar) { toolbar.remove(); toolbar = null; } }
  function positionToolbar(el) {
    if (!toolbar) return;
    toolbar.style.visibility = "hidden";
    var w = toolbar.offsetWidth || 220, h = toolbar.offsetHeight || 40;
    var r = el.getBoundingClientRect();
    var left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left));
    var top = r.top - h - 8;
    if (top < 8) top = Math.min(window.innerHeight - h - 8, r.bottom + 8);
    toolbar.style.left = left + "px";
    toolbar.style.top = Math.max(8, top) + "px";
    toolbar.style.visibility = "";
  }
  function showToolbar() {
    hideToolbar();
    if (!selected) return;
    var t = targetOf(selected);
    if (!t) return;
    var el = selected;
    toolbar = document.createElement("div");
    toolbar.className = "pv-ui pv-toolbar";
    var html = "";
    if (t.kind !== "canvas") {
      html += '<button type="button" data-tb="smaller">A-</button><button type="button" data-tb="bigger">A+</button>';
      html += '<label><input type="color" data-tb-color value="' + rgbToHex(window.getComputedStyle(el).color) + '"></label>';
      html += '<button type="button" data-tb="align">对齐</button>';
    }
    if (t.kind === "control") html += '<button type="button" data-tb="hide">隐藏</button>';
    else html += '<button type="button" data-tb="del">删除</button>';
    html += '<button type="button" data-tb="more">更多</button>';
    toolbar.innerHTML = html;
    document.body.appendChild(toolbar);
    positionToolbar(el);
    toolbar.querySelectorAll("[data-tb]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var act = btn.getAttribute("data-tb");
        if (act === "more") { tell({ type: "takumi-open-panel", target: t }); return; }
        if (act === "del") { tell({ type: "takumi-del", kind: t.kind, id: t.id }); return; }
        if (act === "hide") { tell({ type: "takumi-style", target: t, patch: { visible: false } }); hideToolbar(); return; }
        if (act === "align") {
          var cur = (window.getComputedStyle(el).textAlign || "left").toLowerCase();
          var next = cur === "center" ? "right" : cur === "right" ? "left" : "center";
          el.style.textAlign = next;
          tell({ type: "takumi-style", target: t, patch: { align: next } });
          return;
        }
        if (act === "smaller" || act === "bigger") {
          var size = parseFloat(window.getComputedStyle(el).fontSize) || 16;
          var ns = Math.max(10, Math.round(size + (act === "bigger" ? 2 : -2)));
          el.style.fontSize = ns + "px";
          tell({ type: "takumi-style", target: t, patch: { fontSize: ns } });
          positionToolbar(el);
        }
      });
    });
    var colorInput = toolbar.querySelector("[data-tb-color]");
    if (colorInput) {
      colorInput.addEventListener("input", function () { el.style.color = colorInput.value; });
      colorInput.addEventListener("change", function () { tell({ type: "takumi-style", target: t, patch: { color: colorInput.value } }); });
    }
  }
  window.addEventListener("scroll", hideToolbar, true);
  window.addEventListener("resize", hideToolbar);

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
        '<label>页脚文字</label><input type="text" data-g="footerText" value="' + ((st.footerText || "").replace(/"/g, "&quot;")) + '">';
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

  /* ---- dragging: canvas elements move/resize, any other control nudges ---- */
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
    if (e.target.closest(".pv-ui")) return;
    var del = e.target.closest("[data-cv-del]");
    var el = e.target.closest("[data-canvas-el]");
    if (del && el) {
      e.preventDefault();
      e.stopPropagation();
      tell({ type: "takumi-canvas-del", id: el.getAttribute("data-canvas-el") });
      return;
    }
    if (el) {
      select(el);
      var handle = e.target.closest("[data-cv-resize]");
      drag = {
        mode: handle ? "canvas-resize" : "canvas-move",
        id: el.getAttribute("data-canvas-el"),
        kind: el.getAttribute("data-kind") || "",
        sx: e.clientX, sy: e.clientY,
        ox: parseFloat(el.style.left) || 0,
        oy: parseFloat(el.style.top) || 0,
        ow: parseFloat(el.style.width) || el.offsetWidth || 100,
        oh: parseFloat(el.style.height) || el.offsetHeight || 60,
        s: canvasScale(),
        moved: false,
        el: el
      };
      e.preventDefault();
      return;
    }
    var ctl = e.target.closest("[data-control]");
    if (ctl && !ctl.hasAttribute("data-block-id")) {
      select(ctl);
      var n0 = nudgeOf(ctl.getAttribute("data-control"));
      drag = {
        mode: "nudge",
        control: ctl.getAttribute("data-control"),
        sx: e.clientX, sy: e.clientY,
        ox: n0.x, oy: n0.y,
        moved: false,
        el: ctl
      };
      e.preventDefault();
    }
  }, true);
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (e.cancelable) e.preventDefault();
    var dx, dy;
    if (drag.mode === "nudge") {
      dx = e.clientX - drag.sx;
      dy = e.clientY - drag.sy;
      if (!drag.moved && Math.abs(dx) + Math.abs(dy) <= 4) return;
      drag.moved = true;
      document.body.classList.add("pv-dragging");
      hideToolbar();
      drag.el.style.transform = "translate(" + (drag.ox + dx) + "px," + (drag.oy + dy) + "px)";
      return;
    }
    dx = (e.clientX - drag.sx) / drag.s;
    dy = (e.clientY - drag.sy) / drag.s;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) <= 2) return;
    drag.moved = true;
    document.body.classList.add("pv-dragging");
    hideToolbar();
    if (drag.mode === "canvas-move") {
      drag.el.style.left = Math.max(0, snap(drag.ox + dx)) + "px";
      drag.el.style.top = Math.max(0, snap(drag.oy + dy)) + "px";
    } else {
      drag.el.style.width = Math.max(40, Math.min(CANVAS_W, snap(drag.ow + dx))) + "px";
      if (drag.kind === "shape") drag.el.style.height = Math.max(20, snap(drag.oh + dy)) + "px";
    }
  });
  document.addEventListener("pointerup", function () {
    if (!drag) return;
    document.body.classList.remove("pv-dragging");
    if (drag.moved) {
      if (drag.mode === "nudge") {
        var m = /translate\((-?\d+)px,\s*(-?\d+)px\)/.exec(drag.el.style.transform || "");
        if (m) tell({ type: "takumi-nudge", control: drag.control, x: +m[1], y: +m[2] });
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
    hideToolbar();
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
    var el = e.target && e.target.closest ? e.target.closest("[data-control]") : null;
    if (el) {
      e.preventDefault();
      e.stopPropagation();
      select(el);
      return;
    }
    select(null);
  }, true);

  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin) return;
    var d = e.data || {};
    if (d.type === "takumi-settings") {
      applySettings(d.settings);
      var sel = null;
      if (d.select === "free-canvas" && d.elId) sel = document.querySelector('[data-canvas-el="' + d.elId + '"]');
      else if (d.select === "custom-block" && d.blockId) sel = document.querySelector('[data-block-id="' + d.blockId + '"]');
      else if (d.select) sel = document.querySelector('[data-control="' + d.select + '"]');
      if (sel) select(sel); else { select(null); }
    }
    if (d.type === "takumi-highlight") {
      var target = null;
      if (d.elId) target = document.querySelector('[data-canvas-el="' + d.elId + '"]');
      else if (d.blockId) target = document.querySelector('[data-block-id="' + d.blockId + '"]');
      else if (d.control) target = document.querySelector('[data-control="' + d.control + '"]');
      if (target) { select(target); target.scrollIntoView({ block: "center" }); }
    }
  });

  var observer = new MutationObserver(function () { keepEditParam(); });
  if (document.body) observer.observe(document.body, { childList: true, subtree: true });

  buildChrome();
  window.addEventListener("resize", updateUiScale);
  window.addEventListener("load", function () { updateUiScale(); setTimeout(function () { tell({ type: "takumi-ready" }); }, 400); });
  updateUiScale();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { tell({ type: "takumi-ready" }); });
  } else {
    tell({ type: "takumi-ready" });
  }
})();
