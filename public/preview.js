/* Visual-editor preview helper. Only active when the page is opened
   with ?edit=1 inside the admin console: click any [data-control]
   element to select it in the admin panel, and re-render from the
   settings the admin sends. Does nothing on the public site. */
(function () {
  "use strict";
  var qs = new URLSearchParams(location.search);
  if (qs.get("edit") !== "1") return;

  var style = document.createElement("style");
  style.textContent = "[data-control]{cursor:pointer}[data-control]:hover{outline:2px dashed #f59e0b;outline-offset:3px}[data-control].ctl-selected{outline:2px solid #f59e0b;outline-offset:3px}";
  document.head.appendChild(style);

  var selected = null;
  function tell(msg) { try { parent.postMessage(msg, location.origin); } catch (e) { /* no parent */ } }
  function select(el) {
    if (selected) selected.classList.remove("ctl-selected");
    selected = el || null;
    if (selected) selected.classList.add("ctl-selected");
    tell({ type: "takumi-select", control: selected ? selected.getAttribute("data-control") : null, blockId: selected ? selected.getAttribute("data-block-id") : null });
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

  document.addEventListener("click", function (e) {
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
      if (d.select === "custom-block" && d.blockId) sel = document.querySelector('[data-block-id="' + d.blockId + '"]');
      else if (d.select) sel = document.querySelector('[data-control="' + d.select + '"]');
      if (sel) select(sel);
    }
    if (d.type === "takumi-highlight") {
      var target = null;
      if (d.blockId) target = document.querySelector('[data-block-id="' + d.blockId + '"]');
      else if (d.control) target = document.querySelector('[data-control="' + d.control + '"]');
      if (target) { select(target); target.scrollIntoView({ block: "center" }); }
    }
  });

  var observer = new MutationObserver(function () { keepEditParam(); });
  observer.observe(document.body, { childList: true, subtree: true });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () { tell({ type: "takumi-ready" }); });
  } else {
    tell({ type: "takumi-ready" });
  }
  /* The renderer fetches settings asynchronously; re-announce once the
     page has rendered so the parent can push the draft settings. */
  window.addEventListener("load", function () { setTimeout(function () { tell({ type: "takumi-ready" }); }, 400); });
})();
