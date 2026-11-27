/* Visual-editor preview helper. Only active when the page is opened
   with ?edit=1 inside the admin console: click any [data-control]
   element to select it in the admin panel, re-render from the
   settings the admin sends, and drag free-canvas elements to any
   pixel position. Does nothing on the public site. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  if (qs.get("edit") !== "1") return;

  var CANVAS_W = 840;

  var style = document.createElement("style");
  style.textContent = "[data-control]{cursor:pointer}[data-control]:hover{outline:2px dashed #f59e0b;outline-offset:3px}[data-control].ctl-selected{outline:2px solid #f59e0b;outline-offset:3px}"
    + "#freeCanvasLayer{pointer-events:none}.canvas-el{pointer-events:auto;touch-action:none}"
    + "body.cv-editing #freeCanvasLayer{background-image:linear-gradient(to right,rgba(128,128,128,.18) 1px,transparent 1px),linear-gradient(to bottom,rgba(128,128,128,.18) 1px,transparent 1px);background-size:20px 20px}"
    + ".cv-ui{position:absolute;z-index:20;display:flex;align-items:center;justify-content:center}"
    + ".cv-del{top:calc(-12px * var(--cv-ui,1));right:calc(-12px * var(--cv-ui,1));width:calc(24px * var(--cv-ui,1));height:calc(24px * var(--cv-ui,1));border-radius:50%;border:0;background:#f59e0b;color:#111;font-size:calc(16px * var(--cv-ui,1));line-height:1;cursor:pointer;padding:0}"
    + ".cv-resize{right:calc(-7px * var(--cv-ui,1));bottom:calc(-7px * var(--cv-ui,1));width:calc(18px * var(--cv-ui,1));height:calc(18px * var(--cv-ui,1));background:#f59e0b;cursor:nwse-resize;border-radius:3px}";
  document.head.appendChild(style);
  if (document.body) document.body.classList.add("cv-editing");

  var selected = null;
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
  function select(el) {
    if (selected) selected.classList.remove("ctl-selected");
    selected = el || null;
    if (selected) selected.classList.add("ctl-selected");
    addCanvasUI(selected);
    tell({ type: "takumi-select", control: selected ? selected.getAttribute("data-control") : null, blockId: selected ? selected.getAttribute("data-block-id") : null, elId: selected ? selected.getAttribute("data-canvas-el") : null });
  }
  function applySettings(s) {
    if (!window.__takumi) return;
    window.__takumi.render(window.__takumi.merge(window.__takumi.DEFAULTS, s || {}));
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

  /* ---- free-canvas dragging ---- */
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
    if (!e.target || !e.target.closest) return;
    var del = e.target.closest("[data-cv-del]");
    var el = e.target.closest("[data-canvas-el]");
    if (del && el) {
      e.preventDefault();
      e.stopPropagation();
      tell({ type: "takumi-canvas-del", id: el.getAttribute("data-canvas-el") });
      return;
    }
    if (!el) return;
    select(el);
    var handle = e.target.closest("[data-cv-resize]");
    drag = {
      id: el.getAttribute("data-canvas-el"),
      kind: el.getAttribute("data-kind") || "",
      mode: handle ? "resize" : "move",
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
  }, true);
  document.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var dx = (e.clientX - drag.sx) / drag.s;
    var dy = (e.clientY - drag.sy) / drag.s;
    if (!drag.moved && Math.abs(dx) + Math.abs(dy) <= 2) return;
    drag.moved = true;
    if (drag.mode === "move") {
      drag.el.style.left = Math.max(0, snap(drag.ox + dx)) + "px";
      drag.el.style.top = Math.max(0, snap(drag.oy + dy)) + "px";
    } else {
      drag.el.style.width = Math.max(40, Math.min(CANVAS_W, snap(drag.ow + dx))) + "px";
      if (drag.kind === "shape") drag.el.style.height = Math.max(20, snap(drag.oh + dy)) + "px";
    }
  });
  document.addEventListener("pointerup", function () {
    if (!drag) return;
    if (drag.moved) {
      tell({
        type: "takumi-canvas-move",
        id: drag.id,
        x: parseFloat(drag.el.style.left) || 0,
        y: parseFloat(drag.el.style.top) || 0,
        w: parseFloat(drag.el.style.width) || 0,
        h: drag.kind === "shape" ? (parseFloat(drag.el.style.height) || 0) : undefined
      });
    }
    drag = null;
  });

  document.addEventListener("click", function (e) {
    if (e.target && e.target.closest && e.target.closest("[data-cv-del]")) return;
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
      if (sel) select(sel);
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
  observer.observe(document.body, { childList: true, subtree: true });

  window.addEventListener("resize", updateUiScale);
  window.addEventListener("load", function () { updateUiScale(); setTimeout(function () { tell({ type: "takumi-ready" }); }, 400); });
  updateUiScale();

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { tell({ type: "takumi-ready" }); });
  } else {
    tell({ type: "takumi-ready" });
  }
})();
