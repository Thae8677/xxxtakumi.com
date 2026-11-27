/* Admin: one visual editor. Click anything in the preview to edit it
   on the right; saving writes /site.json back to the GitHub repo
   through the Worker API. The password is kept only in sessionStorage. */
(function () {
  "use strict";
  var settings = null;
  var password = sessionStorage.getItem("admin_pw") || "";
  var styleDevice = "desktop";
  var previewDevice = "desktop"; /* desktop | mobile: card edits go to that width only */
  var sel = null; /* {type:'control',id} | {type:'block',id} | {type:'canvas',id} | {type:'item',kind,index,id} | null */
  var openSections = { controls: true };

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  var PALETTE_SWATCHES = ["#000000", "#1c1c1e", "#262626", "#525252", "#737373", "#a3a3a3", "#d4d4d4", "#f5f5f5", "#ffffff", "#ef4444", "#f97316", "#f59e0b", "#eab308", "#22c55e", "#14b8a6", "#3b82f6", "#8b5cf6", "#ec4899"];
  function normHex(v) { v = String(v == null ? "" : v).trim(); if (!v) return ""; if (v.charAt(0) !== "#") v = "#" + v; if (/^#[0-9a-fA-F]{3}$/.test(v)) v = "#" + v[1] + v[1] + v[2] + v[2] + v[3] + v[3]; return /^#[0-9a-fA-F]{6}$/.test(v) ? v.toLowerCase() : ""; }
  function paletteRecents() { try { return JSON.parse(localStorage.getItem("takumi-palette-recents") || "[]") || []; } catch (e) { return []; } }
  function paletteRemember(c) { try { var r = paletteRecents().filter(function (x) { return x !== c; }); r.unshift(c); localStorage.setItem("takumi-palette-recents", JSON.stringify(r.slice(0, 8))); } catch (e) {} }
  function paletteHtmlAdmin(value, key, hexId) {
    var v = normHex(value) || "#fafafa";
    var rec = paletteRecents();
    function sw(c) { var n = normHex(c) || c; return '<button type="button" class="ap-sw" data-c="' + n + '" style="background:' + n + '" title="' + n + '"' + (n === v ? ' data-on="1"' : "") + "></button>"; }
    return '<div class="ap-palette" data-apalette="' + key + '"><div class="ap-swatches">' + PALETTE_SWATCHES.map(sw).join("") + (rec.length ? '<span class="ap-sep"></span>' + rec.map(sw).join("") : "") + '</div><div class="ap-custom"><input type="text" class="ap-hex"' + (hexId ? ' id="' + hexId + '"' : "") + ' value="' + esc(v) + '" placeholder="#000000" spellcheck="false"><input type="color" class="ap-picker" value="' + v + '" title="自定义取色"></div></div>';
  }
  function num(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }
  function field(label, inner) {
    return '<div class="field"><label>' + esc(label) + "</label>" + inner + "</div>";
  }
  function textInput(value, attrs) {
    return '<input type="text" value="' + esc(value || "") + '" ' + (attrs || "") + ">";
  }
  function moveButtons(list, i) {
    return '<button type="button" class="btn ghost small" data-act="up" data-i="' + i + '" ' + (i === 0 ? "disabled" : "") + '>上移</button>' +
      '<button type="button" class="btn ghost small" data-act="down" data-i="' + i + '" ' + (i === list.length - 1 ? "disabled" : "") + '>下移</button>' +
      '<button type="button" class="btn danger small" data-act="del" data-i="' + i + '">删除</button>';
  }
  function bindListTools(container, list, rerender) {
    container.querySelectorAll("[data-act]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var i = parseInt(btn.getAttribute("data-i"), 10);
        var act = btn.getAttribute("data-act");
        if (act === "up" && i > 0) { var t = list[i - 1]; list[i - 1] = list[i]; list[i] = t; }
        if (act === "down" && i < list.length - 1) { var u = list[i + 1]; list[i + 1] = list[i]; list[i] = u; }
        if (act === "del") { if (confirm("确定删除这一项吗？保存后生效。")) list.splice(i, 1); else return; }
        rerender();
      });
    });
  }
  function selOpts(opts, current, inheritLabel) {
    var html = "";
    if (inheritLabel) html += '<option value=""' + ((current === "" || current === undefined) ? " selected" : "") + ">" + inheritLabel + "</option>";
    opts.forEach(function (o) {
      html += '<option value="' + o[0] + '"' + (current === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
    });
    return html;
  }
  function setPath(path, value) {
    var parts = path.split(".");
    var obj = settings;
    for (var i = 0; i < parts.length - 1; i++) obj = obj[parts[i]] = obj[parts[i]] || {};
    obj[parts[parts.length - 1]] = value;
  }

  function processImage(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error("没有文件"));
      if (file.size > 8 * 1024 * 1024) return reject(new Error("图片超过 8MB，换张小一点的"));
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var max = 1200, w = img.width, h = img.height;
          var scale = Math.min(1, max / Math.max(w, h));
          var canvas = document.createElement("canvas");
          canvas.width = Math.round(w * scale);
          canvas.height = Math.round(h * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          var url = canvas.toDataURL("image/jpeg", 0.82);
          if (url.length > 900000) return reject(new Error("压完还是太大，换张小一点的图片"));
          resolve(url);
        };
        img.onerror = function () { reject(new Error("读不出这张图片")); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error("读文件失败")); };
      reader.readAsDataURL(file);
    });
  }

  var CONTROLS = [
    { id: "domain", label: "顶部域名", order: true },
    { id: "nav", label: "导航栏", order: true },
    { id: "search-btn", label: "搜索按钮" },
    { id: "hero-avatar", label: "头像", position: true },
    { id: "hero-caption", label: "头像小字" },
    { id: "hero-title", label: "大标题", order: true },
    { id: "hero-intro", label: "介绍文字", order: true },
    { id: "hero-links", label: "链接行", order: true },
    { id: "hub-title", label: "分享标题", order: true },
    { id: "hub-entry", label: "分享入口", entryOrder: true },
    { id: "section-title", label: "页面标题", order: true },
    { id: "section-text", label: "页面正文", order: true },
    { id: "footer", label: "页脚", order: true }
  ];
  var FONT_OPTS = [["system", "系统默认"], ["serif", "衬线（宋体）"], ["sans", "无衬线（黑体）"], ["mono", "等宽"], ["kaiti", "楷体"], ["fangsong", "仿宋"], ["yuanti", "幼圆"], ["lishu", "隶书"], ["noto-serif", "思源宋体"], ["noto-sans", "思源黑体"], ["dengxian", "等线"]];
  var BLOCK_KINDS = [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["divider", "分隔线"]];
  var CANVAS_KINDS = [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["shape", "色块"], ["divider", "分隔线"]];
  function kindLabel(kinds, kind) {
    var found = kinds.filter(function (k) { return k[0] === kind; })[0];
    return found ? found[1] : kind;
  }
  function canvasElements() { settings.canvas = settings.canvas || {}; settings.canvas.elements = settings.canvas.elements || []; return settings.canvas.elements; }

  /* ---- preview bridge ---- */
  function pushSettingsToPreview() {
    var frame = $("#previewFrame");
    if (!frame || !frame.contentWindow || !settings) return;
    var selectName = null, blockId = null, elId = null, itemDesc = null;
    if (sel) {
      if (sel.type === "canvas") { selectName = "free-canvas"; elId = sel.id; }
      else if (sel.type === "block") { selectName = "custom-block"; blockId = sel.id; }
      else if (sel.type === "item") { itemDesc = { kind: sel.kind, index: sel.index, id: sel.id }; }
      else selectName = sel.id;
    }
    frame.contentWindow.postMessage({ type: "takumi-settings", settings: settings, select: selectName, blockId: blockId, elId: elId, item: itemDesc, device: previewDevice }, location.origin);
  }
  function highlightInPreview(msg) {
    var frame = $("#previewFrame");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage(Object.assign({ type: "takumi-highlight" }, msg), location.origin);
  }
  function findBlock(id) {
    var found = null, idx = -1;
    (settings.blocks || []).forEach(function (b, i) { if (b.id === id) { found = b; idx = i; } });
    return found ? { item: found, index: idx } : null;
  }
  function findCanvasEl(id) {
    var found = null, idx = -1;
    canvasElements().forEach(function (el, i) { if (el.id === id) { found = el; idx = i; } });
    return found ? { item: found, index: idx } : null;
  }
  function clearSel() { sel = null; renderPanel(); pushSettingsToPreview(); }
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !settings) return;
    var d = e.data || {};
    if (d.type === "takumi-ready") pushSettingsToPreview();
    if (d.type === "takumi-select") {
      var tg = d.target || null;
      if (tg && tg.kind === "canvas") sel = { type: "canvas", id: tg.id };
      else if (tg && tg.kind === "block") sel = { type: "block", id: tg.id };
      else if (tg && tg.kind === "control") sel = { type: "control", id: tg.id };
      else if (tg) sel = { type: "item", kind: tg.kind, index: tg.index, id: tg.id };
      else if (d.elId) sel = { type: "canvas", id: d.elId };
      else if (d.blockId) sel = { type: "block", id: d.blockId };
      else if (d.control) sel = { type: "control", id: d.control };
      else sel = null;
      renderPanel();
    }
    if (d.type === "takumi-canvas-move") {
      canvasElements().forEach(function (el) {
        if (el.id === d.id) { el.x = d.x; el.y = d.y; if (d.w) el.w = d.w; if (d.h !== undefined) el.h = d.h; }
      });
      pushSettingsToPreview();
      if (sel && sel.type === "canvas" && sel.id === d.id) renderPanel();
    }
    if (d.type === "takumi-canvas-del") {
      var list = canvasElements();
      var idx = -1;
      list.forEach(function (el, i) { if (el.id === d.id) idx = i; });
      if (idx > -1 && confirm("确定删除画布上这个东西吗？保存后生效。")) {
        list.splice(idx, 1);
        if (sel && sel.type === "canvas" && sel.id === d.id) sel = null;
        renderPanel(); pushSettingsToPreview();
      }
    }
    if (d.type === "takumi-nudge") {
      var nBase = settings.styles[d.control] = settings.styles[d.control] || {};
      var nst = d.device === "mobile" ? (nBase.mobile = nBase.mobile || {}) : nBase;
      if (d.x === 0 && d.y === 0) delete nst.nudge;
      else nst.nudge = { x: d.x, y: d.y };
      pushSettingsToPreview();
    }
    if (d.type === "takumi-text") {
      var TEXT_PATHS = { domain: "domain", "hero-title": "hero.title", "hero-intro": "hero.intro", "hero-caption": "hero.avatarCaption", "hub-title": "hubTitle", footer: "theme.footerText", "section-title": "pages.about.title", "section-text": "pages.about.text" };
      if (TEXT_PATHS[d.control]) { setPath(TEXT_PATHS[d.control], d.text); pushSettingsToPreview(); }
    }
    if (d.type === "takumi-style") {
      var tg = d.target || {};
      var patch = d.patch || {};
      var dest = null;
      if (tg.kind === "control") {
        var sBase = settings.styles[tg.id] = settings.styles[tg.id] || {};
        dest = d.device === "mobile" ? (sBase.mobile = sBase.mobile || {}) : sBase;
      }
      else if (tg.kind === "block") { var bf = findBlock(tg.id); if (bf) dest = d.device === "mobile" ? (bf.item.mobile = bf.item.mobile || {}) : bf.item; }
      else if (tg.kind === "canvas") { var cf = findCanvasEl(tg.id); if (cf) dest = cf.item; }
      if (dest) Object.keys(patch).forEach(function (k) { if (patch[k] === null) delete dest[k]; else dest[k] = patch[k]; });
      pushSettingsToPreview();
    }
    if (d.type === "takumi-lock") {
      var lt = d.target || {};
      var ldest = null;
      if (lt.kind === "control") {
        var lBase = settings.styles[lt.id] = settings.styles[lt.id] || {};
        ldest = d.device === "mobile" ? (lBase.mobile = lBase.mobile || {}) : lBase;
      } else if (lt.kind === "block") { var lbf = findBlock(lt.id); if (lbf) ldest = d.device === "mobile" ? (lbf.item.mobile = lbf.item.mobile || {}) : lbf.item; }
      if (ldest) {
        if (d.locked) { ldest.locked = true; if (d.lockPos) ldest.lockPos = d.lockPos; delete ldest.nudge; }
        else if (d.device === "mobile") { ldest.locked = false; delete ldest.lockPos; }
        else { delete ldest.locked; delete ldest.lockPos; }
      }
      pushSettingsToPreview();
    }
    if (d.type === "takumi-align-peers") {
      var pt = d.target || {};
      var list = null, selfIdx = -1;
      if (pt.kind === "nav-item") { list = settings.nav; selfIdx = pt.index; }
      else if (pt.kind === "hero-link") { list = (settings.hero || {}).links; selfIdx = pt.index; }
      else if (pt.kind === "contact") { list = settings.contacts; selfIdx = pt.index; }
      else if (pt.kind === "hub-entry") { list = settings.hub; selfIdx = list.findIndex(function (e) { return e.id === pt.id; }); }
      else if (pt.kind === "block") { list = settings.blocks; selfIdx = list.findIndex(function (b) { return b.id === pt.id; }); }
      if (list && selfIdx >= 0 && list.length > 1) {
        var KEYS = ["fontSize", "color", "align", "fontFamily", "nudge"];
        var mobilePeer = d.device === "mobile";
        function peerVal(peer, k) { return (mobilePeer && peer.mobile && peer.mobile[k] !== undefined) ? peer.mobile[k] : peer[k]; }
        var peer = null;
        for (var pi = 0; pi < list.length; pi++) {
          if (pi === selfIdx) continue;
          if (pt.kind === "block" && list[pi].kind !== list[selfIdx].kind) continue;
          var hasAny = KEYS.some(function (k) { return peerVal(list[pi], k) !== undefined; });
          if (hasAny) { peer = list[pi]; break; }
        }
        var selfItem = list[selfIdx];
        if (peer && selfItem) {
          var pDest = d.device === "mobile" ? (selfItem.mobile = selfItem.mobile || {}) : selfItem;
          KEYS.forEach(function (k) {
            var v = peerVal(peer, k);
            if (v !== undefined) pDest[k] = (v && typeof v === "object") ? JSON.parse(JSON.stringify(v)) : v;
          });
          pushSettingsToPreview();
        }
      }
    }
    if (d.type === "takumi-del") {
      if (d.kind === "block") {
        var bl = settings.blocks || [];
        var bi = -1; bl.forEach(function (b, i) { if (b.id === d.id) bi = i; });
        if (bi > -1 && confirm("确定删除这个控件吗？保存后生效。")) { bl.splice(bi, 1); if (sel && sel.type === "block" && sel.id === d.id) sel = null; renderPanel(); pushSettingsToPreview(); }
      } else if (d.kind === "canvas") {
        var cl = canvasElements();
        var ci = -1; cl.forEach(function (el, i) { if (el.id === d.id) ci = i; });
        if (ci > -1 && confirm("确定删除画布上这个东西吗？保存后生效。")) { cl.splice(ci, 1); if (sel && sel.type === "canvas" && sel.id === d.id) sel = null; renderPanel(); pushSettingsToPreview(); }
      }
    }
    if (d.type === "takumi-add") {
      if (d.where === "block") {
        var nb = newBlock(d.kind);
        settings.blocks = settings.blocks || [];
        settings.blocks.push(nb);
        sel = { type: "block", id: nb.id };
      } else {
        var alist = canvasElements();
        var maxY = 20;
        alist.forEach(function (el) { maxY = Math.max(maxY, (el.y || 0) + 160); });
        var ne = newCanvasEl(d.kind, maxY);
        alist.push(ne);
        sel = { type: "canvas", id: ne.id };
      }
      renderPanel(); pushSettingsToPreview();
    }
    if (d.type === "takumi-item") {
      var it = d.item || {};
      var obj = null;
      if (it.kind === "nav-item") obj = (settings.nav || [])[it.index];
      else if (it.kind === "hero-link") obj = ((settings.hero || {}).links || [])[it.index];
      else if (it.kind === "contact") obj = (settings.contacts || [])[it.index];
      else if (it.kind === "hub-entry") { (settings.hub || []).forEach(function (e) { if (e.id === it.id) obj = e; }); }
      if (obj) {
        var iPatch = d.patch || {};
        var STYLE_KEYS = { fontSize: 1, color: 1, align: 1, nudge: 1, visible: 1 };
        Object.keys(iPatch).forEach(function (k) {
          var iDest = (d.device === "mobile" && STYLE_KEYS[k]) ? (obj.mobile = obj.mobile || {}) : obj;
          if (k === "nudge" && iPatch[k] && iPatch[k].x === 0 && iPatch[k].y === 0) delete iDest.nudge;
          else iDest[k] = iPatch[k];
        });
      }
      pushSettingsToPreview();
    }
    if (d.type === "takumi-divider") {
      settings.theme = settings.theme || {};
      var fd = settings.theme.footerDivider = settings.theme.footerDivider || {};
      var dp = d.patch || {};
      Object.keys(dp).forEach(function (k) { fd[k] = dp[k]; });
      pushSettingsToPreview();
    }
    if (d.type === "takumi-avatar") {
      settings.hero = settings.hero || {};
      settings.hero.avatar = d.src;
      pushSettingsToPreview();
    }
    if (d.type === "takumi-open-panel") {
      var ot = d.target || {};
      if (ot.kind === "canvas") sel = { type: "canvas", id: ot.id };
      else if (ot.kind === "block") sel = { type: "block", id: ot.id };
      else if (ot.kind === "control") sel = { type: "control", id: ot.id };
      else if (ot.kind) sel = { type: "item", kind: ot.kind, index: ot.index, id: ot.id };
      openDrawer();
    }
    if (d.type === "takumi-theme") {
      settings.theme = settings.theme || {};
      settings.theme[d.key] = d.value;
      pushSettingsToPreview();
    }
  });

  /* ---- per-control style fields (desktop / mobile) ---- */
  function styleFieldsHtml(cfg, st, m, mobile) {
    var target = mobile ? m : st;
    var html = "";
    html += field("大小", '<input type="number" min="10" max="400" placeholder="默认" value="' + esc(target.fontSize || "") + '" data-sid="' + cfg.id + '" data-k="fontSize">');
    html += field("字体", '<select data-sid="' + cfg.id + '" data-k="fontFamily">' + selOpts(FONT_OPTS, target.fontFamily || "", mobile ? "跟电脑端一样" : null) + "</select>");
    html += mobile
      ? field("字体颜色", paletteHtmlAdmin(m.color || st.color || "#fafafa", "style:" + cfg.id) + '<label class="inline-check"><input type="checkbox" data-sid="' + cfg.id + '" data-k="colorSame" ' + (m.color ? "" : "checked") + '> 跟电脑端一样</label>')
      : field("字体颜色", paletteHtmlAdmin(st.color || "#fafafa", "style:" + cfg.id));
    html += field("对齐", '<select data-sid="' + cfg.id + '" data-k="align">' + selOpts([["left", "居左"], ["center", "居中"], ["right", "居右"]], target.align || "", mobile ? "跟电脑端一样" : "默认") + "</select>");
    if (cfg.order) html += field("顺序", '<input type="number" min="0" max="20" placeholder="默认" value="' + esc(target.order === undefined ? "" : target.order) + '" data-sid="' + cfg.id + '" data-k="order">');
    if (cfg.position) html += field("头像位置", '<select data-sid="' + cfg.id + '" data-k="position">' + selOpts([["left", "在左边"], ["right", "在右边"], ["top", "在上面"]], target.position || "", mobile ? "跟电脑端一样" : "默认（左边）") + "</select>");
    if (cfg.entryOrder) html += '<div><p class="hint" style="margin:0">顺序在下面的分享入口列表里用上移 / 下移调。</p></div>';
    if (st.locked || (st.mobile && st.mobile.locked)) html += '<p class="hint">已锁定位置，在画布卡片里拖动或解锁。</p>';
    return html;
  }
  function deleteButtonHtml(cfg, st, m, mobile) {
    var hiddenHere = mobile ? (m.visible === false) : (st.visible === false);
    if (!mobile) return '<button type="button" class="btn ' + (hiddenHere ? "ghost" : "danger") + ' small" data-del="' + cfg.id + '">' + (hiddenHere ? "恢复这个控件" : "删除这个控件") + "</button>";
    if (st.visible !== false) return '<button type="button" class="btn ' + (hiddenHere ? "ghost" : "danger") + ' small" data-del="' + cfg.id + '">' + (hiddenHere ? "恢复手机端显示" : "在手机端隐藏") + "</button>";
    return '<span class="hint">已在电脑端删除，先到电脑端恢复。</span>';
  }
  function bindStyleFields(box, onEdit) {
    box.querySelectorAll("[data-sid]").forEach(function (input) {
      function apply() {
        var id = input.getAttribute("data-sid");
        var k = input.getAttribute("data-k");
        var mobile = styleDevice === "mobile";
        var st = settings.styles[id] = settings.styles[id] || {};
        var t = mobile ? (st.mobile = st.mobile || {}) : st;
        if (k === "fontSize" || k === "order") {
          var v = num(input.value, 0);
          if (v) t[k] = v; else delete t[k];
        } else if (k === "color") {
          if (mobile) {
            var same = input.closest(".field").querySelector('[data-k="colorSame"]');
            if (same && same.checked) return;
          }
          t.color = input.value;
        } else if (k === "colorSame") {
          var colorInput = input.closest(".field").querySelector('input[type="color"]');
          if (input.checked) delete t.color;
          else if (colorInput) t.color = colorInput.value;
          if (onEdit) onEdit(true);
          return;
        } else if (k === "fontFamily" || k === "align" || k === "position") {
          if (input.value === "") delete t[k]; else t[k] = input.value;
        }
        if (onEdit) onEdit(false);
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    box.querySelectorAll("[data-apalette]").forEach(function (pal) {
      var parts = pal.getAttribute("data-apalette").split(":");
      if (parts[0] !== "style") return;
      var pid = parts[1];
      function setC(c, commit) {
        var n = normHex(c); if (!n) return;
        var mobile = styleDevice === "mobile";
        var st = settings.styles[pid] = settings.styles[pid] || {};
        var t = mobile ? (st.mobile = st.mobile || {}) : st;
        if (mobile) { var same = pal.closest(".field").querySelector('[data-k="colorSame"]'); if (same && same.checked) return; }
        t.color = n;
        var hex = pal.querySelector(".ap-hex"); if (hex) hex.value = n;
        var pk = pal.querySelector(".ap-picker"); if (pk) pk.value = n;
        pal.querySelectorAll(".ap-sw").forEach(function (s) { if (s.getAttribute("data-c") === n) s.setAttribute("data-on", "1"); else s.removeAttribute("data-on"); });
        if (commit) paletteRemember(n);
        pushSettingsToPreview();
      }
      pal.addEventListener("click", function (ev) { var b = ev.target.closest(".ap-sw"); if (b) setC(b.getAttribute("data-c"), true); });
      var hx = pal.querySelector(".ap-hex"); if (hx) hx.addEventListener("change", function () { setC(hx.value, true); });
      var pk = pal.querySelector(".ap-picker"); if (pk) { pk.addEventListener("input", function () { setC(pk.value, false); }); pk.addEventListener("change", function () { setC(pk.value, true); }); }
    });
  }
  function bindDeleteButtons(box, rerender) {
    box.querySelectorAll("[data-del]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-del");
        var st = settings.styles[id] = settings.styles[id] || {};
        if (styleDevice === "mobile") {
          if (st.mobile && st.mobile.visible === false) delete st.mobile.visible;
          else { st.mobile = st.mobile || {}; st.mobile.visible = false; }
        } else {
          if (st.visible === false) delete st.visible; else st.visible = false;
        }
        rerender();
        pushSettingsToPreview();
      });
    });
  }

  /* ---- per-control content fields ---- */
  function miniListHtml(kind, list, urlKey) {
    var html = "";
    list.forEach(function (it, i) {
      html += '<div class="mini"><div class="row">' +
        field("名字", textInput(it.label, 'data-ml="' + kind + '" data-i="' + i + '" data-k="label"')) +
        field(kind === "links" ? "链接" : "地址", textInput(it[urlKey] || "", 'data-ml="' + kind + '" data-i="' + i + '" data-k="' + urlKey + '"')) +
        "</div>" +
        '<div class="tools">' + moveButtons(list, i) +
        '<label><input type="checkbox" data-ml="' + kind + '" data-i="' + i + '" data-k="visible" ' + (it.visible === false ? "" : "checked") + "> 显示</label></div></div>";
    });
    return html;
  }
  function miniListTarget(kind) {
    if (kind === "nav") return settings.nav;
    if (kind === "hub") return settings.hub;
    return settings.hero.links;
  }
  function bindMiniList(panel, kind) {
    var wrap = panel.querySelector('[data-mlist="' + kind + '"]') || panel;
    var list = miniListTarget(kind);
    wrap.querySelectorAll("[data-ml]").forEach(function (input) {
      function apply() {
        var it = list[parseInt(input.getAttribute("data-i"), 10)];
        var k = input.getAttribute("data-k");
        if (!it) return;
        if (k === "visible") it.visible = input.checked;
        else it[k] = input.value;
        pushSettingsToPreview();
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    bindListTools(wrap, list, function () { renderPanel(); pushSettingsToPreview(); });
  }
  function contactsHtml() {
    var list = settings.contacts || [];
    var html = "<h3>联系方式（显示在链接行后面）</h3><div data-mlist=\"contacts\">";
    list.forEach(function (c, i) {
      html += '<div class="mini"><div class="row">' +
        field("名称", textInput(c.label, 'data-co="' + i + '" data-k="label"')) +
        field("链接", textInput(c.url, 'data-co="' + i + '" data-k="url"')) +
        field("字号", '<input type="number" min="12" max="30" value="' + esc(c.fontSize || 16) + '" data-co="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(c.color || "#fafafa") + '" data-co="' + i + '" data-k="color">') +
        '</div><div class="tools">' + moveButtons(list, i) +
        '<label><input type="checkbox" data-co="' + i + '" data-k="visible" ' + (c.visible === false ? "" : "checked") + "> 显示</label></div></div>";
    });
    html += '</div><button type="button" class="btn ghost small" id="addContact">+ 添加联系方式</button>';
    return html;
  }
  function bindContacts(panel) {
    var wrap = panel.querySelector('[data-mlist="contacts"]') || panel;
    var list = settings.contacts = settings.contacts || [];
    wrap.querySelectorAll("[data-co]").forEach(function (input) {
      input.addEventListener("input", function () {
        var c = list[parseInt(input.getAttribute("data-co"), 10)];
        var k = input.getAttribute("data-k");
        if (!c) return;
        if (k === "fontSize") c[k] = num(input.value, 16);
        else if (k === "visible") c[k] = input.checked;
        else c[k] = input.value;
        pushSettingsToPreview();
      });
    });
    bindListTools(wrap, list, function () { renderPanel(); pushSettingsToPreview(); });
    var add = $("#addContact", panel);
    if (add) add.addEventListener("click", function () { list.push({ label: "联系方式", url: "", fontSize: 16, color: "#fafafa" }); renderPanel(); pushSettingsToPreview(); });
  }
  function hubEntryHtml() {
    var list = settings.hub || [];
    var html = "";
    list.forEach(function (e, i) {
      html += '<div class="mini"><div class="row">' +
        field("显示文字", textInput(e.label, 'data-he="' + i + '" data-k="label"')) +
        field("链接地址", textInput(e.href, 'data-he="' + i + '" data-k="href"')) +
        field("字号", '<input type="number" min="16" max="40" value="' + esc(e.fontSize || 26) + '" data-he="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(e.color || "#fafafa") + '" data-he="' + i + '" data-k="color">') +
        '</div><div class="tools">' + moveButtons(list, i) +
        '<label><input type="checkbox" data-he="' + i + '" data-k="visible" ' + (e.visible === false ? "" : "checked") + "> 显示</label></div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addHubEntry">+ 添加入口</button>';
    html += '<p class="hint">github 收藏那一项连着现在的星标页，二级页以后再按你说的改。</p>';
    return html;
  }
  function bindHubEntries(panel) {
    var list = settings.hub = settings.hub || [];
    panel.querySelectorAll("[data-he]").forEach(function (input) {
      input.addEventListener("input", function () {
        var e = list[parseInt(input.getAttribute("data-he"), 10)];
        var k = input.getAttribute("data-k");
        if (!e) return;
        if (k === "fontSize") e[k] = num(input.value, 26);
        else if (k === "visible") e[k] = input.checked;
        else e[k] = input.value;
        pushSettingsToPreview();
      });
    });
    bindListTools(panel, list, function () { renderPanel(); pushSettingsToPreview(); });
    var add = $("#addHubEntry", panel);
    if (add) add.addEventListener("click", function () { list.push({ id: "entry" + Date.now(), label: "新入口", href: "/" }); renderPanel(); pushSettingsToPreview(); });
  }
  function contentFieldsHtml(cfg) {
    var h = settings.hero || {};
    var t = settings.theme || {};
    var about = (settings.pages || {}).about || {};
    switch (cfg.id) {
      case "domain": return field("域名文字", textInput(settings.domain || "", 'data-vc="domain"'));
      case "hero-title": return field("大标题", textInput(h.title || "", 'data-vc="hero.title"'));
      case "hero-intro": return field("介绍文字", '<textarea data-vc="hero.intro" style="min-height:90px">' + esc(h.intro || "") + "</textarea>");
      case "hero-avatar":
        return field("头像大小", '<input type="number" min="40" max="400" value="' + esc(h.avatarSize || 220) + '" data-vc="hero.avatarSize" data-num="1">') +
          '<div class="field"><label>换头像</label><input type="file" id="panelAvatarFile" accept="image/*"></div>';
      case "hero-caption": return field("头像小字", textInput(h.avatarCaption || "", 'data-vc="hero.avatarCaption"'));
      case "hero-links": return '<div data-mlist="links">' + miniListHtml("links", h.links || [], "url") + '</div><button type="button" class="btn ghost small" id="panelAddLink">+ 添加链接</button>' + contactsHtml();
      case "nav": return '<div data-mlist="nav">' + miniListHtml("nav", settings.nav || [], "href") + '</div><button type="button" class="btn ghost small" id="panelAddNav">+ 添加导航</button>';
      case "hub-title": return field("分享标题", textInput(settings.hubTitle || "分享", 'data-vc="hubTitle"'));
      case "hub-entry": return hubEntryHtml();
      case "section-title": return field("页面标题", textInput(about.title || "", 'data-vc="pages.about.title"')) + '<p class="hint">这里改的是“关于”页的标题，其他页的标题在下面“页面与文章”里改。</p>';
      case "section-text": return field("页面正文", '<textarea data-vc="pages.about.text" style="min-height:140px">' + esc(about.text || "") + "</textarea>") + '<p class="hint">这里改的是“关于”页的正文。</p>';
      case "footer":
        var fd = t.footerDivider || {};
        return field("页脚文字", textInput(t.footerText || "", 'data-vc="theme.footerText"')) +
          field("分割线颜色", '<input type="color" value="' + esc(fd.color || "#737373") + '" data-div="color">') +
          field("分割线粗细", '<input type="number" min="0" max="6" value="' + esc(fd.width == null ? 1 : fd.width) + '" data-div="width">') +
          '<label class="inline-check"><input type="checkbox" data-div="visible" ' + (fd.visible === false ? "" : "checked") + '> 显示分割线</label>';
      default: return '<p class="hint">这个控件没有文字内容可改。</p>';
    }
  }
  function bindContentFields(panel, cfg) {
    panel.querySelectorAll("[data-vc]").forEach(function (input) {
      function apply() {
        var v = input.getAttribute("data-num") ? num(input.value, 0) : input.value;
        setPath(input.getAttribute("data-vc"), v);
        pushSettingsToPreview();
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    panel.querySelectorAll("[data-div]").forEach(function (input) {
      input.addEventListener("input", function () {
        settings.theme = settings.theme || {};
        var fd = settings.theme.footerDivider = settings.theme.footerDivider || {};
        var k = input.getAttribute("data-div");
        if (k === "width") fd.width = num(input.value, 1);
        else if (k === "visible") fd.visible = input.checked;
        else fd[k] = input.value;
        pushSettingsToPreview();
      });
    });
    var avFile = $("#panelAvatarFile", panel);
    if (avFile) avFile.addEventListener("change", function () {
      var f = avFile.files && avFile.files[0];
      if (!f) return;
      processImage(f).then(function (dataUrl) { settings.hero.avatar = dataUrl; pushSettingsToPreview(); }).catch(function (e) { alert(e.message || "图片处理失败"); });
    });
    if (cfg.id === "hero-links") {
      bindMiniList(panel, "links");
      bindContacts(panel);
      var addLink = $("#panelAddLink", panel);
      if (addLink) addLink.addEventListener("click", function () { settings.hero.links.push({ label: "新链接", url: "", handle: "" }); renderPanel(); pushSettingsToPreview(); });
    }
    if (cfg.id === "nav") {
      bindMiniList(panel, "nav");
      var addNav = $("#panelAddNav", panel);
      if (addNav) addNav.addEventListener("click", function () { settings.nav.push({ label: "新导航", href: "/" }); renderPanel(); pushSettingsToPreview(); });
    }
    if (cfg.id === "hub-entry") bindHubEntries(panel);
  }

  /* ---- custom blocks (flow content under the hero) ---- */
  function newBlock(kind) {
    var b = { id: "block" + Date.now() + Math.floor(Math.random() * 1000), kind: kind };
    if (kind === "text") { b.title = "新标题"; b.text = ""; }
    else if (kind === "button") { b.label = "按钮"; b.url = ""; b.bg = ""; }
    else if (kind === "image") { b.src = ""; b.caption = ""; b.url = ""; b.width = 100; }
    else if (kind === "card") { b.title = "卡片"; b.desc = ""; b.url = ""; }
    return b;
  }
  function blockFieldsHtml(b, i) {
    var h = '<div class="row">';
    if (b.kind === "text") {
      h += field("标题", textInput(b.title || "", 'data-bi="' + i + '" data-bk="title"'));
      h += field("正文", '<textarea data-bi="' + i + '" data-bk="text" style="min-height:90px">' + esc(b.text || "") + "</textarea>");
    } else if (b.kind === "button") {
      h += field("按钮文字", textInput(b.label || "", 'data-bi="' + i + '" data-bk="label"'));
      h += field("链接", textInput(b.url || "", 'data-bi="' + i + '" data-bk="url"'));
      h += field("按钮颜色", '<input type="color" value="' + esc(b.bg || "#000000") + '" data-bi="' + i + '" data-bk="bg">');
    } else if (b.kind === "image") {
      h += '<div class="field"><label>图片</label><input type="file" data-bimg="' + i + '" accept="image/*">' + (b.src ? '<p class="hint">已选图片，换图重新选一张。</p>' : '<p class="hint">还没选图片。</p>') + "</div>";
      h += field("图片地址（也可直接填）", textInput(b.src && b.src.indexOf("data:") !== 0 ? b.src : "", 'data-bi="' + i + '" data-bk="src"'));
      h += field("说明文字", textInput(b.caption || "", 'data-bi="' + i + '" data-bk="caption"'));
      h += field("点图片打开的链接", textInput(b.url || "", 'data-bi="' + i + '" data-bk="url"'));
      h += field("宽度（%）", '<input type="number" min="20" max="100" value="' + esc(b.width || 100) + '" data-bi="' + i + '" data-bk="width" data-num="1">');
    } else if (b.kind === "card") {
      h += field("标题", textInput(b.title || "", 'data-bi="' + i + '" data-bk="title"'));
      h += field("简介", textInput(b.desc || "", 'data-bi="' + i + '" data-bk="desc"'));
      h += field("链接", textInput(b.url || "", 'data-bi="' + i + '" data-bk="url"'));
    } else if (b.kind === "divider") {
      h += field("线条颜色", '<input type="color" value="' + esc(b.color || "#262626") + '" data-bi="' + i + '" data-bk="color">');
    }
    h += "</div>";
    if (b.kind === "text" || b.kind === "button" || b.kind === "card") {
      h += '<div class="row">' +
        field("大小", '<input type="number" min="10" max="60" placeholder="默认" value="' + esc(b.fontSize || "") + '" data-bi="' + i + '" data-bk="fontSize" data-num="1">') +
        field("文字颜色", '<input type="color" value="' + esc(b.color || "#000000") + '" data-bi="' + i + '" data-bk="color">') +
        field("对齐", '<select data-bi="' + i + '" data-bk="align">' + selOpts([["left", "居左"], ["center", "居中"], ["right", "居右"]], b.align || "", "默认") + "</select>") +
        "</div>";
    }
    return '<p class="hint" style="margin:0 0 10px">' + esc(kindLabel(BLOCK_KINDS, b.kind)) + "</p>" + h;
  }
  function bindBlockFields(box, list, onImageDone) {
    box.querySelectorAll("[data-bi]").forEach(function (input) {
      function apply() {
        var b = list[parseInt(input.getAttribute("data-bi"), 10)];
        var k = input.getAttribute("data-bk");
        if (!b) return;
        var v = input.getAttribute("data-num") ? num(input.value, 0) : input.value;
        if ((k === "fontSize" || k === "width") && !v) delete b[k];
        else b[k] = v;
        pushSettingsToPreview();
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    box.querySelectorAll("[data-bimg]").forEach(function (input) {
      input.addEventListener("change", function () {
        var f = input.files && input.files[0];
        var b = list[parseInt(input.getAttribute("data-bimg"), 10)];
        if (!f || !b) return;
        processImage(f).then(function (dataUrl) { b.src = dataUrl; if (onImageDone) onImageDone(); pushSettingsToPreview(); }).catch(function (e) { alert(e.message || "图片处理失败"); });
      });
    });
  }

  /* ---- free canvas elements ---- */
  function newCanvasEl(kind, y) {
    var el = { id: "cv" + Date.now() + Math.floor(Math.random() * 1000), kind: kind, x: 20, y: y || 20, w: 300 };
    if (kind === "text") { el.w = 400; el.title = "新标题"; el.text = ""; el.fontSize = 20; }
    else if (kind === "button") { el.w = 200; el.label = "按钮"; el.url = ""; el.bg = ""; }
    else if (kind === "image") { el.w = 400; el.src = ""; el.caption = ""; el.url = ""; }
    else if (kind === "card") { el.w = 400; el.title = "卡片"; el.desc = ""; el.url = ""; }
    else if (kind === "shape") { el.w = 300; el.h = 120; el.bg = "#262626"; el.radius = 12; }
    else if (kind === "divider") { el.w = 840; }
    return el;
  }
  function canvasFieldsHtml(el, i) {
    var h = '<div class="row">';
    h += field("横位置 X", '<input type="number" min="0" max="840" value="' + esc(el.x || 0) + '" data-ci="' + i + '" data-ck="x" data-num="1">');
    h += field("竖位置 Y", '<input type="number" min="0" value="' + esc(el.y || 0) + '" data-ci="' + i + '" data-ck="y" data-num="1">');
    h += field("宽度", '<input type="number" min="40" max="840" value="' + esc(el.w || 200) + '" data-ci="' + i + '" data-ck="w" data-num="1">');
    if (el.kind === "shape") h += field("高度", '<input type="number" min="20" value="' + esc(el.h || 120) + '" data-ci="' + i + '" data-ck="h" data-num="1">');
    h += "</div><div class=\"row\">";
    if (el.kind === "text") {
      h += field("标题", textInput(el.title || "", 'data-ci="' + i + '" data-ck="title"'));
      h += field("正文", '<textarea data-ci="' + i + '" data-ck="text" style="min-height:90px">' + esc(el.text || "") + "</textarea>");
    } else if (el.kind === "button") {
      h += field("按钮文字", textInput(el.label || "", 'data-ci="' + i + '" data-ck="label"'));
      h += field("链接", textInput(el.url || "", 'data-ci="' + i + '" data-ck="url"'));
      h += field("按钮颜色", '<input type="color" value="' + esc(el.bg || "#000000") + '" data-ci="' + i + '" data-ck="bg">');
    } else if (el.kind === "image") {
      h += '<div class="field"><label>图片</label><input type="file" data-cimg="' + i + '" accept="image/*">' + (el.src ? '<p class="hint">已选图片，换图重新选一张。</p>' : '<p class="hint">还没选图片。</p>') + "</div>";
      h += field("图片地址（也可直接填）", textInput(el.src && el.src.indexOf("data:") !== 0 ? el.src : "", 'data-ci="' + i + '" data-ck="src"'));
      h += field("说明文字", textInput(el.caption || "", 'data-ci="' + i + '" data-ck="caption"'));
      h += field("点图片打开的链接", textInput(el.url || "", 'data-ci="' + i + '" data-ck="url"'));
    } else if (el.kind === "card") {
      h += field("标题", textInput(el.title || "", 'data-ci="' + i + '" data-ck="title"'));
      h += field("简介", textInput(el.desc || "", 'data-ci="' + i + '" data-ck="desc"'));
      h += field("链接", textInput(el.url || "", 'data-ci="' + i + '" data-ck="url"'));
    } else if (el.kind === "shape") {
      h += field("颜色", '<input type="color" value="' + esc(el.bg || "#262626") + '" data-ci="' + i + '" data-ck="bg">');
      h += field("圆角", '<input type="number" min="0" max="200" value="' + esc(el.radius === undefined ? 12 : el.radius) + '" data-ci="' + i + '" data-ck="radius" data-num="1">');
    } else if (el.kind === "divider") {
      h += field("线条颜色", '<input type="color" value="' + esc(el.color || "#262626") + '" data-ci="' + i + '" data-ck="color">');
    }
    h += "</div>";
    if (el.kind === "text" || el.kind === "button" || el.kind === "card") {
      h += '<div class="row">' +
        field("大小", '<input type="number" min="10" max="80" placeholder="默认" value="' + esc(el.fontSize || "") + '" data-ci="' + i + '" data-ck="fontSize" data-num="1">') +
        field("文字颜色", '<input type="color" value="' + esc(el.color || "#000000") + '" data-ci="' + i + '" data-ck="color">') +
        field("对齐", '<select data-ci="' + i + '" data-ck="align">' + selOpts([["left", "居左"], ["center", "居中"], ["right", "居右"]], el.align || "", "默认") + "</select>") +
        "</div>";
    }
    return '<p class="hint" style="margin:0 0 10px">' + esc(kindLabel(CANVAS_KINDS, el.kind)) + " · 画布宽 840，位置按这个算</p>" + h;
  }
  function bindCanvasFields(box, list, onImageDone) {
    box.querySelectorAll("[data-ci]").forEach(function (input) {
      function apply() {
        var el = list[parseInt(input.getAttribute("data-ci"), 10)];
        var k = input.getAttribute("data-ck");
        if (!el) return;
        var v = input.getAttribute("data-num") ? num(input.value, 0) : input.value;
        if (k === "x") v = Math.max(0, Math.min(800, v));
        if (k === "y") v = Math.max(0, v);
        if (k === "w") v = Math.max(40, Math.min(840, v));
        if (k === "h") v = Math.max(20, v);
        if ((k === "fontSize" || k === "radius") && !v && v !== 0) delete el[k];
        else el[k] = v;
        pushSettingsToPreview();
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    box.querySelectorAll("[data-cimg]").forEach(function (input) {
      input.addEventListener("change", function () {
        var f = input.files && input.files[0];
        var el = list[parseInt(input.getAttribute("data-cimg"), 10)];
        if (!f || !el) return;
        processImage(f).then(function (dataUrl) { el.src = dataUrl; if (onImageDone) onImageDone(); pushSettingsToPreview(); }).catch(function (e) { alert(e.message || "图片处理失败"); });
      });
    });
  }

  /* ---- browse sections: theme / pages / posts / stars ---- */
  function themeHtml() {
    var t = settings.theme || {};
    var swatches = ["#000000", "#0a0a0a", "#111111", "#1c1917", "#0f172a", "#ffffff"].map(function (c) {
      return '<button type="button" data-sw="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>';
    }).join("");
    return field("背景颜色", paletteHtmlAdmin(t.background || "#000000", "theme:background", "bgColor")) +
      '<div class="swatches">' + swatches + "</div>" +
      '<label>背景图片（自定义上传，不选就是纯色背景）</label>' +
      '<div class="row"><div><input type="file" id="bgFile" accept="image/*"></div><div><button type="button" class="btn ghost small" id="bgClear">去掉背景图</button></div></div>' +
      '<p class="hint" id="bgNote">' + (t.backgroundImage ? "已有一张背景图。" : "现在没有背景图。") + "</p>" +
      field("文字颜色", paletteHtmlAdmin(t.textColor || "#fafafa", "theme:textColor", "textColor")) +
      field("次要文字颜色", paletteHtmlAdmin(t.mutedColor || "#a3a3a3", "theme:mutedColor", "mutedColor")) +
      field("字体", '<select id="fontFamily">' + selOpts(FONT_OPTS, t.fontFamily || "system") + "</select>") +
      field("正文字号（像素）", '<input type="number" id="fontSize" min="13" max="20" value="' + esc(t.fontSize || 16) + '">') +
      field("导航字号（像素）", '<input type="number" id="navFontSize" min="13" max="22" value="' + esc(t.navFontSize || 16) + '">') +
      field("控件整体大小", '<input type="range" id="controlScale" min="0.8" max="1.3" step="0.05" value="' + esc(t.controlScale || 1) + '"> <span id="controlScaleVal">' + esc(t.controlScale || 1) + "</span>") +
      field("页脚文字", textInput(t.footerText, 'id="footerText"'));
  }
  function bindTheme(panel) {
    var t = settings.theme = settings.theme || {};
    $("#fontFamily", panel).value = t.fontFamily || "system";
    panel.querySelectorAll("[data-sw]").forEach(function (b) {
      b.addEventListener("click", function () { t.background = b.getAttribute("data-sw"); $("#bgColor", panel).value = t.background; pushSettingsToPreview(); });
    });
    $("#bgColor", panel).addEventListener("input", function (e) { t.background = e.target.value; pushSettingsToPreview(); });
    $("#textColor", panel).addEventListener("input", function (e) { t.textColor = e.target.value; pushSettingsToPreview(); });
    $("#mutedColor", panel).addEventListener("input", function (e) { t.mutedColor = e.target.value; pushSettingsToPreview(); });
    panel.querySelectorAll("[data-apalette]").forEach(function (pal) {
      var key = pal.getAttribute("data-apalette").split(":")[1];
      if (!key) return;
      pal.addEventListener("click", function (ev) { var b = ev.target.closest(".ap-sw"); if (!b) return; var c = b.getAttribute("data-c"); t[key] = c; var hex = pal.querySelector(".ap-hex"); if (hex) hex.value = c; var pk = pal.querySelector(".ap-picker"); if (pk) pk.value = c; paletteRemember(c); pushSettingsToPreview(); });
      var pk = pal.querySelector(".ap-picker");
      if (pk) { pk.addEventListener("input", function () { t[key] = pk.value; var hx = pal.querySelector(".ap-hex"); if (hx) hx.value = pk.value; pushSettingsToPreview(); }); pk.addEventListener("change", function () { paletteRemember(pk.value); }); }
      var hx = pal.querySelector(".ap-hex");
      if (hx) hx.addEventListener("change", function () { var c = normHex(hx.value); if (c) { t[key] = c; hx.value = c; paletteRemember(c); pushSettingsToPreview(); } });
    });
    $("#fontFamily", panel).addEventListener("change", function (e) { t.fontFamily = e.target.value; pushSettingsToPreview(); });
    $("#fontSize", panel).addEventListener("input", function (e) { t.fontSize = num(e.target.value, 16); pushSettingsToPreview(); });
    $("#navFontSize", panel).addEventListener("input", function (e) { t.navFontSize = num(e.target.value, 16); pushSettingsToPreview(); });
    $("#controlScale", panel).addEventListener("input", function (e) { t.controlScale = num(e.target.value, 1); $("#controlScaleVal", panel).textContent = e.target.value; pushSettingsToPreview(); });
    $("#footerText", panel).addEventListener("input", function (e) { t.footerText = e.target.value; pushSettingsToPreview(); });
    var file = $("#bgFile", panel);
    file.addEventListener("change", function () {
      if (!file.files[0]) return;
      processImage(file.files[0]).then(function (url) {
        t.backgroundImage = url;
        $("#bgNote", panel).textContent = "背景图已选好，保存后生效。";
        pushSettingsToPreview();
      }).catch(function (e) { alert(e.message); file.value = ""; });
    });
    $("#bgClear", panel).addEventListener("click", function () { t.backgroundImage = ""; file.value = ""; $("#bgNote", panel).textContent = "背景图已去掉，保存后生效。"; pushSettingsToPreview(); });
  }
  function pagesHtml() {
    var html = "";
    [["pages", "导航里的页面"], ["sections", "分享入口里的页面"]].forEach(function (pair) {
      var group = pair[0];
      html += "<h3>" + esc(pair[1]) + "</h3>";
      Object.keys(settings[group] || {}).forEach(function (key) {
        var p = settings[group][key];
        html += '<div class="item">' + field("标题（" + key + "）", textInput(p.title, 'data-g="' + group + '" data-key="' + key + '" data-k="title"')) +
          field("正文", '<textarea data-g="' + group + '" data-key="' + key + '" data-k="text">' + esc(p.text) + "</textarea>") + "</div>";
      });
    });
    return html;
  }
  function bindPages(panel) {
    panel.querySelectorAll("[data-g]").forEach(function (input) {
      input.addEventListener("input", function () {
        settings[input.getAttribute("data-g")][input.getAttribute("data-key")][input.getAttribute("data-k")] = input.value;
        pushSettingsToPreview();
      });
    });
  }
  function todayStr() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function postsHtml(group) {
    settings.posts = settings.posts || {};
    var list = settings.posts[group] || (settings.posts[group] = []);
    var title = group === "blog" ? "博客文章" : "笔记";
    var html = "<h3>" + title + "</h3><div data-posts-group=\"" + group + "\">";
    list.forEach(function (p, i) {
      html += '<div class="item"><div class="row">' +
        field("标题", textInput(p.title, 'data-pg="' + group + '" data-pi="' + i + '" data-k="title"')) +
        field("日期", '<input type="date" value="' + esc(p.date || "") + '" data-pg="' + group + '" data-pi="' + i + '" data-k="date">') +
        "</div>" +
        field("正文", '<textarea data-pg="' + group + '" data-pi="' + i + '" data-k="text" style="min-height:160px">' + esc(p.text) + "</textarea>") +
        '<div class="tools">' + moveButtons(list, i) + "</div></div>";
    });
    html += '</div><button type="button" class="btn ghost small" data-add-post="' + group + '">+ 添加文章</button>';
    return html;
  }
  function bindPosts(panel, group) {
    var wrap = panel.querySelector('[data-posts-group="' + group + '"]') || panel;
    var list = settings.posts[group];
    wrap.querySelectorAll('[data-pg="' + group + '"]').forEach(function (input) {
      function apply() {
        var p = settings.posts[input.getAttribute("data-pg")][parseInt(input.getAttribute("data-pi"), 10)];
        p[input.getAttribute("data-k")] = input.value;
        pushSettingsToPreview();
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    bindListTools(wrap, list, function () { renderPanel(); pushSettingsToPreview(); });
    panel.querySelectorAll('[data-add-post="' + group + '"]').forEach(function (btn) {
      btn.addEventListener("click", function () {
        list.unshift({ id: "post" + Date.now(), title: "新文章", date: todayStr(), text: "" });
        renderPanel(); pushSettingsToPreview();
      });
    });
  }
  function starsHtml() {
    settings.stars = settings.stars || {};
    var st = settings.stars;
    var th = settings.theme || {};
    function colorField(label, key, fallback) {
      var val = st[key] || fallback || "#ffffff";
      return '<div class="field"><label>' + esc(label) + '</label><input type="color" value="' + esc(val) + '" data-star-color="' + key + '"><label class="inline-check"><input type="checkbox" data-star-same="' + key + '"' + (st[key] ? "" : " checked") + '> 跟网站主题一样</label></div>';
    }
    return '<div class="row">' +
      field("标题", textInput(st.title || "GitHub 星标", 'data-star="title"')) +
      field("副标题", textInput(st.subtitle || "", 'data-star="subtitle"')) +
      "</div><div class=\"row\">" +
      colorField("背景颜色", "background", th.background) +
      colorField("文字颜色", "textColor", th.textColor) +
      colorField("次要文字颜色", "mutedColor", th.mutedColor) +
      colorField("卡片背景", "cardBackground", th.background) +
      "</div>" +
      '<label style="margin:4px 0 14px"><input type="checkbox" id="starsShowCounts"' + (st.showCounts === false ? "" : " checked") + "> 显示数量和更新时间</label>" +
      '<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><button type="button" class="btn ghost small" id="refreshStarsBtn">立即刷新星标</button><span class="status" id="refreshStarsStatus" style="margin:0"></span></div>' +
      '<p class="hint">自动更新每 5 小时跑一次：新 star 的仓库自动进来、取消的自动去掉，已有的中文介绍和分类保持不变。</p>';
  }
  function bindStars(panel) {
    var st = settings.stars;
    panel.querySelectorAll("[data-star]").forEach(function (input) {
      input.addEventListener("input", function () {
        var v = input.value;
        if (input.getAttribute("data-star") === "title") { if (v) st.title = v; else delete st.title; }
        else { if (v) st.subtitle = v; else delete st.subtitle; }
      });
    });
    panel.querySelectorAll("[data-star-color]").forEach(function (input) {
      input.addEventListener("input", function () {
        var key = input.getAttribute("data-star-color");
        var same = input.closest(".field").querySelector("[data-star-same]");
        if (same && same.checked) return;
        st[key] = input.value;
      });
    });
    panel.querySelectorAll("[data-star-same]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var key = cb.getAttribute("data-star-same");
        var colorInput = cb.closest(".field").querySelector("[data-star-color]");
        if (cb.checked) delete st[key];
        else if (colorInput) st[key] = colorInput.value;
        renderPanel();
      });
    });
    $("#starsShowCounts", panel).addEventListener("change", function (e) { st.showCounts = e.target.checked; });
    $("#refreshStarsBtn", panel).addEventListener("click", async function () {
      var btn = $("#refreshStarsBtn", panel), status = $("#refreshStarsStatus", panel);
      btn.disabled = true; status.textContent = "正在刷新…"; status.className = "status";
      try {
        var res = await fetch("/api/admin/refresh-stars", { method: "POST", headers: { "x-admin-password": password } });
        var data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || ("刷新失败 " + res.status));
        status.textContent = data.unchanged ? ("没有变化，共 " + data.total + " 个。") : ("刷新完成，共 " + data.total + " 个，新增 " + data.added + " 个，去掉 " + data.removed + " 个。");
        status.className = "status ok";
      } catch (e) {
        status.textContent = e.message || "刷新失败";
        status.className = "status err";
      }
      btn.disabled = false;
    });
  }

  /* ---- panel dispatcher ---- */
  function backBtnHtml() {
    return '<div class="back-row"><button type="button" class="btn ghost small" id="backBtn">← 返回</button></div>';
  }
  function renderPanel() {
    var panel = $("#panel");
    if (!panel || !settings) return;
    var scroll = panel.scrollTop;
    settings.hero = settings.hero || {};
    settings.hero.links = settings.hero.links || [];
    settings.nav = settings.nav || [];
    settings.hub = settings.hub || [];
    settings.blocks = settings.blocks || [];
    settings.styles = settings.styles || {};
    var ITEM_CONTAINER = { "nav-item": "nav", "hero-link": "hero-links", "contact": "hero-links", "hub-entry": "hub-entry" };
    var psel = sel;
    if (sel && sel.type === "item") psel = { type: "control", id: ITEM_CONTAINER[sel.kind] || "nav" };
    if (sel && sel.type === "canvas") {
      var cv = findCanvasEl(sel.id);
      if (cv) {
        var cvList = canvasElements();
        panel.innerHTML = backBtnHtml() + "<h2>" + esc(kindLabel(CANVAS_KINDS, cv.item.kind)) + "</h2><p class='hint'>正在改自由画布上的这个东西，也可以直接在预览里拖。</p>" +
          '<div class="item">' + canvasFieldsHtml(cv.item, cv.index) + '<div class="tools">' + moveButtons(cvList, cv.index) + "</div></div>";
        bindCanvasFields(panel, cvList, function () { renderPanel(); pushSettingsToPreview(); });
        bindListTools(panel, cvList, function () {
          var still = cvList.some(function (el) { return el.id === sel.id; });
          if (!still) sel = null;
          renderPanel(); pushSettingsToPreview();
        });
        $("#backBtn", panel).addEventListener("click", clearSel);
        panel.scrollTop = 0;
        return;
      }
      sel = null;
    }
    if (sel && sel.type === "block") {
      var bk = findBlock(sel.id);
      if (bk) {
        panel.innerHTML = backBtnHtml() + "<h2>" + esc(kindLabel(BLOCK_KINDS, bk.item.kind)) + "</h2><p class='hint'>正在改首页上加的这个控件。</p>" +
          '<div class="item">' + blockFieldsHtml(bk.item, bk.index) + '<div class="tools">' + moveButtons(settings.blocks, bk.index) + "</div></div>";
        bindBlockFields(panel, settings.blocks, function () { renderPanel(); pushSettingsToPreview(); });
        bindListTools(panel, settings.blocks, function () {
          var still = settings.blocks.some(function (b) { return b.id === sel.id; });
          if (!still) sel = null;
          renderPanel(); pushSettingsToPreview();
        });
        $("#backBtn", panel).addEventListener("click", clearSel);
        panel.scrollTop = 0;
        return;
      }
      sel = null;
    }
    if (psel && psel.type === "control") {
      var cfg = null;
      CONTROLS.forEach(function (c) { if (c.id === psel.id) cfg = c; });
      if (cfg) {
        var st = settings.styles[cfg.id] || {};
        var m = st.mobile || {};
        var mobile = styleDevice === "mobile";
        panel.innerHTML = backBtnHtml() + "<h2>" + esc(cfg.label) + "</h2>" +
          '<div class="seg"><button type="button" data-dev="desktop" class="' + (mobile ? "" : "on") + '">电脑端</button><button type="button" data-dev="mobile" class="' + (mobile ? "on" : "") + '">手机端</button></div>' +
          "<h3>内容</h3>" + contentFieldsHtml(cfg) +
          "<h3>样式</h3><div class=\"row\">" + styleFieldsHtml(cfg, st, m, mobile) + "</div>" +
          '<div class="tools">' + deleteButtonHtml(cfg, st, m, mobile) +
          ((st.nudge && (st.nudge.x || st.nudge.y)) ? '<button type="button" class="btn ghost small" id="nudgeReset">复位拖动位置（已移 ' + esc(st.nudge.x) + '，' + esc(st.nudge.y) + '）</button>' : "") + "</div>";
        panel.querySelectorAll("[data-dev]").forEach(function (btn) {
          btn.addEventListener("click", function () { styleDevice = btn.getAttribute("data-dev"); renderPanel(); });
        });
        bindContentFields(panel, cfg);
        bindStyleFields(panel, function (rerender) { if (rerender) renderPanel(); else pushSettingsToPreview(); });
        bindDeleteButtons(panel, renderPanel);
        var nr = $("#nudgeReset", panel);
        if (nr) nr.addEventListener("click", function () { delete st.nudge; renderPanel(); pushSettingsToPreview(); });
        $("#backBtn", panel).addEventListener("click", clearSel);
        panel.scrollTop = 0;
        return;
      }
      sel = null;
    }
    /* browse mode */
    var blocks = settings.blocks;
    var cvList2 = canvasElements();
    var html = '<h2>点预览里的内容开始改</h2><p class="hint">点左边预览里的任何一块，或打开下面的栏目。改完点上面保存。</p>';
    html += '<details data-sec="controls"' + (openSections.controls ? " open" : "") + '><summary>页面控件</summary><div class="sec-body"><div class="ctl-list">' +
      CONTROLS.map(function (cfg) { return '<button type="button" data-ctl="' + cfg.id + '">' + esc(cfg.label) + "</button>"; }).join("") + "</div></div></details>";
    html += '<details data-sec="blocks"' + (openSections.blocks ? " open" : "") + '><summary>自定义控件' + (blocks.length ? "（" + blocks.length + "）" : "") + '</summary><div class="sec-body">';
    if (!blocks.length) html += "<p class='hint'>还没有自定义控件，点下面加一个，加完显示在首页介绍下面。</p>";
    else html += '<div class="ctl-list">' + blocks.map(function (b) { return '<button type="button" data-block="' + b.id + '">' + esc(kindLabel(BLOCK_KINDS, b.kind)) + " · " + esc(b.title || b.label || b.caption || "") + "</button>"; }).join("") + "</div>";
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + BLOCK_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-kind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div></div></details>";
    html += '<details data-sec="canvas"' + (openSections.canvas ? " open" : "") + '><summary>自由画布' + (cvList2.length ? "（" + cvList2.length + "）" : "") + '</summary><div class="sec-body"><p class="hint">在预览里直接拖到任意位置；位置和大小也可以在点开后输数字精确调。列表越靠后，显示越靠上层。</p>';
    if (!cvList2.length) html += "<p class='hint'>画布还是空的，点下面加一个。</p>";
    else html += '<div class="ctl-list">' + cvList2.map(function (el) { return '<button type="button" data-cvel="' + el.id + '">' + esc(kindLabel(CANVAS_KINDS, el.kind)) + " · " + esc(el.title || el.label || el.caption || "") + "</button>"; }).join("") + "</div>";
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + CANVAS_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-cvkind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div></div></details>";
    html += '<details data-sec="theme"' + (openSections.theme ? " open" : "") + '><summary>整站外观</summary><div class="sec-body">' + themeHtml() + "</div></details>";
    html += '<details data-sec="pages"' + (openSections.pages ? " open" : "") + '><summary>页面与文章</summary><div class="sec-body">' + pagesHtml() + postsHtml("blog") + postsHtml("notes") + "</div></details>";
    html += '<details data-sec="stars"' + (openSections.stars ? " open" : "") + '><summary>星标页</summary><div class="sec-body">' + starsHtml() + "</div></details>";
    panel.innerHTML = html;
    panel.querySelectorAll("details[data-sec]").forEach(function (dt) {
      dt.addEventListener("toggle", function () { openSections[dt.getAttribute("data-sec")] = dt.open; });
    });
    panel.querySelectorAll("[data-ctl]").forEach(function (btn) {
      btn.addEventListener("click", function () { sel = { type: "control", id: btn.getAttribute("data-ctl") }; highlightInPreview({ control: sel.id }); renderPanel(); });
    });
    panel.querySelectorAll("[data-block]").forEach(function (btn) {
      btn.addEventListener("click", function () { sel = { type: "block", id: btn.getAttribute("data-block") }; highlightInPreview({ blockId: sel.id }); renderPanel(); });
    });
    panel.querySelectorAll("[data-add-kind]").forEach(function (btn) {
      btn.addEventListener("click", function () { var nb = newBlock(btn.getAttribute("data-add-kind")); settings.blocks.push(nb); sel = { type: "block", id: nb.id }; renderPanel(); pushSettingsToPreview(); });
    });
    panel.querySelectorAll("[data-cvel]").forEach(function (btn) {
      btn.addEventListener("click", function () { sel = { type: "canvas", id: btn.getAttribute("data-cvel") }; highlightInPreview({ elId: sel.id }); renderPanel(); });
    });
    panel.querySelectorAll("[data-add-cvkind]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var list = canvasElements();
        var maxY = 20;
        list.forEach(function (el) { maxY = Math.max(maxY, (el.y || 0) + 160); });
        var ne = newCanvasEl(btn.getAttribute("data-add-cvkind"), maxY);
        list.push(ne); sel = { type: "canvas", id: ne.id }; renderPanel(); pushSettingsToPreview();
      });
    });
    bindTheme(panel);
    bindPages(panel);
    bindPosts(panel, "blog");
    bindPosts(panel, "notes");
    bindStars(panel);
    panel.scrollTop = scroll;
  }

  /* ---- login / save / boot ---- */
  /* ---- drawer (the only side form left; opened on demand) ---- */
  function openDrawer() {
    renderPanel();
    $("#drawer").hidden = false;
    $("#drawerBackdrop").hidden = false;
  }
  function closeDrawer() {
    $("#drawer").hidden = true;
    $("#drawerBackdrop").hidden = true;
  }
  function showEditor() {
    $("#loginCard").hidden = true;
    $("#editor").hidden = false;
    renderPanel();
    pushSettingsToPreview();
  }
  function setStatus(el, msg, ok) {
    el.textContent = msg;
    el.className = "status" + (ok === true ? " ok" : ok === false ? " err" : "");
  }
  function tryLogin(pw, silent) {
    var status = $("#loginStatus");
    if (!silent) setStatus(status, "登录中…");
    return fetch("/api/admin/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ password: pw })
    }).then(function (r) {
      if (!r.ok) throw new Error("密码不对");
      return r.json();
    }).then(function () {
      password = pw;
      sessionStorage.setItem("admin_pw", pw);
      return fetch("/site.json", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (data) {
        settings = data;
        showEditor();
      });
    }).catch(function (e) {
      sessionStorage.removeItem("admin_pw");
      if (!silent) setStatus(status, e.message === "密码不对" ? "密码不对，请重试。" : "登录失败，稍后再试。", false);
    });
  }
  function doSave(btn, status) {
    btn.disabled = true;
    setStatus(status, "保存中…");
    fetch("/api/admin/save", {
      method: "POST",
      headers: { "content-type": "application/json", "x-admin-password": password },
      body: JSON.stringify({ password: password, settings: settings })
    }).then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.j.error || "保存失败");
        setStatus(status, "已保存，正在重新部署，约 1 分钟后线上更新。", true);
      })
      .catch(function (e) { setStatus(status, "保存失败：" + e.message, false); })
      .finally(function () { btn.disabled = false; });
  }

  document.addEventListener("DOMContentLoaded", function () {
    $("#loginBtn").addEventListener("click", function () {
      var pw = $("#password").value;
      if (!pw) { setStatus($("#loginStatus"), "先输入密码。", false); return; }
      tryLogin(pw, false);
    });
    $("#password").addEventListener("keydown", function (e) {
      if (e.key === "Enter") $("#loginBtn").click();
    });
    $("#saveBtn").addEventListener("click", function () { doSave($("#saveBtn"), $("#saveStatus")); });
    $("#drawerBtn").addEventListener("click", openDrawer);
    $("#drawerClose").addEventListener("click", closeDrawer);
    $("#drawerBackdrop").addEventListener("click", closeDrawer);
    document.querySelectorAll("#previewPages [data-page]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#previewPages [data-page]").forEach(function (b) { b.classList.toggle("on", b === btn); });
        var page = btn.getAttribute("data-page");
        $("#previewFrame").src = page + (page.indexOf("?") > -1 ? "&" : "?") + "edit=1";
      });
    });
    document.querySelectorAll("#widthSeg [data-width]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#widthSeg [data-width]").forEach(function (b) { b.classList.toggle("on", b === btn); });
        $("#previewWrap").classList.toggle("phone", btn.getAttribute("data-width") === "phone");
        previewDevice = btn.getAttribute("data-width") === "phone" ? "mobile" : "desktop";
        pushSettingsToPreview();
      });
    });
    $("#previewBtn").addEventListener("click", function () { window.open("/", "_blank"); });
    $("#logoutBtn").addEventListener("click", function () {
      sessionStorage.removeItem("admin_pw");
      password = "";
      location.reload();
    });
    if (password) {
      $("#password").value = password;
      tryLogin(password, true);
    }
  });
})();
