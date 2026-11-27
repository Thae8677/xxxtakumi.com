/* Admin: edits /site.json and saves it back to the GitHub repo through
   the Worker API. The password is kept only in sessionStorage. */
(function () {
  "use strict";
  var settings = null;
  var password = sessionStorage.getItem("admin_pw") || "";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  function num(v, fallback) { var n = parseFloat(v); return isFinite(n) ? n : fallback; }
  function field(label, inner) {
    return '<div class="field"><label>' + esc(label) + "</label>" + inner + "</div>";
  }
  function textInput(value, attrs) {
    return '<input type="text" value="' + esc(value || "") + '" ' + (attrs || "") + ">";
  }
  function moveButtons(list, i, rerender) {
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

  function renderHero() {
    var h = settings.hero;
    var box = $("#heroForm");
    box.innerHTML =
      field("大标题", textInput(h.title, 'data-k="title"')) +
      field("介绍文字", '<textarea data-k="intro">' + esc(h.intro) + "</textarea>") +
      field("头像下面的一行小字", textInput(h.avatarCaption, 'data-k="avatarCaption"')) +
      field("头像大小（像素）", '<input type="number" min="80" max="400" step="10" value="' + esc(h.avatarSize) + '" data-k="avatarSize">') +
      '<div class="row row-split"><div class="narrow"><img id="avatarPreview" src="' + esc(h.avatar) + '" alt="" style="width:72px;height:72px;object-fit:cover;border-radius:8px"></div><div class="field"><label>头像图片</label><input type="file" id="avatarFile" accept="image/*"><p class="hint">不选就保持现在的头像。</p></div></div>';
    box.querySelectorAll("[data-k]").forEach(function (input) {
      input.addEventListener("input", function () {
        var k = input.getAttribute("data-k");
        h[k] = k === "avatarSize" ? num(input.value, 220) : input.value;
      });
    });
    var file = $("#avatarFile");
    file.addEventListener("change", function () {
      if (!file.files[0]) return;
      processImage(file.files[0]).then(function (url) {
        h.avatar = url;
        $("#avatarPreview").src = url;
      }).catch(function (e) { alert(e.message); file.value = ""; });
    });
  }

  function renderLinks() {
    var box = $("#linksForm");
    var html = "<h3>首页链接行（X / RSS 那一行）</h3>";
    settings.hero.links.forEach(function (l, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(l.label, 'data-li="' + i + '" data-k="label"')) +
        field("链接", textInput(l.url, 'data-li="' + i + '" data-k="url"')) +
        field("后缀小字", textInput(l.handle, 'data-li="' + i + '" data-k="handle"')) +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-li="' + i + '" data-k="visible" ' + (l.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.hero.links, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addLink">+ 添加链接</button>';
    html += "<h3>联系方式（显示在首页链接行后面）</h3>";
    settings.contacts.forEach(function (c, i) {
      html += '<div class="item"><div class="row">' +
        field("名称", textInput(c.label, 'data-ci="' + i + '" data-k="label"')) +
        field("链接", textInput(c.url, 'data-ci="' + i + '" data-k="url"')) +
        field("字号", '<input type="number" min="12" max="30" value="' + esc(c.fontSize || 16) + '" data-ci="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(c.color || "#fafafa") + '" data-ci="' + i + '" data-k="color">') +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-ci="' + i + '" data-k="visible" ' + (c.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.contacts, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addContact">+ 添加联系方式</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-li]").forEach(function (input) {
      input.addEventListener("input", function () {
        var l = settings.hero.links[parseInt(input.getAttribute("data-li"), 10)];
        var k = input.getAttribute("data-k");
        l[k] = input.type === "checkbox" ? input.checked : input.value;
      });
    });
    box.querySelectorAll("[data-ci]").forEach(function (input) {
      input.addEventListener("input", function () {
        var c = settings.contacts[parseInt(input.getAttribute("data-ci"), 10)];
        var k = input.getAttribute("data-k");
        if (k === "fontSize") c[k] = num(input.value, 16);
        else if (k === "visible") c[k] = input.checked;
        else c[k] = input.value;
      });
    });
    bindListTools(box, settings.hero.links, renderLinks);
    bindListTools(box, settings.contacts, renderLinks);
    $("#addLink").addEventListener("click", function () { settings.hero.links.push({ label: "新链接", url: "", handle: "" }); renderLinks(); });
    $("#addContact").addEventListener("click", function () { settings.contacts.push({ label: "联系方式", url: "", fontSize: 16, color: "#fafafa" }); renderLinks(); });
  }

  function renderNav() {
    var box = $("#navForm");
    var html = "";
    settings.nav.forEach(function (n, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(n.label, 'data-ni="' + i + '" data-k="label"')) +
        field("链接地址", textInput(n.href, 'data-ni="' + i + '" data-k="href"')) +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-ni="' + i + '" data-k="visible" ' + (n.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.nav, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addNav">+ 添加导航</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-ni]").forEach(function (input) {
      input.addEventListener("input", function () {
        var n = settings.nav[parseInt(input.getAttribute("data-ni"), 10)];
        var k = input.getAttribute("data-k");
        n[k] = input.type === "checkbox" ? input.checked : input.value;
      });
    });
    bindListTools(box, settings.nav, renderNav);
    $("#addNav").addEventListener("click", function () { settings.nav.push({ label: "新导航", href: "/" }); renderNav(); });
  }

  function renderHub() {
    var box = $("#hubForm");
    var html = "<p class='hint'>点分享页的入口会打开这里填的链接。github 收藏那一项先连着现在的星标页，二级页以后再按你说的改。</p>";
    settings.hub.forEach(function (e, i) {
      html += '<div class="item"><div class="row">' +
        field("显示文字", textInput(e.label, 'data-hi="' + i + '" data-k="label"')) +
        field("链接地址", textInput(e.href, 'data-hi="' + i + '" data-k="href"')) +
        field("字号", '<input type="number" min="16" max="40" value="' + esc(e.fontSize || 26) + '" data-hi="' + i + '" data-k="fontSize">') +
        field("颜色", '<input type="color" value="' + esc(e.color || "#fafafa") + '" data-hi="' + i + '" data-k="color">') +
        '</div><div class="tools"><label style="margin:0"><input type="checkbox" data-hi="' + i + '" data-k="visible" ' + (e.visible === false ? "" : "checked") + '> 显示</label>' + moveButtons(settings.hub, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addHub">+ 添加入口</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-hi]").forEach(function (input) {
      input.addEventListener("input", function () {
        var e = settings.hub[parseInt(input.getAttribute("data-hi"), 10)];
        var k = input.getAttribute("data-k");
        if (k === "fontSize") e[k] = num(input.value, 26);
        else if (k === "visible") e[k] = input.checked;
        else e[k] = input.value;
      });
    });
    bindListTools(box, settings.hub, renderHub);
    $("#addHub").addEventListener("click", function () { settings.hub.push({ id: "entry" + Date.now(), label: "新入口", href: "/" }); renderHub(); });
  }

  function renderPages() {
    var box = $("#pagesForm");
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
    box.innerHTML = html;
    box.querySelectorAll("[data-g]").forEach(function (input) {
      input.addEventListener("input", function () {
        settings[input.getAttribute("data-g")][input.getAttribute("data-key")][input.getAttribute("data-k")] = input.value;
      });
    });
  }

  function renderTheme() {
    var t = settings.theme;
    var box = $("#themeForm");
    var swatches = ["#000000", "#0a0a0a", "#111111", "#1c1917", "#0f172a", "#ffffff"].map(function (c) {
      return '<button type="button" data-sw="' + c + '" style="background:' + c + '" aria-label="' + c + '"></button>';
    }).join("");
    box.innerHTML =
      field("背景颜色", '<input type="color" id="bgColor" value="' + esc(t.background || "#000000") + '">') +
      '<div class="swatches">' + swatches + "</div>" +
      '<label>背景图片（自定义上传，不选就是纯色背景）</label>' +
      '<div class="row row-tail"><div><input type="file" id="bgFile" accept="image/*"></div><div class="narrow"><button type="button" class="btn ghost small" id="bgClear">去掉背景图</button></div></div>' +
      '<p class="hint" id="bgNote">' + (t.backgroundImage ? "已有一张背景图。" : "现在没有背景图。") + "</p>" +
      field("文字颜色", '<input type="color" id="textColor" value="' + esc(t.textColor || "#fafafa") + '">') +
      field("次要文字颜色", '<input type="color" id="mutedColor" value="' + esc(t.mutedColor || "#a3a3a3") + '">') +
      field("字体", '<select id="fontFamily"><option value="system">系统默认</option><option value="serif">衬线</option><option value="sans">无衬线</option><option value="mono">等宽</option></select>') +
      field("正文字号（像素）", '<input type="number" id="fontSize" min="13" max="20" value="' + esc(t.fontSize || 16) + '">') +
      field("导航字号（像素）", '<input type="number" id="navFontSize" min="13" max="22" value="' + esc(t.navFontSize || 16) + '">') +
      field("控件整体大小", '<input type="range" id="controlScale" min="0.8" max="1.3" step="0.05" value="' + esc(t.controlScale || 1) + '"> <span id="controlScaleVal">' + esc(t.controlScale || 1) + "</span>") +
      field("页脚文字", textInput(t.footerText, 'id="footerText"'));
    $("#fontFamily").value = t.fontFamily || "system";
    box.querySelectorAll("[data-sw]").forEach(function (b) {
      b.addEventListener("click", function () { t.background = b.getAttribute("data-sw"); $("#bgColor").value = t.background; });
    });
    $("#bgColor").addEventListener("input", function (e) { t.background = e.target.value; });
    $("#textColor").addEventListener("input", function (e) { t.textColor = e.target.value; });
    $("#mutedColor").addEventListener("input", function (e) { t.mutedColor = e.target.value; });
    $("#fontFamily").addEventListener("change", function (e) { t.fontFamily = e.target.value; });
    $("#fontSize").addEventListener("input", function (e) { t.fontSize = num(e.target.value, 16); });
    $("#navFontSize").addEventListener("input", function (e) { t.navFontSize = num(e.target.value, 16); });
    $("#controlScale").addEventListener("input", function (e) { t.controlScale = num(e.target.value, 1); $("#controlScaleVal").textContent = e.target.value; });
    $("#footerText").addEventListener("input", function (e) { t.footerText = e.target.value; });
    var file = $("#bgFile");
    file.addEventListener("change", function () {
      if (!file.files[0]) return;
      processImage(file.files[0]).then(function (url) {
        t.backgroundImage = url;
        $("#bgNote").textContent = "背景图已选好，保存后生效。";
      }).catch(function (e) { alert(e.message); file.value = ""; });
    });
    $("#bgClear").addEventListener("click", function () { t.backgroundImage = ""; file.value = ""; $("#bgNote").textContent = "背景图已去掉，保存后生效。"; });
  }

  function todayStr() {
    var d = new Date();
    function p(n) { return String(n).padStart(2, "0"); }
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  }
  function renderPosts(group, boxSel) {
    settings.posts = settings.posts || {};
    var list = settings.posts[group] || (settings.posts[group] = []);
    var box = $(boxSel);
    var html = "";
    list.forEach(function (p, i) {
      html += '<div class="item"><div class="row">' +
        field("标题", textInput(p.title, 'data-pg="' + group + '" data-pi="' + i + '" data-k="title"')) +
        field("日期", '<input type="date" value="' + esc(p.date || "") + '" data-pg="' + group + '" data-pi="' + i + '" data-k="date">') +
        "</div>" +
        field("正文", '<textarea data-pg="' + group + '" data-pi="' + i + '" data-k="text" style="min-height:160px">' + esc(p.text) + "</textarea>") +
        '<div class="tools">' + moveButtons(list, i) + "</div></div>";
    });
    html += '<button type="button" class="btn ghost small" id="addPost-' + group + '">+ 添加文章</button>';
    box.innerHTML = html;
    box.querySelectorAll("[data-pg]").forEach(function (input) {
      function apply() {
        var p = settings.posts[input.getAttribute("data-pg")][parseInt(input.getAttribute("data-pi"), 10)];
        p[input.getAttribute("data-k")] = input.value;
      }
      input.addEventListener("input", apply);
      input.addEventListener("change", apply);
    });
    bindListTools(box, list, function () { renderPosts(group, boxSel); });
    $("#addPost-" + group).addEventListener("click", function () {
      list.unshift({ id: "post" + Date.now(), title: "新文章", date: todayStr(), text: "" });
      renderPosts(group, boxSel);
    });
  }

  var BLOCK_KINDS = [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["divider", "分隔线"]];
  function blockKindLabel(kind) {
    var found = BLOCK_KINDS.filter(function (k) { return k[0] === kind; })[0];
    return found ? found[1] : kind;
  }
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
    return '<p class="hint" style="margin:0 0 10px">' + esc(blockKindLabel(b.kind)) + "</p>" + h;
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
  function renderBlocksForm() {
    settings.blocks = settings.blocks || [];
    var list = settings.blocks;
    var box = $("#blocksForm");
    var html = "";
    list.forEach(function (b, i) {
      html += '<div class="item">' + blockFieldsHtml(b, i) + '<div class="tools">' + moveButtons(list, i) + "</div></div>";
    });
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + BLOCK_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-kind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div>";
    box.innerHTML = html;
    bindBlockFields(box, list, renderBlocksForm);
    bindListTools(box, list, renderBlocksForm);
    box.querySelectorAll("[data-add-kind]").forEach(function (btn) {
      btn.addEventListener("click", function () { list.push(newBlock(btn.getAttribute("data-add-kind"))); renderBlocksForm(); });
    });
  }

  var CANVAS_KINDS = [["text", "文字"], ["button", "按钮"], ["image", "图片"], ["card", "卡片"], ["shape", "色块"], ["divider", "分隔线"]];
  function canvasKindLabel(kind) {
    var found = CANVAS_KINDS.filter(function (k) { return k[0] === kind; })[0];
    return found ? found[1] : kind;
  }
  function canvasElements() { settings.canvas = settings.canvas || {}; settings.canvas.elements = settings.canvas.elements || []; return settings.canvas.elements; }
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
    return '<p class="hint" style="margin:0 0 10px">' + esc(canvasKindLabel(el.kind)) + " · 画布宽 840，位置按这个算</p>" + h;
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
  function renderCanvasForm() {
    var list = canvasElements();
    var box = $("#canvasForm");
    var html = "";
    list.forEach(function (el, i) {
      html += '<div class="item">' + canvasFieldsHtml(el, i) + '<div class="tools">' + moveButtons(list, i) + "</div></div>";
    });
    html += '<p class="hint">顺序越靠后，显示越靠上层（会盖住前面的）。</p>';
    html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + CANVAS_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-cvkind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div>";
    box.innerHTML = html;
    bindCanvasFields(box, list, renderCanvasForm);
    bindListTools(box, list, renderCanvasForm);
    box.querySelectorAll("[data-add-cvkind]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var maxY = 20;
        list.forEach(function (el) { maxY = Math.max(maxY, (el.y || 0) + 160); });
        list.push(newCanvasEl(btn.getAttribute("data-add-cvkind"), maxY));
        renderCanvasForm();
      });
    });
  }

  function renderStars() {
    settings.stars = settings.stars || {};
    var st = settings.stars;
    var th = settings.theme || {};
    var box = $("#starsForm");
    function colorField(label, key, fallback) {
      var val = st[key] || fallback || "#ffffff";
      return '<div class="field"><label>' + esc(label) + '</label><input type="color" value="' + esc(val) + '" data-star-color="' + key + '"><label class="inline-check"><input type="checkbox" data-star-same="' + key + '"' + (st[key] ? "" : " checked") + '> 跟网站主题一样</label></div>';
    }
    var html = '<div class="row">' +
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
    box.innerHTML = html;
    box.querySelectorAll("[data-star]").forEach(function (input) {
      input.addEventListener("input", function () {
        var v = input.value;
        if (input.getAttribute("data-star") === "title") { if (v) st.title = v; else delete st.title; }
        else { if (v) st.subtitle = v; else delete st.subtitle; }
      });
    });
    box.querySelectorAll("[data-star-color]").forEach(function (input) {
      input.addEventListener("input", function () {
        var key = input.getAttribute("data-star-color");
        var same = input.closest(".field").querySelector("[data-star-same]");
        if (same && same.checked) return;
        st[key] = input.value;
      });
    });
    box.querySelectorAll("[data-star-same]").forEach(function (cb) {
      cb.addEventListener("change", function () {
        var key = cb.getAttribute("data-star-same");
        var colorInput = cb.closest(".field").querySelector("[data-star-color]");
        if (cb.checked) delete st[key];
        else if (colorInput) st[key] = colorInput.value;
        renderStars();
      });
    });
    $("#starsShowCounts").addEventListener("change", function (e) { st.showCounts = e.target.checked; });
    $("#refreshStarsBtn").addEventListener("click", async function () {
      var btn = $("#refreshStarsBtn"), status = $("#refreshStarsStatus");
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

  var styleDevice = "desktop";
  var CONTROLS = [
    { id: "domain", label: "顶部域名", order: true },
    { id: "nav", label: "导航栏", order: true },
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
  var FONT_OPTS = [["system", "系统默认"], ["serif", "衬线"], ["sans", "无衬线"], ["mono", "等宽"]];
  function selOpts(opts, current, inheritLabel) {
    var html = "";
    if (inheritLabel) html += '<option value=""' + ((current === "" || current === undefined) ? " selected" : "") + ">" + inheritLabel + "</option>";
    opts.forEach(function (o) {
      html += '<option value="' + o[0] + '"' + (current === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
    });
    return html;
  }
  function styleFieldsHtml(cfg, st, m, mobile) {
    var target = mobile ? m : st;
    var html = "";
    html += field("大小", '<input type="number" min="10" max="400" placeholder="默认" value="' + esc(target.fontSize || "") + '" data-sid="' + cfg.id + '" data-k="fontSize">');
    html += field("字体", '<select data-sid="' + cfg.id + '" data-k="fontFamily">' + selOpts(FONT_OPTS, target.fontFamily || "", mobile ? "跟电脑端一样" : null) + "</select>");
    html += mobile
      ? field("字体颜色", '<input type="color" value="' + esc(m.color || st.color || "#fafafa") + '" data-sid="' + cfg.id + '" data-k="color"><label class="inline-check"><input type="checkbox" data-sid="' + cfg.id + '" data-k="colorSame" ' + (m.color ? "" : "checked") + '> 跟电脑端一样</label>')
      : field("字体颜色", '<input type="color" value="' + esc(st.color || "#fafafa") + '" data-sid="' + cfg.id + '" data-k="color">');
    html += field("对齐", '<select data-sid="' + cfg.id + '" data-k="align">' + selOpts([["left", "居左"], ["center", "居中"], ["right", "居右"]], target.align || "", mobile ? "跟电脑端一样" : "默认") + "</select>");
    if (cfg.order) html += field("顺序", '<input type="number" min="0" max="20" placeholder="默认" value="' + esc(target.order === undefined ? "" : target.order) + '" data-sid="' + cfg.id + '" data-k="order">');
    if (cfg.position) html += field("头像位置", '<select data-sid="' + cfg.id + '" data-k="position">' + selOpts([["left", "在左边"], ["right", "在右边"], ["top", "在上面"]], target.position || "", mobile ? "跟电脑端一样" : "默认（左边）") + "</select>");
    if (cfg.entryOrder) html += '<div><p class="hint" style="margin:0">顺序在“分享入口”里用上移 / 下移调。</p></div>';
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
  function renderStyles() {
    settings.styles = settings.styles || {};
    var box = $("#stylesForm");
    var mobile = styleDevice === "mobile";
    var html = '<div class="seg"><button type="button" data-dev="desktop" class="' + (mobile ? "" : "on") + '">电脑端</button><button type="button" data-dev="mobile" class="' + (mobile ? "on" : "") + '">手机端</button></div>';
    html += mobile
      ? '<p class="hint">手机端只填要跟电脑端不一样的项，留空就跟电脑端一样。手机端只能隐藏控件，电脑端删掉的控件在手机端也不会显示。</p>'
      : '<p class="hint">电脑端的设置同时是手机端的默认值。删掉的控件在两端都不显示，点恢复可以找回来。</p>';
    CONTROLS.forEach(function (cfg) {
      var id = cfg.id;
      var st = settings.styles[id] || {};
      var m = st.mobile || {};
      var hiddenAny = (st.visible === false) || (m.visible === false);
      html += '<div class="item' + (hiddenAny ? " ctl-deleted" : "") + '"><div class="row">' +
        '<div><strong>' + esc(cfg.label) + "</strong>" +
        (hiddenAny ? '<p class="deleted-note">已删除，不在页面上显示。</p>' : '<p class="hint" style="margin:4px 0 0">大小留空就是默认大小。</p>') + "</div>" +
        styleFieldsHtml(cfg, st, m, mobile) +
        "</div>" +
        '<div class="tools">' + deleteButtonHtml(cfg, st, m, mobile) + "</div></div>";
    });
    box.innerHTML = html;
    box.querySelectorAll("[data-dev]").forEach(function (btn) {
      btn.addEventListener("click", function () { styleDevice = btn.getAttribute("data-dev"); renderStyles(); });
    });
    bindDeleteButtons(box, renderStyles);
    bindStyleFields(box, function (rerender) { if (rerender) renderStyles(); });
  }

  /* ---- visual editing: click a control in the preview, edit it here ---- */
  var visualControl = null;
  var visualBlock = null;
  var visualCanvasEl = null;
  function visualViewOn() { var v = $("#visualView"); return v && !v.hidden; }
  function pushSettingsToPreview() {
    var frame = $("#previewFrame");
    if (!frame || !frame.contentWindow || !visualViewOn()) return;
    frame.contentWindow.postMessage({ type: "takumi-settings", settings: settings, select: visualCanvasEl ? "free-canvas" : (visualBlock ? "custom-block" : visualControl), blockId: visualBlock, elId: visualCanvasEl }, location.origin);
  }
  function highlightInPreview(id) {
    var frame = $("#previewFrame");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "takumi-highlight", control: id }, location.origin);
  }
  function highlightBlockInPreview(id) {
    var frame = $("#previewFrame");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "takumi-highlight", blockId: id }, location.origin);
  }
  function highlightCanvasElInPreview(id) {
    var frame = $("#previewFrame");
    if (frame && frame.contentWindow) frame.contentWindow.postMessage({ type: "takumi-highlight", elId: id }, location.origin);
  }
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin) return;
    var d = e.data || {};
    if (d.type === "takumi-ready") pushSettingsToPreview();
    if (d.type === "takumi-select" && visualViewOn()) {
      if (d.elId) { visualCanvasEl = d.elId; visualBlock = null; visualControl = null; }
      else if (d.blockId) { visualBlock = d.blockId; visualCanvasEl = null; visualControl = null; }
      else { visualBlock = null; visualCanvasEl = null; visualControl = d.control; }
      renderVisualPanel();
    }
    if (d.type === "takumi-canvas-move" && visualViewOn()) {
      canvasElements().forEach(function (el) {
        if (el.id === d.id) { el.x = d.x; el.y = d.y; if (d.w) el.w = d.w; if (d.h !== undefined) el.h = d.h; }
      });
      pushSettingsToPreview();
      if (visualCanvasEl === d.id) renderVisualPanel();
    }
    if (d.type === "takumi-canvas-del" && visualViewOn()) {
      var list = canvasElements();
      var idx = -1;
      list.forEach(function (el, i) { if (el.id === d.id) idx = i; });
      if (idx > -1 && confirm("确定删除画布上这个东西吗？保存后生效。")) {
        list.splice(idx, 1);
        if (visualCanvasEl === d.id) visualCanvasEl = null;
        renderVisualPanel(); pushSettingsToPreview();
      }
    }
  });
  function setPath(path, value) {
    var parts = path.split(".");
    var obj = settings;
    for (var i = 0; i < parts.length - 1; i++) obj = obj[parts[i]] = obj[parts[i]] || {};
    obj[parts[parts.length - 1]] = value;
  }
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
    var list = miniListTarget(kind);
    panel.querySelectorAll("[data-ml]").forEach(function (input) {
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
    bindListTools(panel, list, function () { renderVisualPanel(); pushSettingsToPreview(); });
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
          '<div class="field"><label>换头像</label><input type="file" id="visualAvatarFile" accept="image/*"></div>';
      case "hero-caption": return field("头像小字", textInput(h.avatarCaption || "", 'data-vc="hero.avatarCaption"'));
      case "hero-links": return miniListHtml("links", h.links || [], "url") + '<button type="button" class="btn ghost small" id="visualAddLink">+ 添加链接</button>';
      case "nav": return miniListHtml("nav", settings.nav || [], "href") + '<button type="button" class="btn ghost small" id="visualAddNav">+ 添加导航</button>';
      case "hub-title": return field("分享标题", textInput(settings.hubTitle || "分享", 'data-vc="hubTitle"'));
      case "hub-entry": return miniListHtml("hub", settings.hub || [], "href") + '<button type="button" class="btn ghost small" id="visualAddHub">+ 添加入口</button>';
      case "section-title": return field("页面标题", textInput(about.title || "", 'data-vc="pages.about.title"')) + '<p class="hint">这里改的是“关于”页的标题。</p>';
      case "section-text": return field("页面正文", '<textarea data-vc="pages.about.text" style="min-height:140px">' + esc(about.text || "") + "</textarea>") + '<p class="hint">这里改的是“关于”页的正文。</p>';
      case "footer": return field("页脚文字", textInput(t.footerText || "", 'data-vc="theme.footerText"'));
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
    var avFile = $("#visualAvatarFile");
    if (avFile) avFile.addEventListener("change", function () {
      var f = avFile.files && avFile.files[0];
      if (!f) return;
      processImage(f).then(function (dataUrl) { settings.hero.avatar = dataUrl; pushSettingsToPreview(); }).catch(function (e) { alert(e.message || "图片处理失败"); });
    });
    if (cfg.id === "hero-links") {
      bindMiniList(panel, "links");
      var addLink = $("#visualAddLink");
      if (addLink) addLink.addEventListener("click", function () { settings.hero.links.push({ label: "新链接", url: "", handle: "" }); renderVisualPanel(); pushSettingsToPreview(); });
    }
    if (cfg.id === "nav") {
      bindMiniList(panel, "nav");
      var addNav = $("#visualAddNav");
      if (addNav) addNav.addEventListener("click", function () { settings.nav.push({ label: "新导航", href: "/" }); renderVisualPanel(); pushSettingsToPreview(); });
    }
    if (cfg.id === "hub-entry") {
      bindMiniList(panel, "hub");
      var addHub = $("#visualAddHub");
      if (addHub) addHub.addEventListener("click", function () { settings.hub.push({ id: "entry" + Date.now(), label: "新入口", href: "/" }); renderVisualPanel(); pushSettingsToPreview(); });
    }
  }
  function themeMiniHtml() {
    var t = settings.theme || {};
    return '<div class="row">' +
      field("背景颜色", '<input type="color" value="' + esc(t.background || "#000000") + '" data-theme-mini="background">') +
      field("文字颜色", '<input type="color" value="' + esc(t.textColor || "#fafafa") + '" data-theme-mini="textColor">') +
      field("次要文字颜色", '<input type="color" value="' + esc(t.mutedColor || "#a3a3a3") + '" data-theme-mini="mutedColor">') +
      field("页脚文字", textInput(t.footerText || "", 'data-theme-mini="footerText"')) +
      "</div><p class='hint'>背景图、字体等更多外观设置在“表单编辑 → 外观和背景”。</p>";
  }
  function bindThemeMini(panel) {
    panel.querySelectorAll("[data-theme-mini]").forEach(function (input) {
      input.addEventListener("input", function () {
        settings.theme = settings.theme || {};
        settings.theme[input.getAttribute("data-theme-mini")] = input.value;
        pushSettingsToPreview();
      });
    });
  }
  function renderVisualPanel() {
    var panel = $("#visualPanel");
    if (!panel) return;
    settings.hero = settings.hero || {};
    settings.hero.links = settings.hero.links || [];
    settings.nav = settings.nav || [];
    settings.hub = settings.hub || [];
    settings.blocks = settings.blocks || [];
    var html = "";
    if (visualCanvasEl) {
      var cvList = canvasElements();
      var cv = null, cvIdx = -1;
      cvList.forEach(function (el, i) { if (el.id === visualCanvasEl) { cv = el; cvIdx = i; } });
      if (cv) {
        html += "<h2>" + esc(canvasKindLabel(cv.kind)) + "</h2><p class='hint'>正在改自由画布上的这个东西，也可以直接在预览里拖。</p>";
        html += '<div class="item">' + canvasFieldsHtml(cv, cvIdx) + '<div class="tools">' + moveButtons(cvList, cvIdx) + "</div></div>";
        html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn ghost small" id="visualBackCanvas">返回列表</button></div>';
        panel.innerHTML = html;
        bindCanvasFields(panel, cvList, function () { renderVisualPanel(); pushSettingsToPreview(); });
        bindListTools(panel, cvList, function () {
          var still = cvList.some(function (el) { return el.id === visualCanvasEl; });
          if (!still) visualCanvasEl = null;
          renderVisualPanel(); pushSettingsToPreview();
        });
        var backCv = $("#visualBackCanvas");
        if (backCv) backCv.addEventListener("click", function () { visualCanvasEl = null; renderVisualPanel(); });
        return;
      }
      visualCanvasEl = null;
    }
    if (visualBlock) {
      var blk = null, blkIdx = -1;
      settings.blocks.forEach(function (b, i) { if (b.id === visualBlock) { blk = b; blkIdx = i; } });
      if (blk) {
        html += "<h2>" + esc(blockKindLabel(blk.kind)) + "</h2><p class='hint'>正在改首页上加的这个控件。</p>";
        html += '<div class="item">' + blockFieldsHtml(blk, blkIdx) + '<div class="tools">' + moveButtons(settings.blocks, blkIdx) + "</div></div>";
        html += '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px"><button type="button" class="btn ghost small" id="visualBackBlocks">返回控件列表</button></div>';
        panel.innerHTML = html;
        bindBlockFields(panel, settings.blocks, function () { renderVisualPanel(); pushSettingsToPreview(); });
        bindListTools(panel, settings.blocks, function () {
          var still = settings.blocks.some(function (b) { return b.id === visualBlock; });
          if (!still) visualBlock = null;
          renderVisualPanel(); pushSettingsToPreview();
        });
        var back = $("#visualBackBlocks");
        if (back) back.addEventListener("click", function () { visualBlock = null; renderVisualPanel(); });
        return;
      }
      visualBlock = null;
    }
    if (!visualControl) {
      html += "<h2>点页面里的内容开始改</h2><p class='hint'>点左侧预览里的任何一块，或点下面的名字；整站外观也可以在这里改。</p>";
      html += '<div class="ctl-list">' + CONTROLS.map(function (cfg) { return '<button type="button" data-ctl="' + cfg.id + '">' + esc(cfg.label) + "</button>"; }).join("") + "</div>";
      html += "<h3>自定义控件</h3>";
      if (!settings.blocks.length) html += "<p class='hint'>还没有自定义控件，点下面加一个，加完显示在首页介绍下面。</p>";
      else html += '<div class="ctl-list">' + settings.blocks.map(function (b) { return '<button type="button" data-block="' + b.id + '">' + esc(blockKindLabel(b.kind)) + " · " + esc(b.title || b.label || b.caption || "") + "</button>"; }).join("") + "</div>";
      html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + BLOCK_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-kind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div>";
      html += "<h3>自由画布</h3><p class='hint'>在预览里直接拖到任意位置；位置和大小也可以在这里输数字精确调。列表越靠后，显示越靠上层。</p>";
      var cvList2 = canvasElements();
      if (!cvList2.length) html += "<p class='hint'>画布还是空的，点下面加一个。</p>";
      else html += '<div class="ctl-list">' + cvList2.map(function (el) { return '<button type="button" data-cvel="' + el.id + '">' + esc(canvasKindLabel(el.kind)) + " · " + esc(el.title || el.label || el.caption || "") + "</button>"; }).join("") + "</div>";
      html += '<div style="display:flex;gap:8px;flex-wrap:wrap">' + CANVAS_KINDS.map(function (k) { return '<button type="button" class="btn ghost small" data-add-cvkind="' + k[0] + '">+ ' + k[1] + "</button>"; }).join("") + "</div>";
      html += "<h3>整站外观</h3>" + themeMiniHtml();
      html += "<h3>其他内容</h3><p class='hint'>博客文章、笔记、星标页、页面文字在“表单编辑”里改，改完一样上线。</p>";
      panel.innerHTML = html;
      panel.querySelectorAll("[data-ctl]").forEach(function (btn) {
        btn.addEventListener("click", function () { visualControl = btn.getAttribute("data-ctl"); visualBlock = null; visualCanvasEl = null; highlightInPreview(visualControl); renderVisualPanel(); });
      });
      panel.querySelectorAll("[data-block]").forEach(function (btn) {
        btn.addEventListener("click", function () { visualBlock = btn.getAttribute("data-block"); visualControl = null; visualCanvasEl = null; highlightBlockInPreview(visualBlock); renderVisualPanel(); });
      });
      panel.querySelectorAll("[data-add-kind]").forEach(function (btn) {
        btn.addEventListener("click", function () { var nb = newBlock(btn.getAttribute("data-add-kind")); settings.blocks.push(nb); visualBlock = nb.id; visualControl = null; visualCanvasEl = null; renderVisualPanel(); pushSettingsToPreview(); });
      });
      panel.querySelectorAll("[data-cvel]").forEach(function (btn) {
        btn.addEventListener("click", function () { visualCanvasEl = btn.getAttribute("data-cvel"); visualControl = null; visualBlock = null; highlightCanvasElInPreview(visualCanvasEl); renderVisualPanel(); });
      });
      panel.querySelectorAll("[data-add-cvkind]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var list = canvasElements();
          var maxY = 20;
          list.forEach(function (el) { maxY = Math.max(maxY, (el.y || 0) + 160); });
          var ne = newCanvasEl(btn.getAttribute("data-add-cvkind"), maxY);
          list.push(ne); visualCanvasEl = ne.id; visualControl = null; visualBlock = null; renderVisualPanel(); pushSettingsToPreview();
        });
      });
      bindThemeMini(panel);
      return;
    }
    var cfg = null;
    CONTROLS.forEach(function (c) { if (c.id === visualControl) cfg = c; });
    if (!cfg) { visualControl = null; renderVisualPanel(); return; }
    var st = settings.styles[cfg.id] || {};
    var m = st.mobile || {};
    var mobile = styleDevice === "mobile";
    html += "<h2>" + esc(cfg.label) + "</h2>";
    html += '<div class="seg"><button type="button" data-dev="desktop" class="' + (mobile ? "" : "on") + '">电脑端</button><button type="button" data-dev="mobile" class="' + (mobile ? "on" : "") + '">手机端</button></div>';
    html += "<h3>内容</h3>" + contentFieldsHtml(cfg);
    html += "<h3>样式</h3><div class=\"row\">" + styleFieldsHtml(cfg, st, m, mobile) + "</div>";
    html += '<div class="tools">' + deleteButtonHtml(cfg, st, m, mobile) + '<button type="button" class="btn ghost small" id="visualDeselect">取消选中</button></div>';
    panel.innerHTML = html;
    panel.querySelectorAll("[data-dev]").forEach(function (btn) {
      btn.addEventListener("click", function () { styleDevice = btn.getAttribute("data-dev"); renderVisualPanel(); });
    });
    bindContentFields(panel, cfg);
    bindStyleFields(panel, function (rerender) { if (rerender) renderVisualPanel(); else pushSettingsToPreview(); });
    bindDeleteButtons(panel, renderVisualPanel);
    var ds = $("#visualDeselect");
    if (ds) ds.addEventListener("click", function () { visualControl = null; visualBlock = null; visualCanvasEl = null; renderVisualPanel(); pushSettingsToPreview(); });
  }
  function switchView(view) {
    $("#formsView").hidden = view !== "forms";
    $("#visualView").hidden = view !== "visual";
    if (view === "forms") renderAll();
    else { renderVisualPanel(); pushSettingsToPreview(); }
  }

  function renderAll() {
    renderHero(); renderLinks(); renderNav(); renderHub(); renderBlocksForm(); renderCanvasForm(); renderStars(); renderPosts("blog", "#blogForm"); renderPosts("notes", "#notesForm"); renderPages(); renderTheme(); renderStyles();
  }

  function showEditor() {
    $("#loginCard").hidden = true;
    $("#editor").hidden = false;
    renderAll();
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
    $("#saveBtn2").addEventListener("click", function () { doSave($("#saveBtn2"), $("#saveStatus2")); });
    document.querySelectorAll("#viewSwitch [data-view]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#viewSwitch [data-view]").forEach(function (b) { b.classList.toggle("on", b === btn); });
        switchView(btn.getAttribute("data-view"));
      });
    });
    document.querySelectorAll("#previewPages [data-page]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        document.querySelectorAll("#previewPages [data-page]").forEach(function (b) { b.classList.toggle("on", b === btn); });
        var page = btn.getAttribute("data-page");
        $("#previewFrame").src = page + (page.indexOf("?") > -1 ? "&" : "?") + "edit=1";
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
